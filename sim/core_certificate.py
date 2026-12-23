"""Independent verification of a trial potential for a continuum inequality.
Only the Python standard library is needed. Geometric predicates, energy,
and the strict comparison use integer or rational arithmetic. No field
solution is trusted. The experiment still has to meet the geometric,
material, charge and energy assumptions stated on the website.
"""

from collections import Counter
from fractions import Fraction as Q
import gzip
import json
import sys
from pathlib import Path

SCALE = 10_000  # integer representation of 1
UNITS = 10**8  # round each integral up to this many units per micrometre
EPS0 = Q("0.008855")  # upper bound in pF/mm


def require(ok, what):
    if not ok:
        raise ValueError(what)


def vec(a, b):
    return (a[0] - b[0], a[1] - b[1])


def dot(a, b):
    return a[0] * b[0] + a[1] * b[1]


def cross(a, b):
    return a[0] * b[1] - a[1] * b[0]


def cycle(v):
    return zip(v, (*v[1:], v[0]))


def touches(points, r):
    """Closed triangle intersects a closed disk centred on the origin."""
    if all(cross(a, b) >= 0 for a, b in cycle(points)):
        return True
    for a, b in cycle(points):
        d = vec(b, a)
        if dot(a, a) <= r * r or (
            0 <= -dot(a, d) <= dot(d, d) and cross(a, b) ** 2 <= r * r * dot(d, d)
        ):
            return True
    return False


def coverage(points, faces):
    """The oriented boundary equals one copy of the rectangle. Positive
    triangle orientations then give winding number one at every generic
    interior point. Opposite edge pairs enforce continuous interpolation.
    """
    require(all(0 <= a <= 7400 and -3000 <= b <= 9600 for a, b in points), "rectangle")
    require(len(points) == len(set(points)), "duplicates")
    edges = Counter()
    for t in faces:
        require(len(t) == 3 and 0 <= min(t) <= max(t) < len(points), "triangle")
        p, q, r = (points[j] for j in t)
        require(cross(vec(q, p), vec(r, p)) > 0, "orientation")
        edges.update(cycle(t))
    corners = [(0, -3000), (7400, -3000), (7400, 9600), (0, 9600)]
    rim = []
    for a, b in cycle(corners):
        require(a in points, "corner")
        d = vec(b, a)
        side = [i for i, p in enumerate(points) if cross(d, vec(p, a)) == 0 and p != b]
        rim.extend(sorted(side, key=lambda i: dot(d, points[i])))
    boundary = set(cycle(rim))
    require(all(edges[e] == 1 for e in boundary), "missing rim")
    require(
        all(
            n == 1 and edges[(j, i)] == int((i, j) not in boundary)
            for (i, j), n in edges.items()
        ),
        "edge incidence",
    )
    require(set(range(len(points))) == set(j for j, _ in edges), "unused vertex")


def prism(det, dy, dz, h, v, w):
    """Integral of |grad f|² over a right triangular prism, rounded upward.
    F is affine on each end triangle, and linear between the corresponding
    points along x. Both in-plane and axial gradients are integrated.
    """
    a = tuple(i - j for i, j in zip(w, v))
    axial = det * (sum(i * i for i in a) + sum(a) ** 2)

    def g(u):
        # det times the gradient in the plane, rotated by a right angle.
        return tuple(sum(d * b for d, b in zip(dirs, u)) for dirs in (dy, dz))

    b, c = g(v), g(w)
    transverse = dot(b, b) + dot(b, c) + dot(c, c)
    # axial/(24 h) + h * transverse/(6 det), then undo the potential scale.
    top = (axial * det + 4 * h * h * transverse) * UNITS
    den = 24 * h * det * SCALE * SCALE
    return (top + den - 1) // den


def read(path):
    with gzip.open(path, "rt", encoding="ascii") as stream:
        return json.load(stream)


def verify(trial):
    x = trial["x"]
    p = [tuple(a) for a in trial["vertices"]]
    faces = trial["faces"]
    vals = trial["values"]
    require(
        all(
            type(n) is int
            for rows in ([x], p, faces, vals)
            for row in rows
            for n in row
        ),
        "integers",
    )
    require(
        x[0] == 0 and x[-1] == 6000 and all(i < j for i, j in zip(x, x[1:])), "planes"
    )
    require(all(len(a) == 2 for a in p) and len(vals) == len(x), "dimensions")
    require(
        all(len(r) == len(p) and min(r) >= 0 and max(r) <= SCALE for r in vals),
        "values",
    )
    coverage(p, faces)
    require(not any(vals[-1]), "outer x plane")
    outer = {i for i, (y, z) in enumerate(p) if y == 7400 or z in (-3000, 9600)}
    wall = set()
    sums = [0, 0]
    ones = set()
    for t in faces:
        a, b, c = points = [p[i] for i in t]
        q = [vec(k, (1500, 0)) for k in points]
        hi = max(dot(k, k) for k in q)
        if touches(q, 400):
            outer.update(t)
        if touches(q, 1001) and hi >= 1000**2:
            wall.update(t)
        material = int(touches(q, 1001) and hi >= 500**2)
        if (
            hi >= 1000**2
            and min(k[0] for k in points) < 2100
            and max(k[1] for k in points) > -50
            and min(k[1] for k in points) < 4100
        ):
            ones.update(t)
        det = cross(vec(b, a), vec(c, a))
        dy, dz = zip(vec(b, c), vec(c, a), vec(a, b))
        poses = [tuple(row[i] for i in t) for row in vals]
        for i, j, v, w in zip(x, x[1:], poses, poses[1:]):
            sums[material] += prism(det, dy, dz, j - i, v, w)
    require(all(row[i] == 0 for i in outer for row in vals), "metal or boundary")
    require(
        all(
            vals[j + 1][i] == SCALE and vals[j][i] == SCALE
            for i in ones
            for j, d in enumerate(x[:-1])
            if d < 2350
        ),
        "drop envelope",
    )
    f = [max(row[i] for i in wall) for row in vals]
    distance = Q(
        sum((j - i) * (v + w) for i, j, v, w in zip(x, x[1:], f, f[1:])),
        2 * SCALE * 1000,
    )
    gas, glass = [Q(4 * n, UNITS * 1000) * EPS0 for n in sums]
    cap = gas * Q("1.01") + glass * 9
    useful = 60 - distance
    per_density = (useful * Q("3.02")) ** 2 / (2 * cap)
    bound = per_density * Q("133.24") ** 2
    vertical = Q(".22") * Q("9.80665") * 60 * 10**6
    require(bound > vertical, "insufficient lower bound")
    return dict(
        planes=x,
        peaks=f,
        denominator=SCALE,
        triangles=len(faces),
        prisms=len(faces) * (len(x) - 1),
        vertices=len(x) * len(p),
        gas=float(gas),
        glass=float(glass),
        cap=float(cap),
        distance=float(distance),
        effective=float(useful),
        unit=float(per_density),
        lower=float(bound),
        gravity=float(vertical),
        integerMargin=str((bound - vertical).numerator)
        + "/"
        + str((bound - vertical).denominator),
    )


if __name__ == "__main__":
    path = (
        Path(sys.argv[1])
        if len(sys.argv) > 1
        else Path("web/public/lab/metal-core-witness.json.gz")
    )
    print(json.dumps(verify(read(path)), indent=2))
