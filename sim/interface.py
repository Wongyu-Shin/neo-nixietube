"""Optical gap check under a metal drop. No assumption of electrical contact.

Layered plane waves with exp(-i*omega*t) convention. The wavelength and
distances are in vacuum nm. Drude constants describe EGaIn, not Galinstan.
"""

import csv
from dataclasses import dataclass, replace
import json
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parents[1]


@dataclass(frozen=True)
class Experiment:
    glass: float = 1.515
    oxide: float = 1.82
    thickness: float = 3.0
    medium: float = 1.0
    plasma: float = 13.5
    scattering: float = 1.05
    epsilon_infty: float = 1.08
    led: float = 633.0
    wavelength_spread: float = 10.0
    angle_spread: float = 0.12
    zero: float = 0.0


def dielectric(wavelength, exp):
    energy = 1239.841984332 / wavelength
    return exp.epsilon_infty - exp.plasma**2 / (energy * (energy + 1j * exp.scattering))


def amplitude(gap, angle, pol, wavelength, exp=Experiment()):
    """Tangential electric field reflection at the last glass surface."""
    k0 = 2 * np.pi / wavelength
    eps = [exp.glass**2, exp.medium**2, exp.oxide**2, dielectric(wavelength, exp)]
    x2 = eps[0] * np.sin(np.deg2rad(angle)) ** 2
    z = [np.sqrt(e - x2 + 0j) for e in eps]
    y = [a if pol == "s" else e / a for a, e in zip(z, eps)]
    r = [(l - r) / (l + r) for l, r in zip(y[:-1], y[1:])]
    result = r[-1]
    for j, d in [(1, exp.thickness), (0, gap)]:
        inc = result * np.exp(2j * k0 * z[j + 1] * d)
        result = (r[j] + inc) / (1 + r[j] * inc)
    return result


def power(gap, angle, pol, wavelength, exp=Experiment()):
    return abs(amplitude(gap, angle, pol, wavelength, exp)) ** 2


def read(gap, angle, pol, exp=Experiment(), n=5):
    """Aperture/source average; angles are internal angles in degrees."""
    roots, weights = np.polynomial.hermite.hermgauss(n)
    centers = exp.led + roots * np.sqrt(2) * exp.wavelength_spread
    theta = (
        np.asarray(angle)[..., None, None]
        + exp.zero
        + roots[:, None] * np.sqrt(2) * exp.angle_spread
    )
    values = power(np.asarray(gap)[..., None, None], theta, pol, centers, exp)
    return np.sum(values * np.outer(weights, weights), axis=(-1, -2)) / np.pi


ANGLES = np.array(
    [42.5, 43.0, 45.0, 48.0, 51.0, 54.0, 57.0, 60.0, 63.0, 66.0, 68.0, 70.0]
)
REGIONS = ((5, 25), (20, 80), (5, 10))
PSEUDO = 721403


def dataset(exp, gaps, angles=ANGLES, n=5):
    return np.stack(
        [
            read(np.array(gaps)[:, None], np.asarray(angles)[None, :], p, exp, n)
            for p in ("s", "p")
        ],
        axis=-1,
    ).reshape(len(gaps), 2 * len(angles))


def sample(train=True, count=140):
    e = Experiment()
    if train:
        import itertools

        yield e
        for glass, oxide, d, wp, g, zero in itertools.product(
            [1.51, 1.52],
            [1.75, 1.90],
            [1.0, 5.0],
            [0.98, 1.02],
            [0.88, 1.12],
            [-0.2, 0.2],
        ):
            yield replace(
                e,
                glass=glass,
                oxide=oxide,
                thickness=d,
                plasma=e.plasma * wp,
                scattering=e.scattering * g,
                zero=zero,
            )
    else:
        rng = np.random.default_rng(PSEUDO)
        for _ in range(count):
            u = rng.uniform
            yield replace(
                e,
                glass=u(1.51, 1.52),
                oxide=u(1.75, 1.90),
                thickness=u(1.0, 5.0),
                plasma=e.plasma * u(0.98, 1.02),
                scattering=e.scattering * u(0.88, 1.12),
                zero=u(-0.2, 0.2),
                wavelength_spread=u(7.0, 13.0),
                angle_spread=u(0.07, 0.2),
            )


def fit(a, b):
    """Largest certified scalar separation on finite clouds, one-norm <= 1.
    Row a must score >= near, b <= far. Use constraint generation."""
    from scipy.optimize import linprog

    k = a.shape[1]
    z = np.zeros(a.shape[1])
    ia = [0]
    ib = [0]
    cost = np.r_[np.zeros(2 * k), -1.0, 1.0]
    for _ in range(600):
        na, nb = len(ia), len(ib)
        A = np.block(
            [
                [-a[ia], a[ia], np.ones((na, 1)), np.zeros((na, 1))],
                [b[ib], -b[ib], np.zeros((nb, 1)), -np.ones((nb, 1))],
                [np.ones((1, k)), np.ones((1, k)), np.zeros((1, 1)), np.zeros((1, 1))],
            ]
        )
        sol = linprog(
            cost,
            A_ub=A,
            b_ub=np.r_[np.zeros(na + nb), 1],
            bounds=[(0, None)] * (2 * k) + [(None, None)] * 2,
            method="highs",
            options={
                "primal_feasibility_tolerance": 1.0e-9,
                "dual_feasibility_tolerance": 1.0e-9,
            },
        )
        assert sol.success
        z = sol.x[:k] - sol.x[k : 2 * k]
        draw = a @ z
        sparse = b @ z
        i, j = int(np.argmin(draw)), int(np.argmax(sparse))
        if draw[i] - sparse[j] >= -sol.fun - 1.0e-8:
            return z, float(draw[i]), float(sparse[j])
        if i not in ia:
            ia.append(i)
        if j not in ib:
            ib.append(j)
    raise RuntimeError("separation not found")


