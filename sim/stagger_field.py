"""Independent centre wires in the two dry bores. All four sleeves at reference.
The symmetry of the droplet is geometric, not electrostatic. Solve the full cell.
Units are mm, pF, pC, V, pJ. A = y positive, B = y negative.
"""

from dataclasses import replace
from types import SimpleNamespace
import numpy as np
from .core_mesh import (
    Sample,
    Model,
    AIR,
    GROUND,
    LEFT,
    RIGHT,
    RAIL,
    WIRE,
    SYM,
    WET,
    DROPLET,
)
from .core_field import Solver, Trail, stiffness
from .core_runs import coax

KEYS = ("a", "b")


def pair(c=5.0, d=10.0, x=30.0, **params):
    a = Sample(centre=-float(c), opening=float(d), x=float(x), **params)
    return a, replace(a, centre=float(c))


def join(a, b):
    for key in ("x", "box", "moving", "kind", "ratio", "h", "wall"):
        if getattr(a, key) != getattr(b, key):
            raise ValueError("incompatible cells")
    if a.sensor != "window" or b.sensor != "window" or a.x is None:
        raise ValueError("dry wire pair with droplet required")
    import tetgen

    all_pts = []
    tags = []
    regions = []
    for param, sgn in ((a, 1), (b, -1)):
        model = Model(param)
        v, f, labels = model.obtain()
        # Constrain the interface *once*, with no electrode there. Metal
        # for the droplet is a single equipotential across both cut faces.
        keep = (labels != SYM) | (sgn > 0)
        mirror = np.array([1.0, sgn, 1.0])
        all_pts.append(v[f[keep]] * mirror)
        marks = labels[keep].copy()
        marks[marks == RIGHT] = LEFT
        if sgn < 0:
            marks[marks == WIRE] = RIGHT
        tags.append(marks)
        regions.extend(
            (k + (10 if sgn < 0 else 0), mirror * p) for k, p in model.volumes
        )
    v, idx = np.unique(np.vstack(all_pts).reshape(-1, 3), axis=0, return_inverse=True)
    t = tetgen.TetGen(
        v, idx.reshape(-1, 3).astype(np.int32), np.concatenate(tags).astype(np.int32)
    )
    for k, p in regions:
        t.add_region(k, tuple(p))
    t.add_hole((a.x, 0.0, 2.0))
    x, elem, z, _ = t.tetrahedralize(
        regionattrib=True,
        quality=True,
        steinerleft=1350000,
        minratio=a.ratio,
        mindihedral=3,
        quiet=True,
    )
    if len(x) >= len(v) + 1340000:
        raise ArithmeticError("incomplete refinement")
    z = z.reshape(-1).astype(int)
    z[z > 10] -= 10
    if np.min(z) < 1 or np.max(z) > 3:
        gap = (z < 1) | (z > 3)
        centres = x[elem[gap]].mean(1)
        if np.max(np.hypot(abs(centres[:, 1]) - 1.5, centres[:, 2])) >= 0.50:
            raise ArithmeticError(("region", np.unique(z)))
        z[gap] = AIR
    return x, elem, z, t.trifaces, t.triface_markers


class Pair(Solver):
    def __init__(self, a, b):
        import pyamg

        self.v, m, j, self.faces, self.tags = join(a, b)
        self.p = a
        self.rtol = 1.0e-10
        k, self.vol = stiffness(self.v, m, j, a.wall)
        # stiffness() includes a mirror: remove just that factor in 3D.
        self.k = 0.5 * k
        if not np.all(np.isfinite(self.k.data)) or max(self.k.diagonal()) > 1.0e5:
            raise ArithmeticError("stiffness outlier")
        self.size = len(m)
        self.nodes = {}
        for name, tag in [
            ("drop", DROPLET),
            ("a", WIRE),
            ("b", RIGHT),
            ("guard", LEFT),
            ("cage", GROUND),
        ]:
            self.nodes[name] = np.unique(
                self.faces[(self.tags == tag) | ((tag == DROPLET) & (self.tags == WET))]
            )
        metal = np.concatenate(list(self.nodes.values()))
        if not all(map(len, self.nodes.values())) or len(np.unique(metal)) != len(
            metal
        ):
            raise ValueError("electrode")
        self.free = np.setdiff1d(np.arange(len(self.v)), metal)
        self.a = self.k[self.free, :][:, self.free]
        self.pre = pyamg.ruge_stuben_solver(self.a).aspreconditioner()
        self.errors = []
        self.u = {}

    def paths(self, pitch=0.125, n=24):
        # Trail models a symmetric pair. Each separate integral below gets half the area.
        for sign in (1, -1):
            keep = self.v[self.faces, 1].mean(axis=1) * sign > 0
            dummy = SimpleNamespace(
                v=self.v * [1.0, sign, 1.0],
                p=self.p,
                faces=self.faces[keep],
                tags=self.tags[keep],
            )
            yield Trail(dummy, lead=max(-self.p.x, 30.0), pitch=pitch, n=n)


