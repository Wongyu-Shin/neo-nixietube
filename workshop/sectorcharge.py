"""Impact of where charge can actually be left on the computed wall.

The coating is thin and is not added to the dielectric mesh. Split the
deposited charges into two source vectors on one geometry and solve each
basis independently, including the floating conductor constraint.
"""

from pathlib import Path
from math import pi
import sys
import numpy as np
from . import save
from .sectors import shares
from .sectorstudy import BASE
from .singleq import Vessel
from .quadrant import Surface, Pickup, check_linear
from .rockstudy import numbers
from .swirlcheck import sheet

CASES = {"glass": (1, 0), "coat": (0, 1), "same": (1, 1), "opposite": (1, -1)}


def profile(path, k=1, name="tilt"):
    with np.load(path / "sectors" / (name + ".npz")) as q:
        n = len(q["phi"])
        x = np.arange(n * k) / k
        j = x.astype(int)
        v = x - j
        phi = (x + 0.5) * 2 * pi / n
        t = np.outer(np.radians(q["phi"]), np.arange(1, n // 2 + 1))
        z = np.column_stack((np.ones(n), np.cos(t), np.sin(t))) @ q["a"]
        # The contact law is imposed at the nodes. Interpolate rather
        # than introducing Gibbs oscillations on the dry wall.
        h = z[:, j] * (1 - v)[None, :, None] + z[:, (j + 1) % n] * v[None, :, None]
        s = Surface(len(phi), (q["res"], h), dt=1 / (48 * BASE.hz))
        f = shares(phi, BASE.axis, BASE.width)
        if k == 1:
            np.testing.assert_allclose(f, q["f"])
            np.testing.assert_allclose(h[:, :, -1], q["wall"] + q["line"][q["idx"]], atol=1e-11)
        return s, f


def positive(pickup, Q):
    if Q.sum() < 1.0e-10:
        return np.zeros_like(Q), 0.0
    a, V = pickup.solve(Q)
    return V, max(a["err"], a["work"])


def fields(s, f, frame, mesh, taus, verify=False):
    g = Vessel(s, frame, mesh)
    err = check_linear(g)
    assert abs(err[0]) < 1e-8 and max(abs(err[1:])) < 0.002
    p = Pickup(g, 0.0)
    # Only vertices in the gas path above the metal and inside the cup.
    mask = (g.X <= g.radius) & (g.Z >= g.base) & (g.Z <= g.top)
    rows = []
    for tau in taus:
        q = g.deposit(tau or np.inf)
        qc = q * f[:, None]
        qg = q - qc
        Vg, eg = positive(p, qg)
        Vc, ec = positive(p, qc)
        if verify:
            V, _ = positive(p, q)
            np.testing.assert_allclose(Vg + Vc, V, atol=1e-7)
        for label, (a, b) in CASES.items():
            Q = a * qg + b * qc
            F = a * Vg + b * Vc
            v = F[:, mask]
            e = (Q * F).sum() / 2
            assert e >= -1e-12
            positive_v, negative_v = max(0.0, v.max()), min(0.0, v.min())
            rows.append(
                dict(
                    source=label,
                    tau=tau,
                    frame=frame,
                    n=s.n,
                    mesh=mesh,
                    qglass=qg.sum() * a,
                    qcoat=qc.sum() * b,
                    high=positive_v,
                    low=negative_v,
                    span=positive_v - negative_v,
                    energy=e,
                    error=max(eg, ec),
                )
            )
    return rows


def publish(path):
    s, f = profile(path)
    rows = []
    for j in range(48):
        rows.extend(fields(s, f, j, 0.90, (0.0, 0.010, 0.001), j % 12 == 0))
        if j % 8 == 7:
            print("wall", j, flush=True)
    peaks = [
        max((r for r in rows if r["source"] == k and r["tau"] == t), key=lambda r: r["span"])
        for k in CASES
        for t in (0.0, 0.01, 0.001)
    ]
    tests = []
    for factor, mesh in [(1, 1.35), (2, 1.1)]:
        alt, coverage = profile(path, factor)
        for j in sorted(set(t["frame"] for t in peaks)):
            tests.extend(fields(alt, coverage, j, mesh, (0.0, 0.010, 0.001)))
    refined = []
    for key in ["hz785", "refined"]:
        alt, coverage = profile(path, name=key)
        for j in range(48):
            refined.extend(fields(alt, coverage, j, 0.9, (0.0, 0.01, 0.001), j == 0))
            if j % 12 == 11:
                print("refined", key, j, flush=True)
    sheet(
        "sectors-charge",
        "source tau_s_zero_is_no_leak frame arcs mesh glass_pC coating_pC high_V low_V gas_span_V stored_pJ error",
        (t.values() for t in rows + tests + refined),
    )
    summary = []
    for v in peaks:

        def at(n):
            return next(
                a["span"]
                for a in tests
                if a["n"] == n
                and a["frame"] == v["frame"]
                and a["source"] == v["source"]
                and a["tau"] == v["tau"]
            )

        largest = max(a["energy"] for a in rows if a["tau"] == v["tau"] and a["source"] == v["source"])

        def peak(n):
            return max(
                a["span"]
                for a in refined
                if a["tau"] == v["tau"] and a["source"] == v["source"] and a["n"] == n
            )

        summary.append(
            dict(
                **v,
                fine=at(47),
                double=at(94),
                coarseMotion=peak(31),
                fineMotion=peak(63),
                maxEnergy=largest,
            )
        )
        print(summary[-1], flush=True)
    save("sectorsCharge", numbers(summary))


if __name__ == "__main__":
    publish(Path(sys.argv[1]))