def training(exp=None):
    gaps = np.unique(
        np.r_[0:26:1, 30:201:5, 210:400:10, 400:1001:20, 1200.0, 1500.0, 2000.0, 3000.0]
    )
    cloud = np.array(
        [dataset(e, gaps) for e in sample()] if exp is None else [dataset(exp, gaps)]
    )
    return gaps, cloud


def lenses():
    # one s image, one p image, both axes, and all pairs of angles
    for i, angle in enumerate(ANGLES):
        yield str(angle) + "s", [2 * i]
        yield str(angle) + "p", [2 * i + 1]
        yield str(angle), [2 * i, 2 * i + 1]
        for j in range(i + 1, len(ANGLES)):
            yield (
                str(angle) + "+" + str(ANGLES[j]),
                [2 * i, 2 * i + 1, 2 * j, 2 * j + 1],
            )


def search(gaps, cloud, regions=REGIONS):
    out = []
    for left, right in regions:
        a = cloud[:, gaps <= left].reshape(-1, cloud.shape[-1])
        b = cloud[:, gaps >= right].reshape(-1, cloud.shape[-1])
        for name, idx in lenses():
            z, p, q = fit(a[:, idx], b[:, idx])
            out.append(
                dict(
                    near=left,
                    far=right,
                    name=name,
                    idx=idx,
                    weights=z.tolist(),
                    floor=p,
                    ceiling=q,
                    margin=p - q,
                )
            )
        ranks = [
            max(
                (
                    r
                    for r in out
                    if r["near"] == left and r["far"] == right and len(r["idx"]) == m
                ),
                key=lambda d: d["margin"],
            )
            for m in [1, 2, 4]
        ]
        print(
            left,
            right,
            [
                (r["name"], round(r["margin"], 6), np.round(r["weights"], 3))
                for r in ranks
            ],
            flush=True,
        )
    return out


def stokes(gaps, angles, exp=Experiment(), n=5):
    # 45 degree input. The sign for p refers to parallel tangent vectors
    # rather than right-handed local bases tied to opposite propagation.
    a, w = np.polynomial.hermite.hermgauss(n)
    l = exp.led + a * np.sqrt(2) * exp.wavelength_spread
    g = np.asarray(gaps)[:, None, None, None]
    theta = (
        np.asarray(angles)[None, :, None, None]
        + exp.zero
        + a[:, None] * np.sqrt(2) * exp.angle_spread
    )
    s, p = (amplitude(g, theta, axis, l, exp) for axis in ("s", "p"))

    def mean(v):
        return np.sum(v * np.outer(w, w), axis=(-1, -2)) / np.pi

    cs = mean(abs(s) ** 2)
    cp = mean(abs(p) ** 2)
    cross = mean(s * np.conjugate(p))
    return np.stack(
        [
            cs,
            cp,
            (cs + cp + 2 * cross.real) / 4,
            (cs + cp - 2 * cross.real) / 4,
            (cs + cp + 2 * cross.imag) / 4,
            (cs + cp - 2 * cross.imag) / 4,
        ],
        axis=-1,
    )


def compare_designs():
    g, air = training()
    wet = np.asarray([dataset(replace(e, medium=1.333), g) for e in sample()])
    pool = np.vstack([air, wet])
    stats = {}
    search_rows = []
    for label, test in [("dry", air), ("mixed", pool)]:
        batch = search(g, test)
        search_rows.extend(dict(domain=label, **r) for r in batch)
        stats[label] = [
            max(
                (
                    r
                    for r in batch
                    if r["near"] == a and r["far"] == b and len(r["idx"]) == m
                ),
                key=lambda d: d["margin"],
            )
            for a, b in REGIONS
            for m in (1, 2, 4)
        ]
    polar = np.arange(45.0, 80.1, 2.5)
    wave = np.array([stokes(g, polar, e) for e in sample()])
    # A quarter-wave plate at 45°, followed by an analyser at alpha.
    # Project the reflected tangential fields after the plate. At any
    # one angle, I = I0 + 0.5 Re(rs*rp.conj()*exp(-i*(2a-90))).
    records = []
    for alpha in range(180):
        delta = np.deg2rad(2 * alpha - 90)
        total = (wave[:, :, :, 0] + wave[:, :, :, 1]) / 4
        value = (
            total
            + (wave[:, :, :, 2] - wave[:, :, :, 3]) * np.cos(delta) / 2
            + (wave[:, :, :, 4] - wave[:, :, :, 5]) * np.sin(delta) / 2
        )
        near = value[:, g <= 5].max((0, 1))
        far = value[:, g >= 25].min((0, 1))
        for angle, a, b in zip(polar, near, far):
            records.append(
                dict(angle=angle, alpha=alpha, near=a, far=b, difference=b - a)
            )
    stats["quarter"] = max(records, key=lambda r: r["difference"])
    stats["gaps"] = len(g)
    stats["count"] = len(list(lenses()))
    stats["material"] = len(air)
    print(stats["quarter"])
    for key, records in [
        ("metal-polarization", search_rows),
        ("metal-waveplate", records),
    ]:
        with (ROOT / "web/public/lab" / (key + ".csv")).open("w", newline="") as f:
            w = csv.DictWriter(f, fieldnames=list(records[0]))
            w.writeheader()
            w.writerows(records)
    (ROOT / "web/app/gallium/polar.json").write_text(
        json.dumps(stats, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    compare_designs()
