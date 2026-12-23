"""Two single-polarity prints with equal R, Q, sleeve signal and charge.

Only the potential objective is visible to the linear program. Evaluate
the unobserved ionic feedback separately on a refined, flipped mesh.
"""

from __future__ import annotations
from concurrent.futures import ProcessPoolExecutor
from itertools import product
from functools import lru_cache
from pathlib import Path
import argparse

import numpy as np
from scipy.optimize import linprog
from .annular_pickup import SIGNS
from .footprint_trials import NOMINAL
from .feedback_report import csvfile, width
from .pulse_report import write
from .meridian import domain
from .meridian_zoom import refine
from .meridian_glass import recurrence, reach
from .meridian_runs import GAMMA
from .sleeve import PATCH, Solved, distribution, Drop
from .rings import _laplace

RADII = np.linspace(0.0, PATCH, 13)
AREA = np.diff(RADII**2) / PATCH**2
HEIGHTS = (
    1.10,
    1.125,
    1.15,
    1.2,
    1.25,
    1.3,
    1.4,
    1.5,
    1.8,
    1.9,
    1.95,
    2.0,
    2.05,
    2.1,
    2.5,
    3.0,
    4.0,
)
Q = 40.0


def basis(d=2.0, h=0.10, flip=False, levels=0):
    m = NOMINAL.mesh(Drop(d), h, flip, radial=tuple(RADII[1:]))
    if levels:
        for i in range(levels):
            refine(m, 0.0, PATCH, 0.29 * 0.60**i, RADII[1:-1])
        m.K = _laplace(m.p, m.tri, m.eps)
    w = np.stack([distribution(m, b, a) for a, b in zip(RADII[:-1], RADII[1:])])
    sol, _ = m.solution()
    u = w @ sol.glass - sol.metal
    read = np.column_stack([u[:, 1], u[:, 2], u[:, 3:].sum(1)]) * SIGNS
    return m, w, read


def assigned(m, w, v):
    f = v @ w
    pads, metal, energy, phi = m.direct(1.0, -f, field=True)
    if abs(pads.sum()) > 1e-8 or abs(metal - f @ phi[m.face] - 2 * energy) > 1e-8:
        raise ArithmeticError("charge or energy")
    return Solved(m, phi, pads, metal, energy, f)


@lru_cache(maxsize=1)
def response_table():
    m, w, read = basis()
    axis = np.array([assigned(m, w, v).surface[0] for v in np.eye(len(w))])
    return axis, read, basis(1.1)[2]


def find_pair(cap=4.0, heights=(2.0,)):
    if cap < 1.0 or heights not in ((2.0,), (1.1, 2.0)):
        raise ValueError("sampling")
    axis, read, lower = response_table()
    f = np.vstack([read.T if d == 2.0 else lower.T for d in heights])
    k = len(axis)
    # Establish a well-conditioned orthogonal basis for equal measurements.
    H = np.vstack([np.ones(k), f])
    _, s, v = np.linalg.svd(H, full_matrices=False)
    if s[-1] < s[0] * 1e-12:
        raise ArithmeticError("dependent observations")
    a = np.vstack([np.c_[v, -v], np.r_[np.ones(k), np.zeros(k)]])
    opt = linprog(
        Q * np.r_[-axis, axis],
        A_eq=a,
        b_eq=np.r_[np.zeros(len(v)), 1.0],
        bounds=[(0, cap * x) for x in AREA] * 2,
        method="highs",
    )
    if not opt.success:
        raise ArithmeticError(opt.message)
    pair = opt.x.reshape(2, -1)
    if np.max(np.abs(f @ (pair[0] - pair[1]))) > 1e-10 or not np.allclose(
        pair.sum(axis=1), 1.0
    ):
        raise ArithmeticError("alias equality")
    return dict(
        cap=cap,
        heights=heights,
        signal=Q * pair @ read,
        axis=Q * pair @ axis,
        pair=pair,
        diff=-opt.fun,
        density=pair / AREA,
        condition=s[0] / s[-1],
    )


def scan(job):
    pair, d, h, flip = job
    m, w, read = basis(d, h, flip)
    y = pair @ read * Q
    states = [assigned(m, w, v) for v in pair]
    a = np.array([[s.charge[1], s.charge[2], s.gain] for s in states]) * Q
    if abs(a - y).max() > 1e-7:
        raise ArithmeticError("direct and weighting solutions disagree")
    return dict(
        d=d,
        h=h,
        flip=flip,
        signal=y,
        delta=(y[0] - y[1]) * 1e3,
        axis=[Q * s.surface[0] for s in states],
        peak=[Q * s.surface.max() for s in states],
        energy=[Q**2 * s.energy / 1e3 for s in states],
    )


