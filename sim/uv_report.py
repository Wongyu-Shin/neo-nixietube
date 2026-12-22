"""Energy and count budget from resonantly re-absorbed Ne VUV to a green face.
Quenching is independent of the frequency walk, represented by survival weights.
Millimetres and microseconds. No validated coating is assumed.
"""

import argparse, json
from pathlib import Path
import numpy as np
from scipy import constants
from scipy.signal import fftconvolve

from .feedback_report import csvfile
from .pulse_report import write
from .line_flight import LINES, line, settings

ROUTES = ("direct2", "cascade2", "direct4", "cascade4")
CASES = {
    "none": (0.0, 0.0),
    "coolen": (0.0, 1.8),
    "phelps": (0.0, 4.1),
    "both": (4.1, 4.1),
}
DIST = 300.0
RADIUS = DIST * np.tan(np.deg2rad(10 / 120))
PITCH = 0.125
RIM = 3.6
NAMES = ("top", "side", "bottom", "outer")
STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500]


def history(folder, name, gas="uv"):
    d = np.load(folder / f"{gas}-{name}.npz")
    s = json.loads(str(d["box"]))
    paths = np.array([d[r] for r in ROUTES])
    count = d["totals"].astype(float)
    weights = (count[:, None] / paths.shape[1]) * np.ones(paths.shape[:2])
    assert np.allclose(weights.sum(1), count) and np.all(paths[:, :, 2] >= 0)
    return s, paths, weights


def emission(folder):
    nm, v = np.loadtxt(folder.parent / "inputs" / "nx-sco.csv", delimiter=",").T
    return 510 / 525 * np.interp(525, nm, v) / np.interp(510, nm, v)


def survival(paths, rates, N):
    rates = np.repeat(rates, 2)[:, None]
    return np.exp(-rates * 1.0e-20 * N * paths[:, :, 2] * 1.0e-6)


def face(paths, kind):
    n, t, x, y, z = [paths[:, :, i] for i in [0, 2, 3, 4, 5]]
    if kind == "top":
        return n == 2, x, y
    if kind == "side":
        return (n == 3) & (y < 0), x, z
    if kind == "bottom":
        return n == 1, x, y
    if kind == "outer":
        return (n == 1) & (np.abs(y) >= RIM), x, y
    raise ValueError("surface")


def mass(x, w):
    return float((x * w).sum())


def study(x, w):
    # Four independent strata with one scale per origin. For diagnostics
    # return the MC standard error and a conservative empirical Bernstein
    # interval with a union bound across strata, bounded outcomes [0,1].
    n = w.shape[1]
    assert np.min(x) >= 0 and np.max(x) <= 1
    v = x.var(axis=1, ddof=1)
    l = np.log(4 * len(v) / 0.05)
    span = np.sqrt(2 * v * l / n) + 7 * l / (3 * (n - 1))
    base = w.sum(1)
    return (mass(x, w), float(np.sqrt(v @ base**2 / n)), float(base @ span))


def roi(kind, box):
    return (
        (-box["x"], box["x"], 0, box["lid"])
        if kind == "side"
        else (-box["x"], box["x"], -box["y"], box["y"])
    )


def density(x, y, mask, w, box, kind):
    l, r, b, t = roi(kind, box)
    nx, ny = [round(i / PITCH) for i in (r - l, t - b)]
    a, ey, ex = np.histogram2d(
        y[mask], x[mask], bins=(ny, nx), range=((b, t), (l, r)), weights=w[mask]
    )
    assert abs(a.sum() - w[mask].sum()) < 1.0e-5
    return a, (ex[1:] + ex[:-1]) * 0.5, (ey[1:] + ey[:-1]) * 0.5


