"""Reverse ray trace of a 50 mm crown singlet in front of a sealed cell.

The eye plane is z = -D, the front vertex is z = 0. The screen coordinate
of a ray is the (x,y) point where its incident line crosses z = 0.
All distances in mm. Angles measured in air. Positive z looks into the cell.
"""

from __future__ import annotations

from dataclasses import dataclass
import numpy as np

WAVE = {"C": 1.51432, "d": 1.51680, "F": 1.52238}
NG = 1.515
NO = 1.403
CELL = 9.0
FILL = 7.0
THICK = 2.0


def dot(a, b):
    return np.einsum("...i,...i->...", a, b)


def norm(a):
    return np.sqrt(dot(a, a))


def unit(a):
    return a / np.maximum(norm(a)[..., None], 1.0e-15)


def flat(v):
    return np.concatenate((v, np.ones(v.shape[:-1] + (1,))), axis=-1)


@dataclass(frozen=True)
class Lens:
    f: float = 100.0
    thick: float = 8.3
    fraction: float = 0.50
    index: float = WAVE["d"]
    radius: float = 25.0
    clear: float = 23.0
    rim: float = 1.0
    guard: float = 1.5

    def separation(self, gap, ng=NG):
        # gap is the paraxial air-equivalent clearance, never optical path.
        return np.asarray(gap) + self.guard * (1 - 1 / ng)

    @property
    def curves(self):
        # Surfaces are convex, or one face is flat. Fix the effective focal
        # length at n=index. fraction is the share of thin surface powers.
        h = self.fraction
        if (
            not 0 <= h <= 1
            or self.guard < 0
            or self.f <= 0
            or self.index <= 1
            or self.thick <= 0
            or not 0 < self.clear <= self.radius
        ):
            raise ValueError("lens data")
        disc = 1 - 4 * h * (1 - h) * self.thick / (self.index * self.f)
        if disc < 0:
            raise ValueError("lens thickness")
        power = 2 / (self.f * (1 + np.sqrt(disc)) * (self.index - 1))
        return np.array((h * power, -(1 - h) * power))

    def profile(self, r):
        c = self.curves
        r = np.asarray(r)
        dr2 = (r[..., None] * c) ** 2
        if np.max(dr2) >= 1:
            raise ValueError("beyond vertex")
        return np.array([0, self.thick]) + (r[..., None] ** 2 * c) / (
            1 + np.sqrt(1 - dr2)
        )

    @property
    def edge(self):
        z = self.profile(self.radius)
        return z[1] - z[0]

    def matrix(self, n=None):
        c1, c2 = self.curves
        if n is None:
            n = self.index
        a, b = (n - 1) * c1, -(n - 1) * c2
        h = self.thick / n
        return np.array([[1 - h * a, h], [h * a * b - a - b, 1 - h * b]])

    def paraxial(self, gap, oil=FILL, n=None, plate=THICK, ng=NG, no=NO):
        return np.array(
            [1.0, gap + plate / ng + np.asarray(oil) / no], dtype=float
        ) @ self.matrix(n)

    @property
    def back_focus(self):
        m = self.matrix()
        return -m[0, 0] / m[1, 0]


def interface(x, v, c, n1, n2):
    """Advance from a vertex plane to the actual sphere and refract.

    Rationalized near root of delta = c/2*(|x+delta*v|² + delta²).
    c is signed. An axial plane is the exact c=0 limit.
    v is the incident slope dx/dz. Returned direction is unit length.
    """
    u = 1 - c * dot(x, v)
    r2 = dot(x, x)
    q = u**2 - (1 + dot(v, v)) * r2 * c * c
    dz = c * r2 / np.maximum(1.0e-9, u + np.sqrt(np.maximum(0.0, q)))
    X = x + dz[..., None] * v
    N = np.concatenate((X * c, (dz * c - 1)[..., None]), axis=-1)
    a = unit(flat(v))
    cosine = -dot(a, N)
    eta = n1 / n2
    disc = 1 - eta**2 * (1 - cosine**2)
    ct = np.sqrt(np.maximum(0.0, disc))
    ray = eta * a + (eta * cosine - ct)[..., None] * N
    valid = (q > 0) & (cosine > 0) & (disc > 0) & (ray[..., 2] > 0)
    trans = power(cosine, ct, n1, n2)
    return X, dz, ray, valid, trans


def power(cosine, ct, n1, n2):
    """Unpolarized power, one pass. No ghost, absorption or coating."""
    rs = (n1 * cosine - n2 * ct) / np.maximum(1.0e-15, n1 * cosine + n2 * ct)
    rp = (n2 * cosine - n1 * ct) / np.maximum(1.0e-15, n2 * cosine + n1 * ct)
    return 1 - 0.5 * (rs * rs + rp * rp)


def layers(direction, ng=NG, no=NO):
    """Slopes and single-pass transmission through parallel windows."""
    v = direction[..., :2]
    z1, z2 = np.sqrt(ng * ng - dot(v, v)), np.sqrt(no * no - dot(v, v))
    t = power(direction[..., 2], z1 / ng, 1, ng) * power(z1 / ng, z2 / no, ng, no)
    return v / z1[..., None], v / z2[..., None], t


