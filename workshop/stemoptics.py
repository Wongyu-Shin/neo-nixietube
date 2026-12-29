"""Meridional visibility and apparent height through the straight sidewall.

In this plane the inner and outer normals are parallel. The ray is in gas,
glass and gas again. All distances are millimetres, angles are measured up
from the horizontal when tracing from the target to the entrance pupil.
"""

import csv
import numpy as np
from . import PLANS, PHOTO, save
from .contact import A, R
from .annulus import S0
from .rockstudy import numbers
from .swirlcheck import sheet

ANGLES = (8, 24, 42, 62)
EYE = 100.0
THICKNESS = 1.5
INDEX = 1.477
PUPIL = 2.8
FOV = 5.8
PIXELS = 840


def glass(angle, index=INDEX):
    return np.arcsin(np.sin(angle) / index)


def camera(deg):
    t = np.deg2rad(deg)
    focus = 11.15 - THICKNESS * (np.tan(t) - np.tan(glass(t)))
    return t, focus + 94.0 * np.tan(t), 94.0 / np.cos(t)


def rise(x, angle, xeye=EYE, index=INDEX):
    return (xeye - x - THICKNESS) * np.tan(angle) + THICKNESS * np.tan(glass(angle, index))


def elevation(x, z, xeye, zeye, index=INDEX):
    t = np.arctan2(zeye - z, xeye - x)
    for _ in range(5):
        b = glass(t, index)
        deriv = (xeye - x - THICKNESS) / np.cos(t) ** 2 + THICKNESS * np.cos(t) / (
            index * np.cos(b) ** 3
        )
        t += (zeye - z - rise(x, t, xeye, index)) / deriv
    assert np.max(abs(zeye - z - rise(x, t, xeye, index))) < 1.0e-9
    return t


def load():
    data = np.fromfile(PLANS / "fiber-surface.f32", "<f4").reshape(98, -1).astype(float)
    x, y = data[:2]
    k = np.flatnonzero((x > 6) & (y == 0))
    k = k[x[k].argsort()]
    # Positive x is the side of the coil. Verify edges are truly connected.
    meta = np.fromfile(PLANS / "fiber-mesh.u32", "<u4").astype(int)
    triangles = meta[3 + sum(meta[1:3]) :].reshape(-1, 3)
    edges = {tuple(sorted(p)) for p in np.c_[triangles.ravel(), np.roll(triangles, -1, axis=1).ravel()]}
    assert all((min(i, j), max(i, j)) in edges for i, j in zip(k, k[1:]))
    with (PLANS / "fiber-cycle.csv").open() as f:
        chart = list(csv.DictReader(f))[::3]
    force = np.array([float(t["force_ratio_0"]) for t in chart])
    limit = np.cos(np.deg2rad([R, A]))
    local = np.degrees(np.arccos(S0 - force * (limit[0] - limit[1]) / 2)) - 90.0
    z = data[2:, k] + 5.0
    rad = x[k]
    assert abs(rad[0] - 6.15) < 1.0e-6 and rad[-1] == 11.5 and len(chart) == len(z) == 96
    return rad, z, local