def peak(paths, w, s, box, kind, green):
    mask, x, y = face(paths, kind)
    # Freeze the spot on the first half of each of the four streams.
    train = np.arange(mask.shape[1]) < mask.shape[1] // 2
    flux, xc, yc = density(x, y, mask & train, 2 * w * s, box, kind)
    radius = max(RADIUS / np.diff(xc)[0], RADIUS / np.diff(yc)[0])
    k = int(np.ceil(radius + 1))
    grid = np.arange(-k, k + 1)
    kernel = (
        np.hypot(grid[None, :] * np.diff(xc)[0], grid[:, None] * np.diff(yc)[0])
        <= RADIUS
    )
    j, i = np.unravel_index(
        np.argmax(fftconvolve(flux, kernel, mode="same")), flux.shape
    )
    dist = np.hypot(x - xc[i], y - yc[j])
    disc = (dist <= RADIUS) & mask
    # Recount using exact coordinates and independent second halves.
    candidate = mass((disc & train) * s, 2 * w)
    hits = (disc & ~train).sum()
    tested, se, error = study((disc * s)[:, ~train], 2 * w[:, ~train])
    total, mc, _ = study(mask * s, w)
    factor = green * (3.5 / DIST) ** 2
    return dict(
        location=kind,
        total=total,
        mc=mc,
        x=xc[i],
        y=yc[j],
        training=candidate,
        hits=int(hits),
        checked=tested,
        se=se,
        span=error,
        rod=tested * factor,
        all_rod=total * factor,
    )


def walk(paths, w, info, model, name):
    survive = survival(paths, CASES[model], info[2]["N"])
    end = paths[:, :, 0]
    energy = np.repeat(
        [constants.h * constants.c / (info[k]["nm"] * 1.0e-9) * 1.0e12 for k in (2, 4)],
        2,
    )[:, None]
    loss = (1.0 - survive) * (end != 6)
    out = dict(
        name=name,
        model=model,
        total=w.sum(),
        uv_pJ=mass(w, energy),
        inside=mass(w, end == 6),
        unresolved=mass(w, (end == 0) * survive),
        atoms=mass(w, (end > 10) * survive),
        loss=mass(w, loss),
    )
    for i, k in enumerate(["floor", "lid", "sides", "ends", "liquid"], 1):
        out[k] = mass(w, survive * (end == i))
    out["exterior"] = sum(out[k] for k in ["floor", "lid", "sides", "ends"])
    out["exterior_pJ"] = mass(w, energy * survive * ((end >= 1) & (end <= 4)))
    err = (
        sum(
            out[k]
            for k in ["inside", "unresolved", "atoms", "loss", "exterior", "liquid"]
        )
        - out["total"]
    )
    assert abs(err) < 1.0e-4
    return out, survive


def summarize(folder):
    info = {c: line(c, 20)[0] for c in LINES}
    green = emission(folder)
    stats = []
    positions = []
    events = []
    maps = []
    total_samples = 0
    for name in settings():
        box, paths, w = history(folder, name)
        total_samples += paths.shape[0] * paths.shape[1]
        print(name, flush=True)
        for i, k in enumerate(ROUTES):
            ok = paths[i, :, 0] != 6
            t = paths[i, ok, 2]
            count = paths[i, ok, 1]
            events.append(
                dict(
                    name=name,
                    origin=k,
                    n=len(ok),
                    source=w[i].sum(),
                    rejected=int((~ok).sum()),
                    mean_us=t.mean(),
                    median_us=np.median(t),
                    late_us=np.quantile(t, 0.90),
                    draws=count.mean(),
                    max_draws=count.max(),
                    cdf=np.searchsorted(np.sort(t), STEPS) / len(t),
                )
            )
        for model in CASES:
            a, s = walk(paths, w, info, model, name)
            stats.append(a)
            if model == "coolen" or name == "one0":
                for kind in NAMES:
                    row = peak(paths, w, s, box, kind, green)
                    positions.append(dict(name=name, model=model, **row))
                    if name == "one0" and model == "coolen" and kind != "outer":
                        mask, x, y = face(paths, kind)
                        field, xc, yc = density(x, y, mask, w * s, box, kind)
                        assert abs(field.sum() - row["total"]) < 1.0e-5
                        maps.append(
                            dict(
                                kind=kind,
                                pixels=np.rint(field).astype(int),
                                size=roi(kind, box),
                            )
                        )
    ref = json.loads((folder / "cylinder.json").read_text())
    print(total_samples, green)
    write(
        "uv",
        dict(
            stats=stats,
            peaks=positions,
            hist=events,
            maps=maps,
            lines=list(info.values()),
            green=green,
            reference=ref,
            samples=total_samples,
            steps=STEPS,
        ),
    )
    csvfile("uv", stats)
    csvfile("uv-peaks", positions)
    csvfile(
        "uv-delay",
        [
            {k: v for k, v in t.items() if k != "cdf"}
            | {f"p{u:g}us": v for u, v in zip(STEPS, t["cdf"])}
            for t in events
        ],
    )
    csvfile("uv-cylinder", ref)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    summarize(cli.parse_args().folder)