def volumes(a, b, v):
    distance = 99 - 2 * a.box
    cavity = distance * (18 - 2 * a.box) * (17 - 2 * a.box)
    rods = 2 * np.pi * distance
    bore = 99 * np.pi * 0.5
    glass = 99 * 18 * 17 - cavity + rods - bore
    gas = cavity - rods - 220 / 6.44
    area = sum(
        (99 - p.opening) * p.shield**2
        + p.opening * p.wire**2
        - (p.inner**2 - p.wire**2) * 2 * p.depth
        for p in (a, b)
    )
    air = bore - np.pi * area
    error = v[1:] / [air, glass, gas] - 1
    if np.any(abs(error) > [0.05, 0.002, 0.002]):
        raise ArithmeticError(error)
    return error.tolist()


def bands(tr, vec):
    if tr.pixels == 0:
        return []
    bins = round(1 / tr.pixels)
    y = tr.values(vec) @ (0.5 * tr.da)
    return y.reshape(-1, bins).sum(axis=1).tolist()


def endpoints(s):
    """Extrema over the entire two outer rail skins in each interval.
    Clip triangles exactly in the affine discretisation, include their edges.
    """
    f = s.faces[(s.tags == RAIL) | (s.tags == WET)]
    x = s.v[:, 0]
    nodes = np.unique(f)
    w = np.column_stack([s.unit(k) for k in KEYS])
    i, j = f.ravel(), np.roll(f, -1, axis=1).ravel()

    def side(cut):
        m = (x[i] - cut) * (x[j] - cut) < 0
        a, b = i[m], j[m]
        return w[a] + (w[b] - w[a]) * ((cut - x[a]) / (x[b] - x[a]))[:, None]

    per = []
    for width in (2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24, 28, 32):
        h = 0.5 * width
        values = np.vstack([w[nodes[abs(x[nodes]) <= h]], side(-h), side(h)])
        per.append((width, (values[:, 0] + values[:, 1]).min()))
    low = w[nodes].min(axis=0)
    high = w[nodes].max(axis=0)
    if min(low) < -0.002 or max(high) > 1.002:
        raise ArithmeticError((low, high))
    return dict(min=low.tolist(), max=high.tolist(), marks=per)


def inspect(a, b, full=False, pitch=0.125, n=24):
    s = Pair(a, b)
    d = s.unit("drop")
    cap = d @ (s.k @ d)
    u = np.column_stack([s.unit(k) for k in KEYS])
    body = -(u.T @ (s.k @ d)) / cap
    matrix = u.T @ (s.k @ u) - cap * np.outer(body, body)
    # coax() in the earlier symmetric design includes *two* of each sleeve.
    matrix += np.diag([0.5 * sum(coax(p)) for p in (a, b)])
    err = max(
        abs(matrix[0, 1] - matrix[1, 0]), max(abs((u.T @ (s.k @ d)) - (d @ (s.k @ u))))
    )
    if (
        not 0.2 < cap < 2
        or err > 1.0e-7
        or min(np.linalg.eigvalsh(matrix)) < 1
        or matrix[0, 1] > 0
        or max(body) > 1
        or min(body) < -1e-7
    ):
        raise ArithmeticError((cap, body, matrix, err))
    out = dict(
        nodes=len(s.v),
        elements=s.size,
        vol=volumes(a, b, s.vol),
        cap=cap,
        body=body.tolist(),
        K=matrix.tolist(),
        symmetry=err,
    )
    if a.x >= 28:
        out["skin"] = endpoints(s)
    if a.x > -30.0:
        trails = list(s.paths(pitch, n))
        tr = trails[0]
        out.update(
            width=tr.width,
            edge=[tr.edge.min(), tr.edge.max()],
            bands=[[bands(path, field) for field in (*u.T, d)] for path in trails],
        )
        if full:
            cases = []
            # Direct tests include unequal W+ and W- rail charges.
            t = tr.t
            strip = np.where(
                (t >= -9) & (t < 1), 1.0, np.where((t >= 1) & (t < 11), -1.0, 0.0)
            )
            one = np.ones_like(t)
            for name, profiles, offset in [
                ("pair", (strip, strip), 0.0),
                ("uniform", (one, one), 0.0),
                ("opposite", (one, -one), 40.0),
            ]:
                r = 0.5 * sum(
                    path.rhs(sig[:, None]) for path, sig in zip(trails, profiles)
                )
                q = offset - r.sum()
                sol, reactions, energy = s.replay(r, q)
                V = sol[s.nodes["drop"][0]]
                direct = -np.array([reactions[k] for k in KEYS])
                wall = u.T @ r
                induced = d @ r
                grounded = sol - V * d
                positive_energy = 0.5 * grounded @ (s.k @ grounded)
                balance = max(
                    abs(sum(reactions.values()) + r.sum()),
                    abs(reactions["drop"] - q),
                    abs(cap * V - q - induced),
                    max(abs(direct - (wall + body * cap * V))),
                )
                work = abs(energy - positive_energy - 0.5 * cap * V**2)
                if balance > 2.0e-5 or work > 1.0e-4 or positive_energy < 0:
                    raise ArithmeticError((balance, work, positive_energy))
                cases.append(
                    dict(
                        profile=name,
                        body=q,
                        wall=wall.tolist(),
                        signal=direct.tolist(),
                        volt=V,
                        induced=induced,
                        energy=energy,
                        grounded=positive_energy,
                        balance=balance,
                        work=work,
                    )
                )
            out["direct"] = cases
    out["residual"] = max(s.errors)
    return out
