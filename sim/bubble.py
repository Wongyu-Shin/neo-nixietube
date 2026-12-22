"""Inverse optical design of a printable sleeve for a moving air bubble.

Every feature is a ray path multiplied by intensity Fresnel coefficients.
Optimize a paper pattern on 50 strips. Reference: a Drude-metal ball in
the same optical bath with chosen white reflectors. No images are inputs.
"""

from dataclasses import dataclass, asdict, replace
from pathlib import Path
from functools import lru_cache
from argparse import ArgumentParser
from concurrent.futures import ThreadPoolExecutor
import csv
import ctypes as ct
import json

import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.optimize import lsq_linear

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "web/public/lab"
SITE = ROOT / "web/app/prism"


@dataclass(frozen=True)
class Scene:
    radius: float = 1.65
    aspect: float = 1.0
    x: float = 0.0
    y: float = 0.0
    z: float = 40.0
    yaw: float = 0.0
    pitch: float = 0.0
    index: float = 1.4746
    pet: float = 1.57
    thickness: float = 0.75
    tilt: float = 0.0
    white: float = 0.92
    dark: float = 0.035
    ambient: float = 0.15
    blur: float = 0.145


@lru_cache
def library(folder):
    f = ct.CDLL(str(folder.resolve() / "bubble.so")).bubble
    f.argtypes = [ct.c_int] * 2 + [ct.c_double] * 11 + [ct.c_void_p]
    f.restype = ct.c_int
    return f


def weights(folder, scene=Scene(), n=48, visits=24):
    a = np.zeros((3, n, n, 55))
    error = library(folder)(
        n,
        visits,
        scene.radius,
        scene.aspect,
        scene.x,
        scene.y,
        scene.z,
        np.deg2rad(scene.yaw),
        np.deg2rad(scene.pitch),
        scene.index,
        scene.pet,
        scene.thickness,
        scene.tilt,
        a.ctypes.data,
    )
    if error:
        raise ArithmeticError(f"bubble code {error}")
    assert np.isfinite(a).all() and np.min(a) >= -1.0e-9
    residual = abs(1 - a[:, :, :, :54].sum(3)).max()
    assert residual < 1.0e-9
    return a


def cards():
    # Coordinates increase from observer to rear on each side.
    y = np.arange(-24.0, 25.0, 2)
    bright = (y >= 2) & (y <= 14)
    stripe = (y >= 6) & (y <= 10)
    return {
        "dark": np.zeros(50),
        "white": np.ones(50),
        "bands": np.r_[bright, stripe].astype(float),
        "reverse": np.r_[bright[::-1], stripe[::-1]].astype(float),
    }


def system(w, scene, n):
    # Common entrance transmittance divides out in the relative comparison.
    background = w[:, :, :, :51].sum(3) * scene.dark + w[:, :, :, 51] * scene.ambient
    field = (scene.white - scene.dark) * w[:, :, :, :50]
    operator = np.concatenate([field, background[:, :, :, None]], axis=3)
    sigma = n * scene.blur / (2.5 * scene.radius)
    if sigma > 0:
        operator = gaussian_filter(operator, (0, sigma, sigma, 0), mode="nearest")
    return operator


def fit_terms(folder, scene, n):
    w = weights(folder, scene, n)
    blank, dot, metal = system(w, scene, n)
    A = (dot - blank).reshape(-1, 51)
    target = (metal - blank).reshape(-1, 51) @ np.r_[cards()["bands"], 1.0]
    P = A[:, :50]
    b = target - A[:, 50]
    return P.T @ P / len(b), P.T @ b / len(b), b @ b / len(b)


def solve(H, g, penalty):
    # Square-root least squares plus the squared first difference of each side.
    diff = np.delete(np.diff(np.eye(50), axis=0), 24, axis=0)
    M = H + penalty * (diff.T @ diff) / 48 + np.eye(50) * 1.0e-10
    upper = np.linalg.cholesky(M).T
    fit = lsq_linear(
        upper,
        np.linalg.solve(upper.T, g),
        bounds=(0.0, 1.0),
        method="bvls",
        tol=1.0e-12,
    )
    assert fit.success
    return fit.x