def trial(job):
    folder, pair, sign, i, levels, h, sub, repeat = job
    m, w, read = basis(2.0, h, True, levels)
    s = assigned(m, w, pair[i])
    q = Q * sign
    extra = dict()
    if sign > 0:
        cut = np.r_[
            np.linspace(0.0, PATCH, len(AREA) * sub + 1),
            1.64,
            1.74,
            1.94,
            2.2,
            2.6,
            3.0,
            3.5,
            4.0,
        ]
        extra["cuts"] = cut
        weights = np.repeat(pair[i] / AREA, sub) * np.diff(cut[:-8] ** 2) / PATCH**2
        weights = np.r_[weights, np.zeros(8)]
        mask = (weights > 1e-10).astype(float)
    else:
        # The whole negative sphere is active. Polar bands have equal area.
        weights = np.full(12 * sub, 1 / (12 * sub))
        mask = np.ones_like(weights)
    if abs(weights.sum() - 1.0) > 1e-12:
        raise ArithmeticError("launch mass")
    d = domain(s)
    raw, b = d.track(
        folder,
        q,
        20.0,
        rings=len(weights),
        repeat=repeat,
        seed=109231,
        drift=0.005,
        stop=6000.0,
        **extra,
    )
    if raw[:, :, [8, 29]].sum():
        raise ArithmeticError(("tracking", job[2:], raw[:, :, [8, 29]].sum()))
    variants = []
    rng = np.random.default_rng(0x6721)
    sample = rng.multinomial(repeat, np.full(repeat, 1.0 / repeat), size=512) / repeat
    boot = (sample @ b.reshape(repeat, -1)).reshape(-1, len(weights), len(weights))
    for label, f in (("patch", mask), ("floor", np.ones_like(mask))):
        rho, alive = recurrence(b, f, weights)
        take = reach(b.mean(0) * f, weights)
        lo, hi = np.percentile(width((boot * f)[:, take, :][:, :, take]), [2.5, 97.5])
        variants.append(dict(case=label, rho=rho, lo=lo, hi=hi, alive=alive[:, 5]))
    return dict(
        q=q,
        side=i,
        levels=levels,
        h=h,
        sub=sub,
        n=len(weights) * repeat,
        extra=int(raw[:, :, 3].sum()),
        axis=q * s.surface[0],
        peak=d.swing * Q,
        signal=q * pair[i] @ read,
        ions=weights @ raw[:, :, 3].mean(0),
        threeP=weights @ raw[:, :, 5].mean(0),
        err=raw[:, :, 10].max(),
        variants=variants,
    )


def run(folder, jobs):
    base = find_pair()
    pair = base["pair"]
    cases = [
        find_pair(x, y)
        for x, y in product((1.0, 1.5, 2.0, 3.0, 4.0), ((2.0,), (1.1, 2.0)))
    ]
    print("gap", base["diff"], "extra observation", cases[-1]["diff"], flush=True)
    with ProcessPoolExecutor(max_workers=jobs) as pool:
        readings = list(
            pool.map(
                scan,
                (
                    (pair, d, h, f)
                    for d in HEIGHTS
                    for h, f in ((0.10, False), (0.05, True))
                ),
            )
        )
        samples = []
        for v in pool.map(
            trial,
            (
                (folder, pair, sign, t, *k)
                for k, sign, t in product(
                    [(3, 0.07, 1, 800), (4, 0.05, 1, 560), (3, 0.07, 2, 720)],
                    (1, -1),
                    (0, 1),
                )
            ),
        ):
            print(
                v["side"],
                v["q"],
                v["h"],
                v["levels"],
                v["sub"],
                v["n"],
                v["variants"][-1]["rho"],
                flush=True,
            )
            samples.append(v)
    csvfile(
        "annular-pair",
        [
            dict(
                i=i,
                low_mm=a,
                high_mm=b,
                area_mm2=np.pi * (b * b - a * a),
                A_pC=-Q * pair[0, i],
                B_pC=-Q * pair[1, i],
                A_uC_m2=-Q * base["density"][0, i] / (np.pi * PATCH**2),
                B_uC_m2=-Q * base["density"][1, i] / (np.pi * PATCH**2),
            )
            for i, (a, b) in enumerate(zip(RADII[:-1], RADII[1:]))
        ],
    )
    csvfile(
        "annular-height",
        [
            dict(
                h_mm=r["h"],
                flip=r["flip"],
                d_mm=r["d"],
                shape="AB"[i],
                axis_V=r["axis"][i],
                peak_V=r["peak"][i],
                energy_nJ=r["energy"][i],
                R_pC=u[0],
                Q_pC=u[1],
                sleeve_pC=u[2],
            )
            for r in readings
            for i, u in enumerate(r["signal"])
        ],
    )
    csvfile(
        "annular-gas",
        [
            dict(
                **{k: v for k, v in r.items() if k not in ("variants", "signal")},
                case=t["case"],
                rho=t["rho"],
                lo=t["lo"],
                hi=t["hi"],
                **{f"alive6_gamma_{g}": p for g, p in zip(GAMMA, t["alive"])},
            )
            for r in samples
            for t in r["variants"]
        ],
    )
    write(
        "annular-pair",
        dict(
            radii=RADII,
            q=Q,
            gamma=GAMMA,
            base=base,
            cases=cases,
            readings=readings,
            gas=samples,
        ),
    )
    print(
        "primary",
        sum(x["n"] for x in samples),
        "extra",
        sum(x["extra"] for x in samples),
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("--jobs", type=int, default=4)
    cfg = p.parse_args()
    run(cfg.folder, cfg.jobs)