def trace(x, eye, D, gap, lens, oil=FILL, n=None, ng=NG, no=NO, details=False):
    """Ray map at specified axial depth; use details for stops and light."""
    if n is None:
        n = lens.index
    c1, c2 = lens.curves
    v = (x - eye) / np.asarray(D)[..., None]
    a, dz1, first, v1, t1 = interface(x, v, c1, 1, n)
    q = first[..., :2] / np.maximum(1.0e-9, first[..., 2:])
    w = a + (lens.thick - dz1)[..., None] * q
    b, dz2, second, v2, t2 = interface(w, q, c2, n, 1)
    air = second[..., :2] / np.maximum(1.0e-9, second[..., 2:])
    g, o, t3 = layers(second, ng, no)
    # Extra parallel glass safety screen in air, same glass-index proxy.
    outer = b + (np.asarray(gap) - dz2)[..., None] * air + lens.guard * (g - air / ng)
    if lens.guard:
        ct = 1.0 / np.sqrt(1 + dot(g, g))
        t3 *= power(second[..., 2], ct, 1, ng) ** 2
    inner = outer + THICK * g
    obj = inner + np.asarray(oil)[..., None] * o
    if not details:
        return obj
    # Front and rear retainer apertures lie 1 mm beyond the vertices.
    face = x - lens.rim * v
    rear = b + (lens.rim - dz2)[..., None] * air
    margin = np.minimum.reduce(
        [
            lens.radius - norm(a),
            lens.radius - norm(b),
            lens.clear - norm(face),
            lens.clear - norm(rear),
        ]
    )
    # At the wall plane the inner window is 20 x 9. No extra opaque
    # frame cuts into the front glass. Mask the floor and side seams.
    window = np.minimum(10.0 - np.abs(inner[..., 0]), 4.5 - np.abs(inner[..., 1]))
    return dict(
        obj=obj,
        first=a,
        second=b,
        front=face,
        rear=rear,
        z1=dz1,
        z2=dz2 + lens.thick,
        outer=outer,
        inner=inner,
        slope=v,
        trans=t1 * t2 * t3,
        margin=margin,
        window=window,
        ok=v1 & v2,
        channel=air,
    )


def launch(obj, eye, D, gap, lens, oil=FILL, n=None, ng=NG, no=NO):
    if (
        np.any(np.asarray(D) <= 0)
        or np.any(np.asarray(gap) < lens.rim + lens.guard / ng)
        or np.any(np.asarray(oil) < 0)
    ):
        raise ValueError("positive distances")
    m = lens.matrix(n)
    L = np.asarray(gap) + THICK / ng + np.asarray(oil) / no
    a = m[0, 0] + m[1, 0] * L
    b = m[0, 1] + m[1, 1] * L
    k = b / np.asarray(D)
    if np.any(a + k <= 0.025):
        raise ValueError("conjugate")
    return (obj + np.asarray(k)[..., None] * eye) / (a + k)[..., None]


def solve(obj, eye, D, gap, lens=Lens(), oil=FILL, n=None, ng=NG, no=NO, guess=None):
    """Find the branch continuously connected to the paraxial ray.

    A positive Jacobian and small final miss are checked separately from
    hardware clipping. A second branch is checked by a separate grid scan.
    """
    obj, eye = np.asarray(obj, float), np.asarray(eye, float)
    x = (
        launch(obj, eye, D, gap, lens, oil, n, ng, no)
        if guess is None
        else np.array(guess, float)
    )

    def fn(x):
        return trace(x, eye, D, gap, lens, oil, n, ng, no)

    for i in range(9):
        p = fn(x)
        err = obj - p
        a = (fn(x + [1.0e-4, 0]) - p) * 1.0e4
        b = (fn(x + [0, 1.0e-4]) - p) * 1.0e4
        det = a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]
        dx = err[..., 0] * b[..., 1] - err[..., 1] * b[..., 0]
        dy = a[..., 0] * err[..., 1] - a[..., 1] * err[..., 0]
        adj = (
            np.stack([dx, dy], axis=-1)
            / np.where(np.abs(det) > 1e-8, det, 1.0)[..., None]
        )
        if np.max(norm(err)) < 5e-10:
            break
        x = x + adj * np.minimum(1, 5 / np.maximum(norm(adj), 1.0e-12))[..., None]
    out = trace(x, eye, D, gap, lens, oil, n, ng, no, True)
    miss = norm(obj - out["obj"])
    ok = out["ok"] & (miss < 1.0e-6) & (det > 0)
    return dict(
        **out,
        x=x,
        J=det,
        miss=miss,
        resolved=ok,
        passed=ok & (out["margin"] >= 0) & (out["window"] >= -1e-8),
    )


def angle(a, b):
    a, b = unit(flat(a)), unit(flat(b))
    return np.arctan2(norm(np.cross(a, b)), dot(a, b))


def bare(obj, eye, D, gap, lens=Lens(), oil=FILL, ng=NG, no=NO):
    """Remove the magnifier without moving either the head or the object."""
    delta = np.asarray(obj) - np.asarray(eye)
    distance = norm(delta)
    path = np.asarray(D) + lens.thick + np.asarray(gap) - lens.guard / ng
    s = distance / (path + (THICK + lens.guard) / ng + np.asarray(oil) / no)
    for _ in range(4):
        offset = path * s
        derivative = path
        for n, length in [(ng, THICK + lens.guard), (no, np.asarray(oil))]:
            root = np.sqrt(n * n + (n * n - 1.0) * s * s)
            offset = offset + length * s / root
            derivative = derivative + length * n * n / root**3
        s = s + (distance - offset) / derivative
    return unit(delta) * s[..., None]