def examine(rad, z, local, deg):
    t, eye, length = camera(deg)
    targets = elevation(rad, z, EYE, eye)
    direct = targets[:, 0]
    hit = targets.argmin(1)
    seen = targets.min(1)
    apparent = eye - rise(rad[0], seen)
    offset = apparent - z[:, 0]
    # The polygonal slope is only a chord. Compare also to the local
    # contact-angle law, independently of the first mesh spacing.
    slope = np.degrees(np.arctan(((z[:, 1:] - z[:, :1]) / (rad[1:] - rad[0])).max(1)))
    threshold = np.maximum(slope, local)
    assert (offset >= -1.0e-10).all()
    assert np.all((hit == 0) == (np.degrees(direct) > slope))
    # Vertical section through both ends of the pupil. No claim about
    # skew paths, edge scatter or the camera's resolving power.
    cone = []
    for part in (-0.5, 0.5):
        x0 = EYE - part * PUPIL * np.sin(t)
        e = eye + part * PUPIL * np.cos(t)
        alpha = elevation(rad[0], z[:, 0], x0, e)
        cone.append(np.degrees(alpha))
    low, high = np.sort(np.stack(cone), axis=0)
    y_inner = eye - rise(11.5, direct)
    y_outer = eye - (EYE - 13.0) * np.tan(direct)
    assert (y_inner > 9.0).all() and (y_outer < 41.0).all()

    def coord(a):
        return (0.5 + length * np.tan(a - t) / FOV) * PIXELS

    toward = coord(direct)
    edge = coord(seen)
    assert edge.min() > 0 and toward.max() < PIXELS
    rows = []
    for j in range(len(z)):
        rows.append(
            dict(
                frame=j,
                actual=z[j, 0] - 5,
                apparent=apparent[j] - 5,
                error=offset[j] * 1000,
                direct=toward[j],
                edge=edge[j],
                theta=np.degrees(direct[j]),
                sight=np.degrees(seen[j]),
                chord=slope[j],
                local=local[j],
                pupilLow=low[j],
                pupilHigh=high[j],
                index=int(hit[j]),
                margin=low[j] - threshold[j],
            )
        )
    return dict(
        deg=deg,
        straight=int((hit == 0).sum()),
        clear=int((low > threshold).sum()),
        maxError=offset.max() * 1000,
        stroke=np.ptp(z[:, 0]),
        span=np.ptp(apparent),
        distance=length,
        pixel=np.ptp(edge),
        vertical=eye,
        focus=length - 0.6,
        rows=rows,
    )


def report():
    rad, z, local = load()
    runs = [examine(rad, z, local, d) for d in ANGLES]
    for r in runs:
        print(r["deg"], r["straight"], r["clear"], r["maxError"], r["span"], r["pixel"], flush=True)
    header = "deg frame actual_mm apparent_mm error_um direct_px edge_px angle_deg observed_deg chord_deg local_deg pupil_low_deg pupil_high_deg vertex margin_deg"
    sheet(
        "fiber-visibility",
        header,
        ([r["deg"], *numbers(list(row.values()))] for r in runs for row in r["rows"]),
    )
    for r in runs:
        r["rows"] = [r["rows"][i] for i in (25, 73)]
    save(
        "fiberSight",
        numbers(
            dict(
                frames=len(z),
                pixels=PIXELS,
                runs=runs,
                x=rad[:14] - rad[0],
                z=z[[25, 73], :14] - 5,
                first=(rad[1] - rad[0]) * 1000,
            )
        ),
    )


def boundary(file):
    from PIL import Image

    with Image.open(file) as im:
        mask = np.asarray(im.convert("L"), dtype=float)
    height, width = mask.shape
    assert height == PIXELS and width % 2 == 0
    strip = mask[:, width // 2 - 1 : width // 2 + 1].mean(axis=1)
    assert strip[50:180].min() > 230 and strip[-180:-50].max() < 10
    edges = []
    for t in (64, 128, 192):
        k = np.flatnonzero(strip < t)[0]
        assert not np.any(strip[k + 2 :] > t)
        edges.append(int(k))
    return edges


def calibrate(path):
    rad, z, local = load()
    out = []
    for angle in ANGLES:
        s = examine(rad, z, local, angle)
        for i in (25, 73):
            name = f"fiber-check{angle}-{i}"
            a = boundary(path / (name + ".png"))
            b = boundary(PHOTO / (name + ".webp"))
            value = s["rows"][i]["edge"]
            delta = max(abs(np.array(a + b) - value))
            assert delta < 1.01, (angle, i, a, b, value)
            out.append(dict(deg=angle, frame=i, original=a, web=b, target=value, delta=delta))
    save("fiberCheck", numbers(out))


if __name__ == "__main__":
    report()
