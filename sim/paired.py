"""Can the two underside pads reject carried charge without a second cell?

Compared with identify.py, deposit a charge on every *newly exposed* site
rather than one line under the moving drop. Half-domain y symmetry. All 41
measurement positions share one 0.5 mm pitch, including the fine lattice.
"""

import csv
import json
from scipy.optimize import minimize

import numpy as np

if __package__:
    from .gallium import ROOT, drop, Stack
    from .pickup3d import Window
else:
    from gallium import ROOT, drop, Stack
    from pickup3d import Window

OUT = ROOT / "web/public/lab"
DATA = ROOT / "web/app/gallium"
POS = np.arange(-10.0, 10.1, 0.5)


def forward(
    *,
    mass=0.5,
    surface="soda",
    film=0.0,
    glass=1.0,
    trail=-16.0,
    residue=0.0,
    shift=0.0,
    step=0.5,
    side=16.0,
    half=32.0,
    width=6,
    extent=5,
    separation=1,
    eps=4.6,
):
    points = drop(mass, surface)["points"]
    cell = Stack(
        width=width,
        separation=separation,
        extent=extent,
        half=half,
        glass=glass,
        film=film,
        eps=eps,
    )
    model = Window(step, side, cell)
    pads, drive = model.electrodes()
    factor, bare = model.prepare(pads, drive)
    prev = None
    sites = []
    origins = []
    n = len(POS)
    carried = np.zeros((n, 2))
    bare_metal = carried.copy()
    deposits = np.zeros((n, n - 1, 2))
    j = np.searchsorted(model.x, trail)
    assert abs(model.x[j] + model.x[j - 1] - 2 * trail) < 1e-9
    wall = np.array(
        [[j - 1, model.ny // 2, model.wall], [j, model.ny // 2, model.wall]]
    )
    for k, x in enumerate(POS + shift):
        layers = model.body(points, x)
        footprint = set(map(tuple, layers[0]))
        if residue:
            base = footprint.copy()
            for a in range(1, round(residue / step) + 1):
                footprint |= {(i - a, j, z) for i, j, z in base}
            layers[0] = np.array(sorted(footprint))
        if prev is not None:
            exposed = sorted(prev - footprint)
            assert exposed and not set(sites).intersection(exposed)
            sites.extend(exposed)
            origins.extend([k - 1] * len(exposed))
        prev = footprint
        assert not footprint.intersection(sites) and not footprint.intersection(
            map(tuple, wall)
        )
        v, qp, qd, _ = model.weighting(layers, pads, drive, factor, bare)
        labels = np.vstack([wall, np.array(sites).reshape(-1, 3)]).astype(int)
        influence = (
            model.block(labels, pads) @ qp
            + np.hstack([model.block(labels, g) for g in layers]) @ qd
        )
        # Pad charge per pC = minus the weighting potential at the body
        # plus the potential at the balancing negative surface charge.
        carried[k] = influence[:2].mean(axis=0) - v
        bare_metal[k] = -v
        if sites:
            np.add.at(deposits[k], origins, influence[2:] - v)
    counts = np.bincount(origins)
    assert len(counts) == n - 1 and min(counts) == max(counts)
    return carried, bare_metal, deposits / counts[:, None], sum(counts) * 2 * step**2


def response(result, profile="uniform"):
    initial, body, transfer, _ = result
    n, m, _ = transfer.shape
    step = np.arange(m)
    age = np.maximum(np.arange(n)[:, None] - step - 1, 0)
    charge = np.ones(m)
    if profile == "remote":
        initial = body
    elif profile == "early":
        charge = np.exp(-step / 10)
    elif profile == "late":
        charge = np.exp(step / 10)
    elif profile == "leak":
        transfer = transfer * np.exp(-age[:, :, None] / 16.0)
        initial = initial * np.exp(-np.arange(n)[:, None] / 16.0)
    elif profile == "halfway":
        charge[: m // 2] = 0
    elif profile != "uniform":
        raise ValueError(profile)
    accumulated = (charge @ transfer) / charge.sum()
    a = np.stack((initial.T, accumulated.T), axis=2)
    return a - a.mean(axis=1, keepdims=True)


def mirrored(H):
    return (H[0] - H[1, ::-1]) / np.sqrt(2)


TRAIN = (
    "wall",
    "remote",
    "heavy",
    "light",
    "patch",
    "longPatch",
    "shift",
    "reverseShift",
    "leak",
)
# Freeze the nuisance set and noise allowance; the combinations below do
# not enter the optimisation. They include sign and step changes.
HELD = {
    "lighter": dict(mass=0.375, step=0.25),
    "heavier": dict(mass=0.75, step=0.25),
    "wall2": dict(trail=-14.0),
    "wall3": dict(trail=-20.0),
    "near": dict(shift=0.25, step=0.25),
    "nearBack": dict(shift=-0.25, step=0.25),
    "finePatch": dict(residue=0.5, step=0.25),
    "coat": dict(surface="af", film=0.10),
    "glass2": dict(glass=1.25, eps=6.0, step=0.25),
    "mixA": dict(mass=0.75, trail=-15.0, residue=0.5, shift=-0.5),
    "mixB": dict(mass=0.375, trail=-18.0, film=0.1, shift=0.5),
    "mixC": dict(trail=-14.0, surface="af", residue=1.5, shift=0.5),
}


def minimax(nominal, controls, max_noise=3.0):
    """Bound the worst cross-talk of initial charge under a noise budget."""
    H = nominal.reshape(-1, 2)
    B = np.array([m[:, :, 0].reshape(-1) for m in controls])
    target = np.array([0.0, 1.0])
    n = len(H)
    E = np.c_[H.T, np.zeros(2)]
    A = np.c_[np.vstack((B, -B)), -np.ones(2 * len(B))]
    w = np.linalg.pinv(H)[1]
    start = np.r_[w, max(abs(B @ w))]
    grad = np.eye(1, n + 1, n)[0]
    constraints = [
        dict(type="eq", fun=lambda x: E @ x - target, jac=lambda x: E),
        dict(type="ineq", fun=lambda x: -A @ x, jac=lambda x: -A),
        dict(
            type="ineq",
            fun=lambda x: max_noise**2 - x[:-1] @ x[:-1],
            jac=lambda x: np.r_[-2 * x[:-1], 0.0],
        ),
    ]
    solution = minimize(
        lambda x: x[-1],
        start,
        method="SLSQP",
        jac=lambda x: grad,
        constraints=constraints,
        options={"ftol": 1.0e-11, "maxiter": 500},
    )
    assert solution.success, solution.message
    out = solution.x[:-1].reshape(2, -1)
    out -= out.mean(axis=1, keepdims=True)
    assert max(abs(B @ out.ravel())) <= solution.x[-1] + 1.0e-7
    assert np.linalg.norm(out) <= max_noise + 1.0e-7
    return out


def weights(nominal, controls):
    # Both operators remove one independent offset per charge amplifier.
    standard = np.linalg.pinv(nominal.reshape(-1, 2))[1].reshape(2, -1)
    odd = np.linalg.pinv(mirrored(nominal))[1] / np.sqrt(2)
    symmetric = np.array([odd, -odd[::-1]])
    return np.stack((standard, symmetric, minimax(nominal, controls)))


def assess(nominal, cases):
    w = weights(nominal, [cases[k] for k in TRAIN])

    def bridge(matrix):
        return np.einsum("ijk,jkl->il", w, matrix).round(7).tolist()

    full = bridge(nominal)
    assert np.allclose(full, [[0, 1]] * len(w))
    noise = np.linalg.norm(w.reshape(len(w), -1), axis=1)
    rng = np.random.default_rng(2031)
    increments = rng.standard_normal((10000, 2, len(POS)))
    independent = np.einsum("ijk,tjk->it", w, increments)
    integrated = np.einsum("ijk,tjk->it", w, np.cumsum(increments, axis=2))
    errors = {k: bridge(matrix) for k, matrix in cases.items()}
    return dict(
        weights=w.round(9).tolist(),
        sd=noise.tolist(),
        cases=errors,
        train=TRAIN,
        held=list(HELD),
        abs95=np.percentile(abs(independent), 95, axis=1).tolist(),
        randomWalk95=np.percentile(abs(integrated), 95, axis=1).tolist(),
    )


def generate():
    controls = {
        "nominal": {},
        "wall": dict(trail=-13.0),
        "light": dict(mass=0.25),
        "heavy": dict(mass=1.0),
        "thick": dict(glass=1.5),
        "film": dict(film=0.10),
        "af": dict(surface="af"),
        "patch": dict(residue=1.0),
        "longPatch": dict(residue=2.0),
        "shift": dict(shift=0.5),
        "reverseShift": dict(shift=-0.5),
        "far": dict(half=48, side=24),
        "fine": dict(step=0.25),
    }
    cases = {}
    for name, kw in (controls | HELD).items():
        raw = forward(**kw)
        cases[name] = response(raw)
        print(name, "area", raw[-1], flush=True)
        if name == "nominal":
            area = raw[-1]
            for scenario in ("remote", "early", "late", "leak", "halfway"):
                cases[scenario] = response(raw, scenario)
    nominal = cases["nominal"]
    cases["gain"] = nominal * np.array([1.02, 0.98])[:, None, None]
    prev = json.loads((DATA / "identify.json").read_text())
    cases["straight"] = np.array(prev["nominal"]["matrix"])
    result = assess(nominal, cases)
    print(result["sd"], result["abs95"], result["randomWalk95"])
    for key, v in result["cases"].items():
        print(key, v, flush=True)
    with (OUT / "metal-crescent.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            [
                "x_mm",
                "A_per_initial",
                "A_per_new",
                "B_per_initial",
                "B_per_new",
                "fit_A",
                "fit_B",
                "mirror_A",
                "mirror_B",
                "robust_A",
                "robust_B",
            ]
        )
        for i, x in enumerate(POS):
            w.writerow(
                [
                    x,
                    *nominal[:, i, :].ravel(),
                    *np.array(result["weights"])[:, :, i].ravel(),
                ]
            )
    with (OUT / "metal-ambiguity.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            [
                "condition",
                "fit_initial_leak",
                "fit_new_gain",
                "mirror_initial_leak",
                "mirror_new_gain",
                "robust_initial_leak",
                "robust_new_gain",
            ]
        )
        for key, (standard, mirrored_row, robust) in result["cases"].items():
            w.writerow([key, *standard, *mirrored_row, *robust])
    result.update(
        area=float(area), matrix={k: v.round(9).tolist() for k, v in cases.items()}
    )
    (DATA / "paired.json").write_text(json.dumps(result, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    generate()
