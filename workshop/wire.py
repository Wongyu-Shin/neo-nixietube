"""Round-wire numerals. x right, y up, z toward reader. Distances in mm.

A left turn is CCW as viewed from the front. Each corner of the ideal
construction polygon is replaced by a circle tangent to both segments.
The tab, tail and numeral are the same wire. 6 is a half-turn of 9.
"""

from math import acos, atan2, cos, degrees, sin, tan
from itertools import combinations

import numpy as np
from shapely import LineString, Point, box


D = 0.4
PIN = 3.0
PITCH = 2.0
INNER = 20.0
HEIGHT = 68.0
WIDTH = 46.0


def controls(w=8.8, h=15.0):
    # No tails crossing over a stroke. Each free end is trimmed after forming.
    curves = {
        0: [(0, -h), (-w, -h), (-w, h), (w, h), (w, -h), (1, -h)],
        1: [(1.5, h), (-4.7, h - 5.5)],
        2: [(w, -h), (-w, -h), (w, 4.2), (w, h), (-w, h), (-w, 9)],
        3: [(-w, -h), (w, -h), (w, 0), (-1, 0), (w, h), (-w, h)],
        4: [(5, h), (-w, -4), (3.6, -4)],
        5: [(-w, -h), (w, -h), (w, 0.6), (-w, 0.6), (-w, h), (w, h)],
        7: [(-2, -h), (w, h), (-w, h)],
        8: [
            (0, -h),
            (-w, -h),
            (-w, -4.6),
            (1.7, 0),
            (-w, 4.6),
            (-w, h),
            (w, h),
            (w, 4.6),
            (-1.7, 0),
            (w, -4.6),
            (w, -h),
            (1, -h),
        ],
        9: [(w, h), (-w, h), (-w, 0), (w - 1.4, 0)],
    }
    for k, stroke in list(curves.items()):
        a = stroke[0][0]
        curves[k] = [(a + (-7 if a > 0 else 7), -30), (a, -30)] + stroke
    curves[6] = [(-x, -y) for x, y in curves[9]]
    return [np.array(curves[k], float) for k in range(10)]


def turn(p, v, q, radius):
    u = v - p
    u /= np.linalg.norm(u)
    t = q - v
    t /= np.linalg.norm(t)
    a = atan2(u[0] * t[1] - u[1] * t[0], u @ t)
    trim = radius * tan(abs(a) / 2)
    left = np.sign(a) * np.array([-u[1], u[0]])
    c = v - u * trim + radius * left
    return c, v - u * trim, v + t * trim, a


def geometry(v, wire=D, pin=PIN, tol=0.001):
    r = (pin + wire) / 2
    out = [v[0]]
    pieces = []
    length = 0.0
    bends = []
    for j in range(1, len(v) - 1):
        c, start, end, a = turn(v[j - 1], v[j], v[j + 1], r)
        run = float((start - out[-1]) @ (v[j] - v[j - 1]) / np.linalg.norm(v[j] - v[j - 1]))
        if run < -1e-8:
            raise ValueError(f"overlapped tangency at {j}, {run}")
        pieces.append(("line", out[-1], start))
        out.append(start)
        length += run
        da = 2 * acos(1 - tol / r)
        n = max(2, int(np.ceil(abs(a) / da)))
        b0 = atan2(*(start - c)[::-1])
        mid = c + r * np.array([cos(b0 + a / 2), sin(b0 + a / 2)])
        for angle in np.linspace(b0, b0 + a, n + 1)[1:-1]:
            out.append(c + r * np.array([cos(angle), sin(angle)]))
        pieces.append(("arc", start, mid, end))
        out.append(end)
        bends.append(
            dict(
                pin=c,
                start=start,
                end=end,
                angle=degrees(a),
                at=length,
                run=run,
                through=length + r * abs(a),
            )
        )
        length += r * abs(a)
    run = float((v[-1] - out[-1]) @ (v[-1] - v[-2]) / np.linalg.norm(v[-1] - v[-2]))
    if run < -1e-8:
        raise ValueError("too short at free end")
    length += run
    pieces.append(("line", out[-1], v[-1]))
    out.append(v[-1])
    return np.array(out), bends, length, pieces


def active(line, h=INNER):
    return np.array(LineString(line).intersection(box(-15, -h - 1e-8, 15, h + 1e-8)).coords)


def inspect(v, pin=PIN, wire=D):
    pts, bends, length, pieces = geometry(v, wire, pin)
    s = LineString(pts)
    gap = min(np.linalg.norm(m["pin"] - n["pin"]) - pin for m, n in combinations(bends, 2))
    # closest approach to a different piece, not the arc or its two tangent legs
    clear = []
    for i, b in enumerate(bends):
        center = Point(*b["pin"])
        for j, part in enumerate(pieces):
            if abs(j - (2 * i + 1)) <= 1:
                continue
            if part[0] == "line":
                clear.append(center.distance(LineString(part[1:])) - (pin + wire) / 2)
            else:
                arc = bends[(j - 1) // 2]
                x = next(k for k, p in enumerate(pts) if np.allclose(p, arc["start"]))
                y = next(k for k, p in enumerate(pts) if np.allclose(p, arc["end"]))
                clear.append(center.distance(LineString(pts[x : y + 1])) - (pin + wire) / 2)
    return dict(
        points=pts,
        active=active(pts),
        bends=bends,
        length=length,
        pegGap=gap,
        clear=min(clear),
        simple=s.is_simple,
        minRun=min(q["run"] for q in bends),
        exposed=LineString(active(pts)).length,
    )


def standard(x):
    if isinstance(x, dict):
        return {k: standard(v) for k, v in x.items()}
    if isinstance(x, (list, tuple)):
        return [standard(v) for v in x]
    if isinstance(x, np.ndarray):
        return standard(x.tolist())
    if isinstance(x, (float, np.floating)):
        return round(float(x), 6)
    return x
