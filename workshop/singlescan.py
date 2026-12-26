"""Screen one fixed coil at a time, including competing single-channel layouts.

Rank by the first side-to-side harmonic of the reaction of a *fixed* rim.
Use this ranking only to select cases for the moving contact calculation.
"""

from math import pi
from pathlib import Path
import sys

import numpy as np
from . import save
from .polebeat import project, spectrum
from .single import Winding, setup, winding_loss
from .rockstudy import numbers
from .swirlcheck import sheet

MESH = (10, 16, 44, 14, 96)
PATTERNS = ((4, 18), (6, 12), (8, 9), (9, 8), (12, 6), (16, 4), (18, 4))
FREQ = range(2000, 8501, 500)
SHIFTS = (0, 2, 4, 6, 8, 10, 12, 14, 16)
BUDGET = 1.25
FITS = 32  # mm reserved winding radius from base axis. Two mm remain to outer surface.
LIMITS = (12, 3)


def fixed(q, hz):
    z = q.base
    u = z.match(hz)
    L = z.L
    w = winding_loss(q, hz)
    P = w.sum() + u["watts"].sum()
    impedance = w.sum() - 2j * pi * hz * L + u["added"]
    rms = np.sqrt(BUDGET / P)
    V = abs(impedance) * rms
    current = min(rms, LIMITS[0] / abs(impedance), LIMITS[1])
    # RMS-normalised current envelope proportional to cos(x/2)^4.
    # Its square has mean 1 and first cosine amplitude 8/5.
    force = 0.0
    if z.c.shift:
        field = spectrum(z, hz)
        force = project(field, field, 1, both=False).real
        load = np.einsum("dij,id->j", q.projection[1], force)
        reaction, _ = q.ref.fixed(load, q.frequency, 0.005, q.l)
        force = 1.6 * abs(reaction) / q.ref.limit[0]
    c = z.c
    return dict(
        rows=c.rows,
        layers=c.layers,
        turns=c.turns,
        shift=c.shift,
        hz=hz,
        coil=c.copper,
        ohm=c.R,
        uH=L * 1e6,
        rmsI=rms,
        rmsV=V,
        index=force * rms**2,
        permittedI=current,
        permittedV=current * abs(impedance),
        loss=P * current**2,
        selected=force * current**2,
        source=q.frequency,
    )


def scan(path):
    rows = []
    for r, h in PATTERNS:
        for x in SHIFTS:
            c = Winding(rows=r, layers=h, shift=x)
            if c.bore + r * c.pitch + x > FITS:
                continue
            q = setup(path, "glass", MESH, c, cut=6, samples=6, res=(12, 12, 3))
            group = [fixed(q, hz) for hz in FREQ]
            rows.extend(group)
            print("sample", r, h, x, max(group, key=lambda v: v["selected"]), flush=True)
            del q
    return rows


KEYS = "rows layers turns shift hz coil ohm uH rmsI rmsV index permittedI permittedV loss selected source".split()
HEADER = "radial_layers axial_turns turns offset_mm carrier_Hz wire_m cold_ohm self_uH reference_A reference_V fixed_ratio limited_A limited_V limited_W limited_ratio pinned_mode_Hz"


def publish(rows):
    assert len(KEYS) == len(HEADER.split())
    sheet("single-scan", HEADER, ([r[k] for k in KEYS] for r in rows))
    tops = []
    for n, m in PATTERNS:
        group = [x for x in rows if (x["rows"], x["layers"]) == (n, m)]
        tops.append(max(group, key=lambda z: z["selected"]))
    save("single-scan", dict(top=tops, rows=len(rows), watts=BUDGET, limits=LIMITS, bound=FITS))


if __name__ == "__main__":
    path = Path(sys.argv[1])
    path.mkdir(parents=True, exist_ok=True)
    publish(numbers(scan(path)))
