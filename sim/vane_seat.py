"""The actual metal shoulder is narrower than the cylindrical idealization.

A 0.2 mm shim contacts the reference ring. It starts at r=13.
The 0.1 mm step overhangs the dry glass and grounds its outer 0.25 mm.
Use a radial grid with an explicit node at the seat. An ideal metal/glass
contact without a dielectric bond line is assumed.
"""

from __future__ import annotations
from dataclasses import replace
import json
import numpy as np
from .oil_shell import cells, rectangular, compress
from .rings import triangles, _laplace
from .vane_time import design, TIME
from .vane_motion import Drainage
from .vane_relax import cost, Record
from .distribution import WEB
from .pulse_report import write
from .feedback_report import csvfile


def ledge(obj, gap):
    if gap < 0.2 or gap > 0.45:
        raise ValueError("shim range")
    h = gap - 0.10
    R = 11.75
    c = obj.cell
    count = len(c.ends)
    (nr,) = np.flatnonzero(np.abs(obj.r - R) < 1.0e-9)
    r = obj.r[: nr + 1]
    width = np.r_[obj.r, cells([12.0, 13.0], c.pitch)[1:]]
    blocks = [
        rectangular(width, cells([0.0, h], h / 9)),
        rectangular(r, cells([h, gap], 0.02)),
    ]
    p, ids = np.unique(
        np.vstack([b.reshape(-1, 2) for b in blocks]).round(10),
        axis=0,
        return_inverse=True,
    )
    ids = ids.reshape(-1)
    tri = []
    offset = 0
    for b in blocks:
        end = offset + b.size // 2
        tri.append(triangles(ids[offset:end].reshape(b.shape[:2]), c.reverse))
        offset = end
    tri = np.vstack(tri)
    K = _laplace(p, tri, np.ones(len(tri)))
    groups = np.full(len(p), -1, int)
    x, z = p.T
    for i, right in enumerate(c.ends):
        left = c.ends[i - 1] + c.slot if i else 0.0
        groups[(z < 1.0e-9) & (x >= left - 1.0e-9) & (x <= right + 1.0e-9)] = nr + i
    groups[(z < 1.0e-9) & (x >= c.ends[-1] + c.slot - 1.0e-9)] = nr + count
    groups[(x > 13.0 - 1.0e-9) | ((x >= R - 1.0e-9) & (z >= h - 1.0e-9))] = nr + count
    top = np.flatnonzero((z > gap - 1.0e-9) & (x < R - 1.0e-9))
    if not np.allclose(x[top], r[:-1]):
        raise ArithmeticError("missing surface node")
    groups[top] = np.arange(nr)
    M = compress(K, groups, nr + count + 1)
    # Hold the outermost glass/dry nodes at zero potential and truncate
    # the surface conduction mesh at the inside edge of the ground.
    obj.r = r
    obj.k = int(nr)
    obj.G = obj.G[: obj.n + nr, : obj.n + nr]
    return M[:nr, :nr], M[nr:, :nr]


def fixture(key, pitch, dx=0.0, rev=False, seat=True):
    c = replace(design(key, pitch), reverse=rev)
    a = Record(
        c,
        0.30 + dx,
        seconds=28800.0 if pitch < 0.12 else 0.0,
        slot=ledge if seat else None,
    )
    if key == "coin":
        a.lead[1, :] = 0.0
    return a


def rows(key, k, ratio, quiet):
    for pitch in (0.25, 0.125, 1 / 12):
        for reverse in (False, True):
            for seat in (False, True):
                obj = fixture(key, pitch, rev=reverse, seat=seat)
                if pitch >= 0.12:
                    A, err = Drainage(obj, ratio).run(0.0, TIME)
                    near = k @ A
                else:
                    A = obj.block(ratio, TIME)
                    near = quiet @ A
                yield dict(
                    key=key,
                    h=pitch,
                    rev=int(reverse),
                    seat=int(seat),
                    fixed=int(pitch < 0.12),
                    m=40 * near[0],
                    r=near[1],
                    dry=max(abs(near[2:])),
                    cost=cost(quiet if pitch < 0.12 else k, A),
                )


def report():
    early = json.loads((WEB / "vane-early.json").read_text())["choices"]
    fixed = json.loads((WEB / "vane-time.json").read_text())["trained"]
    entries = []
    for i in (0, 2):
        p = early[i]
        print("frame", p["key"], flush=True)
        entries.extend(
            rows(
                p["key"], np.asarray(p["fit"]), p["ratio"], np.asarray(fixed[i]["fit"])
            )
        )
    csvfile("vane-seated", entries)
    write("vane-seated", entries)


if __name__ == "__main__":
    report()