def evaluate(scene, w, patterns):
    n = w.shape[1]
    blank, dot, metal = system(w, scene, n)
    aim = (metal - blank) @ np.r_[cards()["bands"], 1.0]
    out = {}
    mask = w[2, :, :, 52] > 0
    for name, density in patterns.items():
        k = np.r_[density, 1.0]
        optical = (dot - blank) @ k
        real = (metal - blank) @ k

        def rms(v):
            return np.sqrt(np.mean(v[mask] ** 2))

        out[name] = dict(
            error=rms(optical - aim),
            fraction=rms(optical - aim) / rms(aim),
            sameSleeve=rms(optical - real),
            signal=rms(optical),
            metal=rms(aim),
            peak=np.quantile(optical[mask], 0.95),
            dim=np.quantile(optical[mask], 0.05),
            blank=np.mean((blank @ k)[mask]),
        )
    return out, dict(
        unresolved=w[1, :, :, 53][mask].mean(),
        maxError=abs(w[:, :, :, :54].sum(3) - 1).max(),
        ring=w[1, :, :, 54][mask].mean(),
        pixels=int(mask.sum()),
    )


def scene_list(train=True):
    if train:
        for yaw in (-8.0, 0.0, 8.0):
            for z in (20.0, 40.0, 60.0):
                for x in (0.0, -2.0, 2.0):
                    yield Scene(yaw=yaw, x=x, z=z)
    else:
        rng = np.random.default_rng(4158206)
        for group in qmc_points(128, 14, rng):
            (
                r,
                shape,
                x,
                y,
                z,
                yaw,
                pitch,
                liquid,
                pet,
                t,
                white,
                black,
                environment,
                blur,
            ) = group
            yield Scene(
                1.0 + 1.3 * r,
                1.0 + 0.18 * shape,
                6 * x - 3.0,
                6 * y - 3.0,
                18.0 + 44 * z,
                20 * yaw - 10.0,
                12 * pitch - 6.0,
                1.46 + 0.015 * liquid,
                1.55 + 0.05 * pet,
                0.4 + 0.7 * t,
                0.0,
                0.78 + 0.17 * white,
                0.025 + 0.055 * black,
                0.04 + 0.28 * environment,
                0.105 + 0.07 * blur,
            )


def qmc_points(count, d, rng):
    from scipy.stats import qmc

    return qmc.LatinHypercube(d, seed=rng).random(count)


def targets(folder, n=56):
    result = []
    grid = (0.0, 0.10, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5)
    for tilt in grid:
        terms = [fit_terms(folder, replace(x, tilt=tilt), n) for x in scene_list()]
        H, g, v = [np.mean(z, 0) for z in zip(*terms)]
        k = solve(H, g, 0.001)
        gas = []
        metal = []
        for z in [20.0, 40.0, 60.0]:
            scene = Scene(z=z, tilt=tilt)
            a = weights(folder, scene, 112)
            blank, dot, ball = system(a, scene, 112)
            gas.append((dot - blank) @ np.r_[k, 1.0])
            metal.append((ball - blank) @ np.r_[cards()["bands"], 1.0])

        def rms(a):
            return np.sqrt(np.mean(np.square(a)))

        result.append(
            dict(
                tilt=tilt,
                error=rms(np.array(gas) - metal) / rms(metal),
                change=rms(gas[0] - gas[2]),
                signal=min(rms(x) for x in gas),
                levels=k.tolist(),
            )
        )
    best = max(
        (x for x in result if x["error"] <= 0.32 and x["signal"] > 0.06),
        key=lambda t: t["change"],
    )
    return result, best


def current(folder, scene, methods, n=64):
    w = weights(folder, scene, n)
    result, check = evaluate(scene, w, methods)
    return dict(conditions=asdict(scene), result=result, check=check)


def encode(v):
    if isinstance(v, dict):
        return {k: encode(x) for k, x in v.items()}
    if isinstance(v, list):
        return [encode(x) for x in v]
    if isinstance(v, float):
        return float("%.9g" % v)
    return v


