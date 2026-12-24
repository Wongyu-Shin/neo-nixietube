"""Trace occultation by the full constant-volume mesh envelope.

A ray inside the bore has s=s0+s1*y and q=q0+q1*y along the tangent and
downward radial axes. Over a single station interval, h(s) and r(s) are
affine. The interior criterion (q-h)^2+(y/depth)^2<=r^2 is quadratic.
The test is for a clear path to metal, independent of visible brightness.
"""

import json
from dataclasses import replace
import numpy as np
from .bowl_aperture import Mirrors, R, position, copies, land, meeting
from .bowl_report import APP, save, table


def hit(q, exit, center, shape, turn=0.0, front=1.4, check_face=True):
    # q is the point where the ray reaches y=0 if unobstructed.
    alpha = np.radians(shape["alpha"] - turn)
    axes = np.array([[np.cos(alpha), np.sin(alpha)], [np.sin(alpha), -np.cos(alpha)]])
    s0, z0 = ((q - center) @ axes).T[:, :, None]
    s1, z1 = (((q - exit) / front) @ axes).T[:, :, None]
    throw = np.max(np.asarray(shape["rows"])[:, 2]) * shape["depth"]
    s, h, r = np.array(shape["rows"]).T
    ds = np.diff(s)
    assert np.all(ds > 0)
    # Most station intervals are out of reach, particularly at grazing
    # incidence to the plane of the entrance pupil.
    a = np.minimum(s0 - throw * s1, s0 + throw * s1)
    b = np.maximum(s0 - throw * s1, s0 + throw * s1)
    ii, j = np.nonzero((a <= s[1:]) & (b >= s[:-1]))
    s0 = s0[ii, 0]
    s1 = s1[ii, 0]
    z0 = z0[ii, 0]
    z1 = z1[ii, 0]
    with np.errstate(divide="ignore", invalid="ignore"):
        y1 = (s[j] - s0) / s1
        y2 = (s[j + 1] - s0) / s1
    lo = np.where(abs(s1) < 1e-12, -throw, np.maximum(-throw, np.minimum(y1, y2)))
    hi = np.where(abs(s1) < 1e-12, throw, np.minimum(throw, np.maximum(y1, y2)))
    dh, dr = np.diff(h)[j] / ds[j], np.diff(r)[j] / ds[j]
    q0, q1 = z0 - h[j] - dh * (s0 - s[j]), z1 - dh * s1
    r0, r1 = r[j] + dr * (s0 - s[j]), dr * s1
    aa = q1 * q1 + 1 / shape["depth"] ** 2 - r1 * r1
    bb = q0 * q1 - r0 * r1
    t = np.where(
        aa > 1e-14,
        np.clip(-bb / np.maximum(aa, 1e-14), lo, hi),
        np.where(aa * (lo + hi) + 2 * bb > 0, lo, hi),
    )
    inside = ((q0 + q1 * t) ** 2 + (t / shape["depth"]) ** 2 <= (r0 + r1 * t) ** 2) & (
        hi >= lo
    )
    result = np.zeros(len(q), dtype=bool)
    result[ii[inside]] = True
    return (
        result & (np.linalg.norm(exit - center, axis=1) <= R) if check_face else result
    )


def chords(m, deg, lag, n):
    center, ball = position(m, deg, lag=lag)
    crosses = ball @ copies()
    other = np.linalg.norm(crosses[:, None, :] - crosses[None, :, :], axis=2)
    j = 0 if deg >= 0 else 1
    join = (
        np.array([[0, 1], [2, 5], [3, 4]])
        if not j
        else np.array([[0, 5], [1, 4], [2, 3]])
    )
    begin, end = crosses[join].transpose(1, 0, 2)
    width = np.linalg.norm(begin - end, axis=1)
    # Rays connecting mirrored copies of one point in the ideal object plane.
    if not np.allclose(
        width, other[np.arange(6), np.argsort(other, axis=1)[:, 1]].min(), atol=1.0e-7
    ):
        raise ValueError("Opposite sectors exchanged")
    p = (np.arange(n) + 0.5) / n
    return (
        center,
        ball,
        width,
        (begin[:, None, :] + p[None, :, None] * (end - begin)[:, None, :]).reshape(
            -1, 2
        ),
    )


def inspect(m, shape, deg, lag, n=512):
    center, ball, width, rays = chords(m, deg, lag, n)
    q, entry, valid, hits = land(m, rays)
    area = hit(q, entry, center, shape, -5.726031395 + np.clip(deg, -lag, lag), m.front)
    return width, (valid & area).reshape(3, n), valid.reshape(3, n)


