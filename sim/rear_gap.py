"""Test the assumption that the rear gas in a pressure-equalised liner stays dark.

Trace electrons on both sides of each separate rear gap. No charges are
prescribed at those two interfaces. A seed electron is still required.
The transverse grid, metal potential and graded dielectric response are
the same as for the front gap. This is an independent fixed-field screen.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
from functools import partial
import hashlib
import json
from pathlib import Path
from types import SimpleNamespace

import numpy as np
from .facing import Facing, carriers, count_energy
from .liner import geometry
from .feedback_report import bootstrap, csvfile
from .pulse_report import write


def rear(model, ratio, face, width, a0=0.0, b0=None):
    c, m = model.c, model.m
    b0 = c.backing[0] if b0 is None else b0
    gap = b0 - a0
    origin = c.glass + a0
    if gap <= 0 or face not in ("lower", "upper"):
        raise ValueError("rear gap")
    # z = 0 lies at the back face of the inner liner. Positive local z runs
    # out towards the housing for either gap. No metal protrudes into this gap.
    z = -m.z if face == "lower" else m.z - c.gap
    ids = np.where((z >= origin - 1e-9) & (z <= origin + gap + 1e-9))[0]
    ids = ids[np.argsort(z[ids])]
    assert np.allclose(np.diff(z[ids]), gap / (len(ids) - 1))
    assert np.allclose(z[ids[[0, -1]]], [origin, origin + gap])
    a, b = min(ids), max(ids)
    assert (m.interval_epsilon[a:b] == 1).all()
    u = -model.fields[0] + ratio * model.fields[1]
    energy = count_energy(m, u)[a:b].sum()
    phi = np.ascontiguousarray(u[ids].transpose((0, 2, 1)))
    phi -= phi.max()
    free = (np.abs(m.x[None, :] + 2.8) < width[0] / 2 - 1e-9) & (
        np.abs(m.y[:, None]) < width[1] / 2 - 1e-9
    )
    spare = SimpleNamespace(
        c=SimpleNamespace(h=c.h, gap=gap),
        free=np.stack([free, free]),
        metal=np.zeros(phi.shape, dtype=np.uint8),
    )
    return spare, phi, energy


def sweep(c):
    for r, q in [(0, 55), (0, 70), (1, 45)]:
        for f in ("lower", "upper"):
            yield r, q, f, 20, "base"
            if c.name in ("film-s200", "poly-s200"):
                yield r, q, f, 14, "pressure"
            if c.name == "film-s200":
                for tag in ("refine", "wider", "invert", "long"):
                    yield r, q, f, 20, tag
                yield r, q, f, 10, "pressure"


def run(folder, s, settings, pocket=None):
    r, q, f, p, tag = settings
    key = f"{s.c.name}-{r}-{q}-{f}-{p}-{tag}"
    if pocket is not None:
        key += f"-part{pocket[0]:.6f}-{pocket[1]:.6f}"
    path = folder / ("rear-" + key + ".npz")
    if path.exists():
        with np.load(path) as z:
            return json.loads(str(z["summary"]))
    seed = int(hashlib.sha256(key.encode()).hexdigest()[:8], 16)
    width = (20.0, 12.0) if tag == "wider" else (14.0, 8.0)
    rows, cols = (6, 14) if tag == "refine" else ((5, 10) if tag == "wider" else (3, 7))
    local, phi, e = rear(s, r, f, width, *(pocket or ()))
    if tag == "invert":
        phi = -phi + phi.min()
    n = 2 * int(local.free.sum()) if tag != "refine" else 5 * int(local.free.sum())
    assert np.ptp(phi) * q < 695
    counts, events, sites, _ = carriers(
        folder, local, phi, q, p, n, seed, rows, cols, tag == "long"
    )
    m, rho, lo, hi = bootstrap(events, sites, seed)
    half = rows * cols
    u = s.at(r)[1]["energy"]
    t = dict(
        case=s.c.name,
        face=f,
        tag=tag,
        ratio=r,
        q=q,
        torr=p,
        gap=local.c.gap,
        energy=e * q * q,
        share=e / u,
        peak=np.ptp(phi) * q,
        normal=np.abs(phi[-1] - phi[0]).max() * q,
        rho=rho,
        low=lo,
        high=hi,
        max_bin=m.sum(1).max(),
        ions=counts[:, :, 3].mean(),
        hard=counts[:, :, 5].mean(),
        film_ions=counts[:, sites < half, 3].mean(),
        outer_ions=counts[:, sites >= half, 3].mean(),
        lost=counts[:, :, 8].sum() / (counts[:, :, 3] + 1).sum(),
        n=n,
        groups=len(m),
        seed=seed,
        defect=counts[:, :, 10].max(),
    )
    print(key, round(t["peak"], 3), round(0.03 * rho, 5), flush=True)
    np.savez_compressed(
        path, summary=json.dumps(t), matrix=m, sites=sites, events=events
    )
    return t


def main(folder, jobs):
    targets = {
        "glass-s200",
        "poly-s200",
        "film-s100",
        "film-s200",
        "film-s300",
        "poly-s300",
        "glass-s300",
    }
    table = []
    for c in geometry():
        if c.name not in targets:
            continue
        # Use only chambers with a uniform step equal to the transverse one.
        if abs(round(c.backing[0] / c.h) * c.h - c.backing[0]) > 1e-8:
            continue
        s = Facing(c)
        with ThreadPoolExecutor(max_workers=jobs) as pool:
            table.extend(pool.map(partial(run, folder, s), sweep(c)))
        del s
    write("rear-gap", dict(table=table))
    csvfile("rear-gap", table)
    print(len(table), sum(r["n"] for r in table))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("folder", type=Path)
    cli.add_argument("--jobs", type=int, default=2)
    opt = cli.parse_args()
    main(opt.folder, opt.jobs)
