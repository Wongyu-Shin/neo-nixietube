"""Static field bases for a reversed P10 and parallel ideal emitters.

The two unit solutions keep the screen at zero. The electron model follows
only the first crossing of the open slab between their facing surfaces.
Distances in mm. Run from the root as python -m sim.emission <scratch>.
"""

from pathlib import Path
import argparse

import numpy as np
from scipy.ndimage import distance_transform_edt
from sim.planar import Slab


def make_source(slab, rows):
    if not rows:
        return slab.screen > 0
    # Equal pitch along the 14.4 mm portrait, centered on +/- 8.6.
    # A 0.20 mm emitting strip is deliberately resolvable on both grids.
    centers = 8.6 + 14.4 * ((np.arange(rows) + 0.5) / rows - 0.5)
    offset = abs(slab.y[:, None]) - centers
    active = ((offset >= -0.1 - 1.0e-7) & (offset < 0.1 - 1.0e-7)).any(1)
    assert active.sum() == 2 * rows * round(0.2 / slab.h)
    return active[:, None] & (abs(slab.x[None, :]) < 30.0)


def field_file(folder, digit, rows, guard, h, gap):
    return Path(folder) / f"v{digit}-{rows}-{guard:g}-{h:g}-{gap:g}.npz"


def compute(folder, digits, rows=0, guard=0.0, h=0.2, gap=1.5):
    # Reuse the same capacitance operator for all digits of a configuration.
    pending = [
        d for d in digits if not field_file(folder, d, rows, guard, h, gap).exists()
    ]
    if not pending:
        return
    assert h in (0.2, 0.1, 0.05) and abs(gap / 0.1 - round(gap / 0.1)) < 1e-7
    slab = Slab(h, h / 2, gap)
    source = make_source(slab, rows)
    profile = slab.foot.copy()
    if guard > 0:
        # Common conductor fills part of the inter-digit space. Leave
        # a lateral clearance from all numeral raster centres.
        profile[distance_transform_edt(profile == 0, sampling=h) > guard + 1.0e-7] = 12
    slab.sites = np.stack(
        [profile if k < slab.anode else 11 * source for k in slab.active]
    )
    slab.where = np.nonzero(slab.sites)
    slab.cond = slab.sites[slab.where] - 1
    emit = (
        source & (abs(slab.x[None, :]) < 30) & (abs(abs(slab.y[:, None]) - 8.6) < 7.2)
    )
    assert emit.any()
    uniform = np.ones(12)
    uniform[10] = 0.0
    crop = slice(slab.top, slab.anode + 1)
    common, _, err, steps = slab.potential(uniform)
    base = common[crop].copy()
    del common
    print("common", rows, guard, h, gap, steps, err, flush=True)
    for digit in pending:
        levels = np.eye(12)[digit]
        phi, _, eps, it = slab.potential(levels)
        # The lower plane absorbs, regardless of whether a ray hits
        # a digit, uncoated support or guard. The upper plane removes
        # returning electrons even in the slots (single-pass study).
        np.savez(
            field_file(folder, digit, rows, guard, h, gap),
            base=base,
            unit=phi[crop],
            x=slab.x,
            y=slab.y,
            foot=profile,
            source=source,
            emit=emit,
            h=h,
            gap=gap,
            residual=max(eps, err),
        )
        print("field", digit, rows, guard, h, gap, it, eps, flush=True)
        del phi


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("folder", type=Path)
    p.add_argument("--digits", type=int, nargs="+", default=[8])
    p.add_argument("--rows", type=int, nargs="+", default=[0, 1, 2, 3, 4, 6])
    p.add_argument("--guard", type=float, nargs="+", default=[0.0, 0.4])
    p.add_argument("--h", type=float, default=0.2)
    p.add_argument("--gap", type=float, default=1.5)
    opt = p.parse_args()
    opt.folder.mkdir(exist_ok=True, parents=True)
    for clearance in opt.guard:
        for rows in opt.rows:
            compute(opt.folder, opt.digits, rows, clearance, opt.h, opt.gap)