def closes(m, shape, deg, lag, n=512):
    width, ok, valid = inspect(m, shape, deg, lag, n)
    return dict(
        links=width * (1 - ok.mean(1)),
        masked=width * (1 - valid.reshape(3, n).mean(1)),
        width=width[0],
        lost=int(np.sum(~ok[:, [0, -1]])),
    )


def steady():
    info = json.loads((APP / "shapes.json").read_text())
    shape = info["forms"][99 - 27]
    return shape, (6 * info["ul"] / np.pi) ** (1 / 3)


def series(m, shape, lag, diameter, n=256):
    ideal = meeting(m, lag, diameter)
    rows = []
    for deg in np.arange(np.floor(ideal) - 7, round(ideal) + 8.1, 0.25):
        a = closes(m, shape, deg, lag, n)
        rows.append(dict(angle=deg, **a))
    return rows


def evaluate(m, shape, lag, d, n=256):
    data = series(m, shape, lag, d, n)
    first = [
        next((obj["angle"] for obj in data if obj["links"][j] <= 0.03), None)
        for j in range(3)
    ]
    all_three = next(
        (obj["angle"] for obj in data if not obj["lost"] and max(obj["links"]) <= 0.03),
        None,
    )
    return dict(
        ideal=meeting(m, lag, d), threshold=all_three, pairs=first, n=n, detail=data
    )


def stripes(valid, spot):
    """Encode contiguous [start, end) sample blocks, including obscured rays."""
    groups = []
    for v, s in zip(valid, spot):
        score = np.where(~v, 2, s.astype(int))
        starts = np.r_[0, 1 + np.flatnonzero(np.diff(score))]
        groups.append(
            [[a, b, score[a]] for a, b in zip(starts, np.r_[starts[1:], len(v)])]
        )
    return groups


def compare_paper(m, shape, d, n=512):
    from .bowl_flex import paper

    clearest = replace(m, cover=0.0)
    demo = []
    for lag in (0.0, 15.0, 17.4, 25.0):
        ideal = meeting(m, lag, d)
        series = []
        for theta in np.arange(np.floor(ideal) - 7, round(ideal) + 8.1, 0.25):
            center, ball, width, rays = chords(m, theta, lag, n)
            land_at, _, clear, _ = paper(clearest, rays)
            flat = (np.linalg.norm(land_at - ball, axis=1) <= d / 2) & clear
            _, metal, valid = inspect(m, shape, theta, lag, n)
            look = {}
            for key, fr, ok in (
                ("paper", flat.reshape(3, n), clear.reshape(3, n)),
                ("metal", metal, valid),
            ):
                g = (1 - fr.mean(1)) * width
                blocked = (1 - ok.mean(1)) * width
                look[key] = dict(
                    g=g,
                    blind=blocked,
                    all=bool(np.all(g <= 0.03) and fr[:, [0, -1]].all()),
                    parts=stripes(ok, fr),
                )
            series.append(dict(theta=theta, spacing=width[0], **look))
        at = {
            key: next((s["theta"] for s in series if s[key]["all"]), None)
            for key in ("paper", "metal")
        }
        demo.append(dict(lag=lag, ideal=ideal, **at, steps=series))
    return dict(n=n, demo=demo)


def main():
    shape, d = steady()
    m = Mirrors()
    grid = []
    lines = []
    for k, cfg in [
        ("main", m),
        ("shifted", replace(m, side=2.8)),
        ("left", replace(m, side=-2.8)),
        ("seam", replace(m, trim=0.3)),
        ("far", replace(m, dist=370.0)),
    ]:
        for lag in [0.0, 15.0, 17.4, 25.0]:
            line = evaluate(cfg, shape, lag, d)
            for row in line.pop("detail"):
                lines.append(
                    dict(
                        case=k,
                        lag=lag,
                        deg=row["angle"],
                        width_mm=row["width"],
                        lost=row["lost"],
                        **{
                            f"gap_{j + 1}_mm": val for j, val in enumerate(row["links"])
                        },
                        **{
                            f"mask_{j + 1}_mm": val
                            for j, val in enumerate(row["masked"])
                        },
                    )
                )
            grid.append(dict(case=k, lag=lag, **line))
    verify = []
    for lag in [0, 17.4]:
        for n in (128, 512, 1024):
            line = evaluate(m, shape, lag, d, n)
            line.pop("detail")
            verify.append(dict(lag=lag, **line))
    save("touch", dict(cases=grid, check=verify))
    table("contacts", lines)
    save("stripes", compare_paper(m, shape, d))


if __name__ == "__main__":
    main()
