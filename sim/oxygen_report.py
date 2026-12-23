"""Export time-resolved oxygen maps and grid checks for the release geometry."""

from dataclasses import asdict
from pathlib import Path
from concurrent.futures import ProcessPoolExecutor
import argparse

import numpy as np
from .oil_oxygen import (
    FilmTransport,
    Trial,
    release,
    RING,
    BANDS,
    C0,
    NM_PER_UM,
    BUNSEN,
)
from .feedback_report import csvfile
from .pulse_report import write

TIMES = np.unique(
    np.r_[
        0.0,
        1e-5,
        0.00003,
        0.0001,
        0.0003,
        0.001,
        0.003,
        0.01,
        0.03,
        np.round(np.arange(0.05, 2.001, 0.05), 4),
        0.313,
        0.55292,
        1.713,
        2.5,
        3.0,
        4.0,
        5.0,
        5.63,
    ]
)
PIXELS = 201
LAYERS = 12
MODES = {
    "ring": {},
    "passive": dict(static=True),
    "all": dict(active="all"),
    "slow": dict(rate=1.0),
    "middle": dict(rate=100.0),
    "dry": dict(external=0.0),
    "plug": dict(flow="plug"),
}
BASE = dict(dr=0.375, levels=12, dt=0.02)
TESTS = {
    "rough": dict(dr=1.5, levels=4, dt=0.08),
    "half": dict(dr=0.75, levels=8, dt=0.04),
    "fine": dict(dr=0.25, levels=16, dt=0.01),
    "outer": dict(**BASE, limit=1410),
    "flat": dict(**BASE, grading=1.0),
}


def cases():
    for r in range(2):
        for name, opts in MODES.items():
            for d in (500, 2000, 4000):
                yield name, Trial(**BASE, ring=r, diff=float(d), **opts)
        for name, opts in TESTS.items():
            yield name, Trial(**opts, ring=r)


def project(job):
    file, (name, config) = job
    with np.load(file) as raw:
        source = [raw[k] for k in ("r", "t", "h")]
    f = FilmTransport(config)
    img = []

    def mapper(t, model, h, c):
        if name not in MODES or t > 2.0:
            return
        axis = np.linspace(-100, 100, PIXELS) + RING
        z = (np.arange(LAYERS) + 0.5) / LAYERS
        level = np.stack([np.interp(axis, model.r, a) for a in c.T])
        j = np.clip(np.searchsorted(model.z, z), 1, model.L - 1)
        w = np.clip((z - model.z[j - 1]) / (model.z[j] - model.z[j - 1]), 0.0, 1.0)[
            :, None
        ]
        vals = level[j - 1] * (1 - w) + level[j] * w
        img.append(np.rint(vals * 255).astype(np.uint8))

    out = f.run(source, TIMES, mapper)
    return name, config, out, np.array(img)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("scratch", type=Path)
    p.add_argument("--jobs", type=int, default=2)
    opt = p.parse_args()
    opt.scratch.mkdir(parents=True, exist_ok=True)
    src = opt.scratch / "separation.npz"
    r, t, h = release()
    np.savez(src, r=r, t=t, h=h)
    table, summary, images = [], [], bytearray()
    peak = 0.0
    times = TIMES[TIMES <= 2.0]
    axis = np.linspace(-100, 100, PIXELS) + RING
    from scipy.interpolate import CubicSpline

    slots = CubicSpline(t, CubicSpline(r, h, axis=1)(axis))(times)
    with ProcessPoolExecutor(opt.jobs) as pool:
        for name, c, rows, buf in pool.map(project, [(src, case) for case in cases()]):
            offset = len(images) if buf.size else -1
            images.extend(buf.tobytes())
            nm = np.array([x["nm"] for x in rows])
            summary.append(
                dict(
                    mode=name,
                    ring=c.ring,
                    D=c.diff,
                    nm=nm,
                    offset=offset,
                    stock=rows[0]["stock"],
                    dr=c.dr,
                    levels=c.levels,
                    dt=c.dt,
                )
            )
            peak = max(peak, max(abs(x["error"]) for x in rows))
            for row in rows:
                table.append(dict(name=name, **asdict(c), **row))
            print(
                name,
                c.ring,
                c.diff,
                np.interp(0.55, TIMES, nm),
                np.interp(2, TIMES, nm),
                flush=True,
            )
    csvfile("oxygen-film", table)
    path = Path("web/public/lab/metal-oxygen.bin")
    path.write_bytes(images)
    write(
        "oil-oxygen",
        dict(
            r=RING,
            width=BANDS,
            times=TIMES,
            count=len(times),
            pixels=PIXELS,
            layers=LAYERS,
            bytes=len(images),
            slots=slots,
            C0=C0,
            bunsen=BUNSEN,
            nm=NM_PER_UM,
            peak=peak,
            cases=summary,
        ),
    )


if __name__ == "__main__":
    main()
