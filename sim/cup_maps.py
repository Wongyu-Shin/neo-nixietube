"""Meridional weighting-potential fields at the sample positions used in the viewer.
Storage is deterministic. Decode successive [repeat count, level] byte pairs,
radius-major with z increasing away from the centre, reflected about r=0.
"""

from pathlib import Path
import numpy as np
from shapely import contains_xy
from matplotlib.tri import LinearTriInterpolator, Triangulation
from .cup_shape import LAB, Tubes, objects, profile
from .cup_field import solve
from .cup_files import save

TRAVEL = (
    0.0,
    4.0,
    8.0,
    12.0,
    16.0,
    20.0,
    22.0,
    23.0,
    24.0,
    24.5,
    25.0,
    25.5,
    26.0,
    26.5,
    27.0,
    27.5,
    28.0,
    29.0,
    31.0,
    34.0,
    39.0,
    44.0,
    49.0,
)
WIDTH, HEIGHT = 1000, 81
LEFT, STEP = -3.5, 0.1


def encode(data):
    flat = np.asarray(data, dtype=np.uint8).ravel()
    splits = np.r_[0, np.flatnonzero(flat[1:] != flat[:-1]) + 1, len(flat)]
    out = bytearray()
    for i, j in zip(splits, splits[1:]):
        while i < j:
            n = min(255, j - i)
            out.extend((n, flat[i]))
            i += n
    return out


def decode(blob, shape):
    a = np.frombuffer(blob, dtype=np.uint8).reshape((-1, 2))
    return np.repeat(a[:, 1], a[:, 0]).reshape(shape)


def field(sol, grid, t, x, c):
    r, z = np.indices((HEIGHT, WIDTH), dtype=float)
    r = (r + 0.5) * STEP
    z = (LEFT + (z + 0.5) * STEP) * (2 * c - 1)
    w = LinearTriInterpolator(grid, sol.weights[:, c])(r, z)
    v = np.clip(w.filled(0.5), 1.0e-9, 1 - 1.0e-9)
    v = np.rint(np.clip(120 + 20 * np.log10(v / (1.0 - v)), 0, 240)).astype(np.uint8)
    mask = np.ma.getmaskarray(w).copy()
    for name, k, p in objects(t, x, x):
        if k >= 0:
            inside = contains_xy(p, r, z)
            # 241 (shield), 242 (sensing), 243 (metal), 244 (socket).
            level = 241 if k == 0 else 242 if k in (1, 2) else 243 if k == 3 else 244
            v[inside] = level
            mask &= ~inside
    if mask.sum():
        raise ArithmeticError(
            ("Unclassified pixel", x, c, mask.sum(), np.argwhere(mask)[0])
        )
    return v


def maps(ref):
    t = Tubes(exposed=26.0)
    meta = []
    data = bytearray()
    for x in TRAVEL:
        sol = solve(t, x, pitch=1.35)
        i = np.flatnonzero(ref["x"] == x)[0]
        assert np.max(abs(ref["K"][i] - sol.K)) < 1.0e-9
        g = Triangulation(*sol.xy.T, sol.triangles)
        for c in (0, 1):
            frame = field(sol, g, t, x, c)
            packed = encode(frame)
            assert np.array_equal(frame, decode(packed, frame.shape))
            meta.append(
                dict(
                    mm=x,
                    channel=c,
                    start=len(data),
                    length=len(packed),
                    fluid=sol.liquid[c],
                )
            )
            data.extend(packed)
    file = LAB / "metal-cups-map.bin"
    file.write_bytes(data)
    save(
        "map",
        dict(
            file=file.name,
            bytes=len(data),
            width=WIDTH,
            height=HEIGHT,
            step=STEP,
            left=LEFT,
            stroke=TRAVEL,
            frames=meta,
            profile=profile() + [0.0, t.offset],
        ),
    )
    return len(data)


if __name__ == "__main__":
    import sys
    from .cup_runs import load

    print(maps(load(Path(sys.argv[1]))))
