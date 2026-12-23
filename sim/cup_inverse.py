"""For each record, separate distributed signed source changes from a moving fixture.

Every permitted site contributes two nonnegative columns of opposite sign.
All charges in fC and unknown constant fixture potentials in mV. A single
column is one full travel trace. Mixing different geometries is a deliberate
outer relaxation, not a reconstruction of a particular surface.
"""

from dataclasses import dataclass
import json
import numpy as np
from scipy.optimize import linprog
from .cup_shape import APP, LAB
from .cup_filter import library, PROBES, STOPS
from .cup_trace import DEFAULT, recover, RELEASE
from .cup_cycle import ingest as records


@dataclass
class Matrix:
    A: np.ndarray
    group: np.ndarray
    site: np.ndarray
    count: int

    @property
    def size(self):
        return len(self.group)


def responses(data, channel):
    columns = []
    groups = []
    ids = []
    count = 0
    models = [("base", 0.0)] + [
        (m, u)
        for m in PROBES
        for u in (-0.25, 0.0, 0.25)
        if not (m == "base" and u == 0.0)
    ]
    blocks = []
    for model, shift in models:
        g = library(data, channel, (model,), (shift,), 0.0, far=26.0, whole=True)
        sizes = [a.shape[1] for a in (g.head, g.rod, g.bias)]
        columns.extend((g.head, g.rod, g.bias))
        groups.extend(np.repeat([0, 1, 2], sizes))
        ids.extend(z[2] for z in g.rows + g.sites + g.drivers)
        blocks.append(dict(name=model, mm=shift, count=sizes))
        if not count:
            count = sum(sizes)
    # Exactly the same coefficients as the browser, rounded once.
    a = np.column_stack(columns).astype("<f4").astype(float)
    return Matrix(a, np.array(groups), np.array(ids), count), blocks


def write_matrices(data):
    meta = []
    for channel, name in enumerate(("glass", "metal")):
        m, blocks = responses(data, channel)
        file = LAB / f"metal-cups-{name}.bin"
        m.A.T.astype("<f4").tofile(file)
        meta.append(
            dict(file=file.name, blocks=blocks, sites=m.site[: m.count].tolist())
        )
    (APP / "columns.json").write_text(
        json.dumps(dict(x=STOPS.tolist(), channels=meta), separators=(",", ":")) + "\n"
    )


def read(channel, nominal=False):
    if channel not in (0, 1):
        raise ValueError("Check channel")
    d = json.loads((APP / "columns.json").read_text())
    spec = d["channels"][channel]
    blocks = spec["blocks"]
    counts = blocks[0]["count"]
    n = sum(counts)
    if any(r["count"] != counts for r in blocks) or not np.array_equal(d["x"], STOPS):
        raise ValueError("Unexpected columns")
    a = (
        np.fromfile(LAB / spec["file"], dtype="<f4")
        .reshape((len(blocks) * n, len(STOPS)))
        .astype(float)
    )
    if not np.isfinite(a).all() or np.max(abs(a)) > 4:
        raise ValueError("Invalid unit response")
    size = 1 if nominal else len(blocks)
    return Matrix(
        a[: size * n].T,
        np.tile(np.repeat([0, 1, 2], counts), size),
        np.tile(spec["sites"], size),
        n,
    )


def cost(m, mode, near=5.0):
    face = m.group == 0
    signed = face.astype(float)
    local = face | ((m.group == 1) & (m.site < near))
    # Maximise a value, or the negative of a desired minimum.
    if mode == "high":
        return signed, -signed
    if mode == "low":
        return -signed, signed
    if mode == "pos":
        return -local.astype(float), np.zeros(m.size)
    if mode == "neg":
        return np.zeros(m.size), -local.astype(float)
    raise ValueError("Unsupported quantity")


def verify(m, y, budget, error, w, positive, negative, plus, minus):
    """Maximise c*z. Establish a lower bound from a primal witness, and an
    upper bound from an arbitrary linear combination w of the observations."""
    a = m.A
    v = w @ a
    excess = np.maximum(plus - v, minus + v)
    surcharge = np.array([max(0.0, np.max(excess[m.group == i])) for i in range(3)])
    upper = w @ y + np.abs(w).sum() * error + surcharge @ budget
    lower = positive @ plus + negative @ minus
    used = np.bincount(m.group, positive + negative, minlength=3)
    resid = np.max(abs(a @ (positive - negative) - y))
    if (
        np.min([positive, negative]) < -1.0e-6
        or np.max(used - budget) > 1.0e-5
        or resid > error + 1.0e-5
        or upper - lower < -1.0e-5
        or upper - lower > 2.0e-4
    ):
        raise ArithmeticError(("Primal/dual gap", lower, upper, used, resid))
    return dict(
        lower=lower,
        upper=upper,
        residual=resid,
        used=used,
        charge=positive - negative,
        w=w,
    )


def invert(
    m,
    y,
    error=5.0,
    budget=(400.0, 200.0, 100.0),
    near=5.0,
    modes=("low", "high", "pos", "neg"),
):
    y = np.asarray(y, dtype=float)
    b = np.asarray(budget, dtype=float)
    n, mv = m.A.shape
    if not (
        y.shape == (n,)
        and np.all(np.isfinite(y))
        and b.shape == (3,)
        and np.all(np.isfinite(b))
        and np.min(b) >= 0
        and 0 <= error <= 1.0e6
        and 0 <= near <= 26.0
    ):
        raise ValueError("Invalid trace or bounds")
    # t variable for the minimum L-infinity discrepancy.
    c = np.c_[m.A, -m.A]
    g = np.eye(3)[m.group].T
    p = np.block(
        [[c, -np.ones((n, 1))], [-c, -np.ones((n, 1))], [g, g, np.zeros((3, 1))]]
    )
    rhs = np.r_[y, -y, b]

    def run(goal, lhs, limits):
        for method in ("highs", "highs-ipm"):
            v = linprog(
                goal,
                lhs,
                limits,
                method=method,
                options={
                    "primal_feasibility_tolerance": 1.0e-9,
                    "dual_feasibility_tolerance": 1.0e-9,
                    "presolve": method == "highs",
                },
            )
            if v.success:
                return v
        raise ArithmeticError(v.message)

    r = run(np.r_[np.zeros(2 * mv), 1.0], p, rhs)
    out = dict(required=r.fun)
    if r.fun > error + 1.0e-7:
        return out
    rhs[: 2 * n] += error
    for key in modes:
        a, d = cost(m, key, near)
        v = run(-np.r_[a, d], p[:, :-1], rhs)
        u = -v.ineqlin.marginals
        proof = verify(m, y, b, error, u[:n] - u[n : 2 * n], v.x[:mv], v.x[mv:], a, d)
        out[key] = proof["upper"] if key == "high" else -proof["upper"]
    return out


def ingest(file):
    return np.column_stack(
        [recover(t, v, p=DEFAULT, duration=RELEASE)[0] for t, v in records(file)]
    )


if __name__ == "__main__":
    import argparse
    from pathlib import Path

    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("file", type=Path)
    ap.add_argument("--error-fc", type=float, default=5.0)
    ap.add_argument("--near-mm", type=float, default=5.0)
    ap.add_argument("--nominal", action="store_true")
    a = ap.parse_args()
    y = ingest(a.file)
    print(
        json.dumps(
            {
                k: invert(read(i, a.nominal), y[:, i], a.error_fc, near=a.near_mm)
                for i, k in enumerate(["G", "M"])
            },
            allow_nan=False,
        )
    )
