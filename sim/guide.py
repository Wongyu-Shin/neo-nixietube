"""Secondary green transport after resonant neon light reaches a converter.
Per ultraviolet photon choose a visible direction *inside* a rectangular
guide. All rates below must still be multiplied by actual conversion into
the plate and by the actual edge outcoupling and temporal acceptance.
"""

from concurrent.futures import ThreadPoolExecutor
from functools import partial, lru_cache
from dataclasses import dataclass, asdict, replace
from pathlib import Path
import numpy as np
import argparse
import ctypes as ct
from .uv_report import (
    history,
    face,
    survival,
    CASES,
    emission,
    study,
    mass,
    RADIUS,
    DIST,
)
from .pulse_report import write
from .feedback_report import csvfile
from .line_flight import line


@dataclass(frozen=True)
class Panel:
    W: float = 35.0
    H: float = 25.0
    x: float = 0.0
    y: float = 0.0
    h: float = 0.5
    n: float = 1.49
    absorption: float = 1000.0
    edge: float = 0.95
    outer: float = 0.999
    inner: float = 0.99
    port: float = -2.25
    width: float = 0.7
    height: float = 0.5
    stem: float = 0.0
    finish: float = 0.999
    jacket: float = 0.0
    mixed: bool = False
    polished: bool = False
    cosine: bool = False
    limit: int = 768


def choices():
    b = Panel()
    yield "reference", b
    for k, val in (
        ("ideal", dict(absorption=0.0, edge=1.0, outer=1.0, inner=1.0, limit=2048)),
        ("clear", dict(edge=0.0)),
        ("open", dict(edge=0.0, inner=0.0)),
        ("diffuse", dict(mixed=True)),
        ("polished", dict(polished=True)),
        ("lambert", dict(cosine=True)),
        ("ports", dict(width=0.35)),
        ("thick", dict(h=1.0)),
        ("n1.3", dict(n=1.3)),
        ("n1.7", dict(n=1.7)),
        ("off", dict(port=9.0)),
        ("long", dict(limit=2048)),
        ("dark", dict(inner=0.0)),
        ("ceiling", dict(edge=0.99, inner=0.999, absorption=5000.0, limit=2048)),
    ):
        yield k, replace(b, **val)
    for edge in (0.85, 0.90, 0.95, 0.98, 0.99):
        for inner in (0.80, 0.90, 0.95, 0.98, 0.99, 0.995, 0.999):
            if (edge, inner) == (0.95, 0.99):
                continue
            yield (
                f"r{int(edge * 100)}-{int(1000 * inner)}",
                replace(b, edge=edge, inner=inner),
            )
    for a in (100.0, 250.0, 500.0, 2000.0, 5000.0, 0.0):
        yield "bulk" + str(int(a)), replace(b, absorption=a)
    for i, (w, h) in enumerate(
        (
            (24.0, 18.0),
            (18.0, 12.0),
            (12.0, 8.0),
            (8.0, 5.0),
            (5.0, 3.0),
            (3.0, 2.0),
            (2.0, 1.0),
        )
    ):
        plate = replace(b, W=w, H=h, x=-2.25)
        yield f"cut{i}", plate
        yield f"foil{i}", replace(plate, inner=0.90)
        yield f"rim{i}", replace(plate, y=-12.5 + h / 2)
        yield (
            f"best{i}",
            replace(plate, edge=0.99, inner=0.999, absorption=5000.0, limit=2048),
        )


@lru_cache(maxsize=2)
def lib(folder):
    d = ct.CDLL(str(folder.resolve() / "guide.so"))
    f = d.guide
    i, p = ct.c_int, ct.c_void_p
    f.argtypes = [i, p, p, i, i, i, p, p]
    f.restype = i
    d.interface_loss.argtypes = [ct.c_double, ct.c_double]
    d.interface_loss.restype = ct.c_double
    return d


def propagate(folder, rays, b, trace=False):
    rays = np.ascontiguousarray(rays, dtype=float)
    W, H = b.W, b.H
    a = np.array(
        [
            W,
            H,
            b.h,
            b.n,
            b.absorption,
            b.edge,
            b.outer,
            b.inner,
            b.port - b.x + 0.5 * W,
            b.width,
            b.height,
            b.stem,
            b.finish,
            b.jacket,
        ],
        float,
    )
    out = np.zeros((len(rays), 9))
    demo = np.zeros((b.limit + 1, 4)) if trace else None
    assert rays.ndim == 2 and rays.shape[1] == 4 and np.isfinite(rays).all()
    assert np.hypot(b.width, b.height) < 2 * RADIUS
    err = lib(folder).guide(
        len(rays),
        rays.ctypes.data,
        a.ctypes.data,
        b.limit,
        int(b.mixed),
        int(b.polished),
        out.ctypes.data,
        demo.ctypes.data if trace else None,
    )
    if err:
        raise ArithmeticError(err)
    assert np.allclose(out[:, :5].sum(1) + out[:, 8], 1.0, atol=1e-9, rtol=0.0)
    return out, demo


