"""Motion of a straight tail, then a symmetric waist press for the eight.

The movable end is cut to length before the last closing bend. The four
inner posts of the press stay put. The two outer posts move horizontally.
The wire can slide, with no tensile strain and no springback in this model.
"""

import numpy as np
from math import sin, cos, atan2
from shapely import LineString, linestrings, distance, points, Point
from .wire import geometry, controls, D, PIN


def waist(v, amount, wire=D, pin=PIN):
    # Six arcs in the waist shrink to zero in the tall O. All other arcs
    # retain their angles. Bend allowance = neutral radius times radians.
    w, h = -v[3, 0], v[7, 1]
    end = atan2(w + v[5, 0], v[6, 1])
    r = (wire + pin) / 2
    g = v[6, 1] + r * np.tan(end / 2)

    def side(theta):
        s = (g - 2 * r * sin(theta)) / cos(theta)
        d = 2 * r * (1 - cos(theta)) + s * sin(theta)
        e = 2 * r * theta + s - g
        return s, d, e

    theta = amount * end
    s, d, e = side(theta)
    delta = side(end)[2] - e
    # Coordinates below exclude the tail. It translates with the lower end.
    if amount == 0:
        outline = controls(w, h + delta)[0]
        outline[:2, 1] -= delta
    else:
        dx = g - r * np.tan(theta / 2)
        cx = -w + dx * np.tan(theta)
        outline = v.copy()
        outline[[0, 1, 2, 3, 12, 13], 1] -= delta
        outline[[7, 8], 1] += delta
        outline[[4, 11], 1] = -dx
        outline[[6, 9], 1] = dx
        outline[5, 0] = cx
        outline[10, 0] = -cx
    corners = [[x * (w - r), y * g] for x in (-1, 1) for y in (-1, 1)]
    die = w + r - d
    return dict(
        polygon=outline,
        g=g,
        delta=delta,
        d=d,
        outer=die,
        inner=corners,
        theta=theta,
        gap=2 * (w - d) - wire,
        wire=wire,
        pin=pin,
    )


def press(v, steps=100):
    desired = geometry(v)[2]
    series = []
    for t in np.linspace(0, 1, steps + 1):
        setup = waist(v, t)
        pts, b, L, _ = geometry(setup["polygon"], tol=0.00025)
        posts = setup["inner"] + [[sign * setup["outer"], 0] for sign in (-1, 1)]
        path = LineString(pts)
        assert path.is_simple and abs(desired - L) < 1e-6
        assert min(path.distance(Point(q)) for q in posts) >= (D + PIN) / 2 - 0.0003
        series.append([t, setup["delta"], setup["outer"], setup["gap"], L])
    return np.array(series)


def wind(v, excess=0, steps=250, wire=D, pin=PIN):
    # Run the straight tail tangent to a new pin, with previous pins left in.
    # Test the moving metal from 1 mm beyond its live tangent. Closer than
    # that, it belongs to the same bend, not a second piece of the wire.
    p, b, L, pieces = geometry(v, wire, pin, tol=0.0005)
    result = []
    for j, z in enumerate(b):
        cut = np.where(np.linalg.norm(p - z["start"], axis=1) < 1e-6)[0][0]
        pre = LineString(p[: cut + 1])
        t = np.linspace(0, 1, steps + 1)[:, None]
        sign = np.sign(z["angle"])
        a = t * np.deg2rad(z["angle"])
        c = z["pin"]
        h = z["start"] - c
        dr = np.cos(a) * h + np.sin(a) * np.array([-h[1], h[0]])
        tangent = sign * np.stack([-dr[:, 1], dr[:, 0]], axis=1) / np.linalg.norm(dr, axis=1)[:, None]
        remaining = L - z["at"] - t * (z["through"] - z["at"]) + excess
        assert remaining.min() > 1
        tail = linestrings(np.stack([c + dr + tangent, c + dr + tangent * remaining], axis=1))
        ds = distance(tail, pre) - wire
        dp = (
            distance(tail[:, None], points([q["pin"] for q in b[:j]])[None, :]).min(axis=1)
            - (pin + wire) / 2
            if j
            else np.full_like(ds, 100)
        )
        # As angle increases, maximum tip speed is remaining straight length
        # in mm/rad. Fixed 1 mm start of test segment has speed <= r+1.
        speed = max(float(remaining.max()), (wire + pin) / 2 + 1)
        bound = min(ds.min(), dp.min()) - speed * abs(a[-1, 0]) / (2 * steps) - 0.0005
        result.append(
            dict(
                min=float(ds.min()),
                tool=float(dp.min()) if j else None,
                angle=float(t[ds.argmin(), 0]),
                clearance=float(bound),
            )
        )
    return result


if __name__ == "__main__":
    for i, v in enumerate(controls()):
        print(i, [round(q["clearance"], 3) for q in wind(v)])
        if i == 8:
            print(press(v)[[0, -1]])
            print(wind(waist(v, 0)["polygon"]))