def detail(rows, method):
    y = np.array([s["result"][method]["error"] for s in rows])
    x = np.array([s["result"][method]["fraction"] for s in rows])
    m = np.array([s["result"][method]["sameSleeve"] for s in rows])
    w = np.array([s["result"]["bands"]["error"] for s in rows])
    return dict(
        median=float(np.median(y)),
        normalized=float(np.median(x)),
        p90=float(np.quantile(x, 0.9)),
        winner=int((y < w).sum()),
        max=float(np.max(x)),
        same=float(np.median(m)),
    )


def model(radius=0.00165, viscosity=1.41):
    speed = 1260 * 9.80665 * radius**2 / viscosity
    return dict(
        r_mm=radius * 1000,
        volume_uL=(4 * np.pi / 3) * radius**3 * 1.0e9,
        slow_mm_s=speed * 2000 / 9,
        fast_mm_s=speed * 1000 / 3,
        seconds40=0.04 / (speed * 2 / 9),
        re=1260 * 2 * radius * (speed / 3) / viscosity,
        bo=1260 * 9.80665 * (2 * radius) ** 2 / 0.0634,
    )


def solve_all(folder):
    candidates, best = targets(folder)
    tilt = best["tilt"]
    print("selected", tilt, flush=True)
    methods = cards() | dict(fit=np.array(best["levels"]))
    from functools import partial

    def results(scenes):
        with ThreadPoolExecutor(max_workers=4) as pool:
            return list(pool.map(partial(current, folder, methods=methods), scenes))

    test = results([replace(x, tilt=tilt) for x in scene_list(False)])
    train = results([replace(x, tilt=tilt) for x in scene_list(True)])
    stats = {k: detail(test, k) for k in methods}
    # The first invisible bubble is a direct control of the TIR criterion.
    verification = []
    for n, visits in [(48, 24), (96, 24), (192, 24), (256, 24), (96, 12), (96, 36)]:
        state = Scene(tilt=tilt)
        w = weights(folder, state, n, visits)
        score, check = evaluate(state, w, methods)
        verification.append(
            dict(n=n, visits=visits, **check, error=score["fit"]["error"])
        )
    scenarios = [
        replace(Scene(tilt=tilt), **params)
        for params in (
            {},
            dict(yaw=16.0),
            dict(x=5.0),
            dict(ambient=0.6),
            dict(white=0.50, dark=0.15),
            dict(blur=0.29),
            dict(aspect=1.30),
            dict(index=1.333),
        )
    ]
    assess = results(scenarios)
    data = dict(
        tilt=tilt,
        levels=best["levels"],
        choices=[{k: v for k, v in e.items() if k != "levels"} for e in candidates],
        fit=detail(train, "fit"),
        training=len(train),
        count=len(test),
        stats=stats,
        verify=verification,
        ideal=1 - Scene.index**-2,
        unresolved=max(e["check"]["unresolved"] for e in test),
        error=max(e["check"]["maxError"] for e in test),
        stress=assess,
        motion=[model(r / 1000) for r in (0.75, 1.0, 1.25, 1.5, 1.65, 2.0, 2.3, 3.0)],
    )
    (SITE / "bubble.json").write_text(
        json.dumps(encode(data), separators=(",", ":")) + "\n"
    )
    with (PUBLIC / "prism-bubble.csv").open("w", newline="") as f:
        table = None
        for kind, group in [("train", train), ("test", test), ("stress", assess)]:
            for i, item in enumerate(group):
                for m, r in item["result"].items():
                    row = dict(
                        group=kind,
                        scene=i,
                        pattern=m,
                        **item["conditions"],
                        **item["check"],
                        **r,
                    )
                    if table is None:
                        table = csv.DictWriter(f, fieldnames=list(row))
                        table.writeheader()
                    table.writerow(row)
    print(stats, flush=True)
    print(verification, flush=True)


if __name__ == "__main__":
    parser = ArgumentParser()
    parser.add_argument("folder", type=Path)
    solve_all(**vars(parser.parse_args()))