def incident(folder, source="one0", pressure=20, mode="coolen"):
    box, p, w = history(folder, source)
    mask, x, y = face(p, "top")
    loss = survival(p, CASES[mode], line(2, pressure)[0]["N"])
    assert box["x"] == 17.5 and box["y"] == 12.5
    return x, y, w, loss * mask, emission(folder)


def preview(folder, rays, out, b):
    candidates = np.flatnonzero(
        (out[:, 0] > 0.05) & (out[:, 6] >= out[:, 0] * 8) & (out[:, 6] < out[:, 0] * 24)
    )
    if not candidates.size:
        return []
    index = candidates[0]
    _, path = propagate(folder, rays[index : index + 1], b, True)
    k = round(out[index, 6] / out[index, 0])
    assert (
        abs(path[k, 0] - (b.port - b.x + 0.5 * b.W)) <= b.width * 0.5 + 1e-6
        and abs(path[k, 1]) < 1e-7
    )
    return path[: k + 1]


def evaluate(folder, src, entry, repeat=2, seed=92311):
    name, b = entry
    x, y, w, p, green = src
    select = (p > 0) & (abs(x - b.x) < b.W * 0.5) & (abs(y - b.y) < b.H * 0.5)
    q = np.zeros_like(p)
    ids = p[select]
    a, bx = x[select] - b.x + b.W * 0.5, y[select] - b.y + b.H * 0.5
    base = w[select] * ids
    rng = np.random.default_rng(seed)
    # Same random direction for a given input, irrespective of the crop.
    channels = np.zeros(9)
    display = None
    for j in range(repeat):
        mu, az = rng.random((2, *x.shape))[:, select]
        if b.cosine:
            mu = np.sqrt(mu)
        rays = np.c_[a, bx, mu, az]
        out, _ = propagate(folder, rays, b)
        if j == 0 and name == "reference":
            display = preview(folder, rays, out, b)
        q[select] += out[:, 0] * ids / repeat
        channels += (base @ out) / repeat
    photons, se, bound = study(q, w)
    initial = mass(p, w)
    gain = green * (3.5 / DIST) ** 2
    assert (
        abs(channels[0] - photons) < 1e-5
        and abs(channels[:5].sum() + channels[8] - base.sum()) < 1.0e-4
    )
    values = dict(
        name=name,
        **asdict(b),
        seed=seed,
        rays=repeat * len(base),
        input=initial,
        collected=base.sum(),
        coupled=photons,
        bulk=channels[1],
        plane=channels[2],
        mirror=channels[3],
        residual=channels[4],
        stem_loss=channels[8],
        path=channels[5] / photons if photons else None,
        turns=channels[6] / photons if photons else None,
        bounces=channels[7] / photons if photons else None,
        probability=photons / initial,
        pupil=photons * gain,
        se=se * gain,
        bound=bound * gain,
        required=54 / (photons * gain) if photons else None,
    )
    print(
        name,
        len(base),
        round(values["pupil"], 4),
        round(values["se"], 4),
        round(channels[4] * gain, 5),
        flush=True,
    )
    return values, display


def check(folder):
    b = Panel()
    n = b.n
    f = lib(folder).interface_loss
    assert abs(f(n, 1) - ((n - 1) / (n + 1)) ** 2) < 1e-14 and f(n, 0.5) == 1.0
    state = replace(b, edge=0.0, port=0.0, limit=1)
    sample = np.array(
        [[17.5, 1.0, 0.1, 0.75], [17.5, 1.0, 0.1, 0.25], [17.5, 1.0, 0.6, 0.75]]
    )
    out, _ = propagate(folder, sample, state)
    assert (
        abs(out[0, 0] - np.exp(-1 / np.sqrt(0.99) / b.absorption)) < 1e-12
        and out[1, 0] == 0.0
    )
    assert abs(out[2, 0] - b.outer * np.exp(-1.25 / b.absorption)) < 1e-12
    return dict(
        reflection=f(n, 1.0), trap=np.sqrt(1.0 - 1.0 / n**2), cone=1.0 - 1.0 / n**2
    )


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    cli.add_argument("--jobs", type=int, default=2)
    cli.add_argument("--basic", action="store_true")
    a = cli.parse_args()
    controls = check(a.folder)
    src = incident(a.folder)
    scan = list(choices())
    if a.basic:
        scan = scan[:15]
    with ThreadPoolExecutor(max_workers=a.jobs) as pool:
        rows = list(pool.map(partial(evaluate, a.folder, src), scan))
    if a.basic:
        return
    table = [x for x, _ in rows]
    choices_by_group = [
        (
            key,
            max(
                (z for z in table if z["name"].startswith(key)),
                key=lambda u: u["pupil"],
            )["name"],
        )
        for key in ("cut", "foil", "best")
    ]
    held = []
    for k in ["reference", "ceiling"] + [a[1] for a in choices_by_group]:
        for seed in (17037, 17038):
            v, _ = evaluate(a.folder, src, (k, dict(scan)[k]), repeat=4, seed=seed)
            held.append(v)
    csvfile("guide", table)
    csvfile("guide-repeat", held)
    write("guide", dict(table=table, held=held, path=rows[0][1], check=controls))


if __name__ == "__main__":
    main()
