"""Independent half-domain tetrahedral model of a two-lead electrostatic shutter.

Units mm/pF/V. The mirror plane y=0 passes through the three pickup vias
and both tracks. Holes are open. The plated barrels and the pickup copper
are Dirichlet boundaries. The rear solder mask outside the substrate
is represented only in the clearances, with an insulating termination.
"""

from __future__ import annotations

from math import pi
from dataclasses import dataclass
import numpy as np
import gmsh
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import cg
import pyamg
from .gallium import EPS0

R = 14.0
POLY = 4.3
T = 0.035
REAR = 0.8
EDGE = (3.08, 8.60, 9.50)
PINS = ((-2.28, 0.0), (5.75, 0.0), (-9.15, 0.0))
BARRELS = (*PINS, (0.0, 11.8), (8.3, 8.3), (-8.3, 8.3))
X, Y, Z = 0, 1, 2


@dataclass(frozen=True)
class Setup:
    size: float = 0.65
    close: bool = False
    drill: bool = True
    rear: bool = True
    gap: float = 1.0
    cap: bool = False
    detail: float = 0.14
    shift: float = 0.0
    floor: float = 1.0
    axes: tuple = EDGE
    blade: float = 0.0
    log: int = 2

    def __post_init__(self):
        if self.cap and self.shift:
            raise ValueError("offset applies only to the free sphere")
        if (
            self.gap <= 0.20
            or self.floor <= 0
            or self.size <= 0
            or self.detail <= 0
            or abs(self.shift) >= 8.0
        ):
            raise ValueError("geometry")
        if not 0.05 < 0.5 * self.gap - 0.05 + self.blade < self.gap - 0.15:
            raise ValueError("blade depth")
        if tuple(self.axes) != EDGE:
            raise ValueError("via locations only qualified for the nominal artwork")


def build(c):
    model = gmsh.model
    o = model.occ

    def cyl(r, a, b, x=0.0, y=0.0):
        return (
            3,
            o.addCylinder(x, y, a, 0.0, 0.0, b - a, r, angle=pi if y == 0 else 2 * pi),
        )

    def cut(solids, tools):
        return o.cut(solids, tools)[0]

    def line(sign, m):
        x = abs(PINS[0 if sign < 0 else 1][0])
        box = (
            3,
            o.addBox(-12.0 if sign < 0 else x, 0.0, -REAR - T, 12.0 - x, 0.15 + m, T),
        )
        pads = [
            cyl(0.35 + m, -REAR - T, -REAR, sign * x),
            cyl(0.90 + m, -REAR - T, -REAR, sign * 12.0),
        ]
        if sign < 0:
            pads.append(cyl(0.35 + m, -REAR - T, -REAR, -9.15))
        return o.fuse([box], pads)[0]

    def hemisphere(x=0.0):
        z = c.gap + c.floor + 6.5
        return (3, o.addSphere(x, 0, z, 2.0, angle3=pi))

    def conductor():
        if not c.cap:
            return hemisphere(c.shift)
        from .oil_shell import trace

        v = trace(0.0)
        # Sample by arc length to prevent a near-coincident vertex at
        # the two symmetry poles. The top pole is close to the lid.
        arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(v, axis=0), axis=1))]
        r, h = np.stack([np.interp(np.linspace(0, arc[-1], 101), arc, q) for q in v.T])
        knots = [o.addPoint(x, 0, c.gap + c.floor + 9.0 - d) for x, d in zip(r, h)]
        arc = o.addSpline(knots)
        axis = o.addLine(knots[-1], knots[0])
        area = o.addPlaneSurface([o.addCurveLoop([arc, axis])])
        rot = o.revolve([(2, area)], 0, 0, 0, 0, 0, 1, pi)
        return next(t for t in rot if t[0] == 3)

    depth = c.gap * 0.5 - 0.05 + c.blade if c.close else c.gap
    spaces = [cyl(R, 0, depth)]
    glass = []
    oil = []
    void = []
    for b in c.axes:
        spaces.extend(cut([cyl(b + 0.2, -T, 0)], [cyl(b, -T, 0)]))
    epoxy = [cyl(R, -REAR, -T)]
    if c.drill:
        epoxy = cut(epoxy, [cyl(0.17, -REAR, -T, *p) for p in BARRELS])
        spaces.extend([cyl(0.15, -REAR - T, 0, *p) for p in BARRELS])
    if c.rear:
        for s in (-1, 1):
            void.extend(cut(line(s, 0.25), line(s, 0.0)))
    if not c.close:
        z = c.gap + c.floor
        shell = cyl(12.0, c.gap, z + 11.0)
        glass = cut([shell], [cyl(10.0, z, z + 9.0)])
        oil = cut([cyl(10.0, z, z + 9.0)], [conductor()])
    pieces = spaces + glass + oil + epoxy + void
    eps = (
        [1.0] * len(spaces)
        + [4.6] * len(glass)
        + [2.76] * len(oil)
        + [POLY] * len(epoxy)
        + [3.5] * len(void)
    )
    # Merge all shared faces so the mesh is conforming.
    if len(pieces) > 1:
        _, maps = o.fragment(pieces[:1], pieces[1:])
    else:
        maps = [pieces]
    o.synchronize()
    labels = {num: e for e, dem in zip(eps, maps) for dim, num in dem if dim == 3}
    if len(labels) != len(pieces):
        raise ArithmeticError(("volumes", len(labels), len(pieces)))
    bc = {}
    for dim, num in model.getEntities(2):
        above, _ = model.getAdjacencies(dim, num)
        if len(above) != 1:
            continue
        bounds = np.array(o.getBoundingBox(dim, num)).reshape(2, 3)
        low, high = bounds
        if high[Y] < 1e-5:
            continue
        if high[Z] < -REAR - T + 1.0e-5:
            continue
        # At the back of the board the two track shapes are identified
        # by their horizontal span and position, not by element numbers.
        x, y, z = o.getCenterOfMass(dim, num)
        die = labels[above[0]]
        key = "guard"
        if die == 2.76:
            key = "drop"
        elif low[Z] >= depth - 1.0e-5 and c.close:
            key = "blade"
        elif c.close and high[Y] > R - 1e-5 and z > 0:
            continue
        elif z >= 0.00001:
            key = "guard"
        elif low[Z] >= -T - 0.00001 and high[Z] <= 0.00001:
            r = max(-low[X], high[X])
            i = np.argmin(abs(np.r_[c.axes, np.array(c.axes) + 0.2, R] - r))
            if i in (0, 2, 4):
                key = "R"
            if i in (1, 3):
                key = "Q"
        elif high[Z] - low[Z] > 0.4:
            if abs(y) < 0.2 and abs(x) < 10.0:
                key = "R" if x < 0 else "Q"
        elif z <= -REAR + 0.0001 and high[Y] < 1.5 and c.rear:
            if die == 3.5:
                # The outer moat side contacts the grounded plane.
                # Distinguish it from the straight trace and land edges.
                if min(abs(high[Y] - v) for v in (0.15, 0.35, 0.90)) < 1.0e-4:
                    key = "R" if x < 0 else "Q"
            elif abs(x) > 0.10:
                key = "R" if x < 0 else "Q"
        bc[num] = key
    return labels, bc


def discretize(c):
    gmsh.initialize()
    try:
        gmsh.model.add("shutter")
        for k, value in {
            "General.Terminal": 1,
            "General.Verbosity": c.log,
            "General.NumThreads": 1,
            "Mesh.MeshSizeMin": 0.028,
            "Mesh.MeshSizeMax": c.size,
            "Mesh.MeshSizeFromCurvature": 0,
            "Mesh.MeshSizeExtendFromBoundary": 0,
            "Mesh.Algorithm": 6,
            "Mesh.Algorithm3D": 1,
            "Mesh.Optimize": 1,
            "Mesh.SaveAll": 1,
        }.items():
            gmsh.option.setNumber(k, value)
        regions, bc = build(c)
        mesh = gmsh.model.mesh

        def h(dim, tag, x, y, z, lc):
            d = np.hypot(x, y)
            rim = min(abs(d - (b + 0.1)) for b in c.axes)
            via = min(np.hypot(x - u, y - v) for u, v in BARRELS)
            reach = min(rim, via)
            near = np.hypot(max(0.0, z), reach)
            base = c.detail
            if z < -0.25:
                near = min(near, abs(y) if 1.7 < abs(x) < 13 else 12.0)
            face = c.size * 0.45 + abs(z) * 0.28
            if z > 0 and not c.close:
                height = c.gap + c.floor
                film = (
                    0.62 * c.detail
                    + 0.4 * max(0.0, d - 2.25)
                    + 0.45 * abs(z - height - 9.0)
                )
                stripe = 0.6 * c.detail + 0.28 * np.hypot(abs(d - 0.93), z - height)
                face = min(face, film, stripe)
                if z > height + 3 and d < 2.75:
                    face = min(face, 1.55 * c.detail)
            return min(
                c.size,
                base + 0.38 * near,
                face,
                min(0.056, 0.56 * c.detail)
                + 0.35 * max(0.0, via - 0.17)
                + 0.40 * max(z, 0.0),
            )

        mesh.setSizeCallback(h)
        mesh.generate(3)
        nodes, points, _ = mesh.getNodes()
        index = np.zeros(int(nodes.max()) + 1, int)
        index[nodes] = np.arange(len(nodes))
        tri = []
        data = []
        for i, eps in regions.items():
            types, _, elements = mesh.getElements(3, i)
            if list(types) != [4]:
                raise ArithmeticError("expected linear tetrahedra")
            tet = index[elements[0]].reshape(-1, 4)
            tri.append(tet)
            data.append(np.full(len(tet), eps))
        ids = {}
        for tag, key in bc.items():
            ix = mesh.getNodes(2, tag, includeBoundary=True)[0]
            ids.setdefault(key, []).append(index[ix])
        port = {k: np.unique(np.concatenate(x)) for k, x in ids.items()}
        from itertools import combinations

        for k, j in combinations(port, 2):
            cross = np.intersect1d(port[k], port[j])
            if len(cross):
                raise ArithmeticError(
                    (
                        "port conflict",
                        k,
                        j,
                        len(cross),
                        points.reshape(-1, 3)[cross[:4]],
                    )
                )
        return points.reshape(-1, 3), np.vstack(tri), np.concatenate(data), port
    finally:
        gmsh.finalize()


def stiffness(p, t, e):
    """Compute ∫ ε∇u·∇v for linear tetrahedra in bounded-size blocks."""
    mat = None
    for k in range(0, len(t), 70000):
        j = slice(k, min(len(t), k + 70000))
        v = p[t[j]]
        d = v[:, 1:] - v[:, :1]
        det = np.linalg.det(d)
        if det.min() <= 0:
            raise ArithmeticError("invalid cell")
        basis = np.linalg.inv(d)
        grads = np.concatenate([-basis.sum(axis=2, keepdims=True), basis], axis=2)
        table = (grads.transpose(0, 2, 1) @ grads) * (EPS0 * e[j] * det / 6)[
            :, None, None
        ]
        ij = np.broadcast_to(t[j, :, None], table.shape)
        a = coo_matrix(
            (table.ravel(), (ij.ravel(), ij.transpose(0, 2, 1).ravel())),
            shape=(len(p), len(p)),
        ).tocsr()
        mat = a if mat is None else mat + a
    return mat


def weights(mat, port):
    # Collapse the floating metal into one unknown. Hold all other
    # conductors at their specified weighting potentials.
    n = mat.shape[0]
    ids = np.arange(n)
    if "drop" in port:
        ids[port["drop"]] = port["drop"][0]
    _, ids = np.unique(ids, return_inverse=True)
    C = coo_matrix((np.ones(n), (np.arange(n), ids))).tocsr()
    k = (C.T @ mat @ C).tocsr()
    free = np.ones(k.shape[0], bool)
    u = np.zeros((k.shape[0], 2))
    for lead, ix in port.items():
        if lead != "drop":
            free[ids[ix]] = False
    for i, lead in enumerate(("R", "Q")):
        u[ids[port[lead]], i] = 1.0
    A = k[free, :][:, free].tocsr()
    rhs = -(k @ u)[free]
    np.random.seed(153)
    M = pyamg.smoothed_aggregation_solver(A, max_coarse=48).aspreconditioner()
    err = 0.0
    for j in range(2):
        answer, info = cg(A, rhs[:, j], M=M, rtol=3.0e-11, maxiter=900)
        if info:
            raise ArithmeticError(("cg", info))
        u[free, j] = answer
        err = max(err, np.max(np.abs(A @ answer - rhs[:, j])))
    v = u[ids]
    charge = mat @ v
    terminal = {key: 2 * charge[ix].sum(axis=0) for key, ix in port.items()}
    return v, terminal, err, charge


def ring_field(p, t, values, plane, lo=0.88617418, hi=0.96281465):
    import matplotlib.tri as mt

    at = abs(p[:, 2] - plane) < 1.0e-7
    select = at[t]
    ids = select.sum(axis=1) == 3
    # Only the triangles within the liquid bore are relevant.
    a = t[ids][select[ids]].reshape(-1, 3)
    a = np.unique(np.sort(a, axis=1), axis=0)
    nodes, tri = np.unique(a, return_inverse=True)
    tri = tri.reshape(-1, 3)
    g = mt.Triangulation(*p[nodes, :2].T, tri)
    x, w = np.polynomial.legendre.leggauss(10)
    z = 0.5 * (lo + hi) + 0.5 * (hi - lo) * x
    w = w * z / (lo + hi)
    a = (np.arange(720) + 0.5) * pi / 720
    ray = []
    for v in values[nodes].T:
        fn = mt.LinearTriInterpolator(g, v)
        val = fn(z[:, None] * np.cos(a), z[:, None] * np.sin(a))
        if np.any(np.ma.getmaskarray(val)):
            raise ArithmeticError("uncovered ring")
        ray.append(w @ val.data)
    return np.array(ray)


def solve(c):
    p, t, e, port = discretize(c)
    K = stiffness(p, t, e)
    v, term, err, flux = weights(K, port)
    stats = dict(
        points=len(p),
        tetra=len(t),
        residual=err,
        balance=np.max(abs(np.sum(list(term.values()), axis=0))),
        cr=term["R"][0],
        cq=term["Q"][1],
        cross=term["Q"][0],
    )
    if c.close:
        ids = port["blade"]
        # Each basis-weighted nodal reaction is the voltage sensitivity
        # of an open-minus-closed charge reading, by reciprocity.
        r = np.linalg.norm(p[ids, :2], axis=1)
        f = -2 * flux[ids]
        edges = np.arange(141) / 10.0
        strips = np.stack(
            [np.histogram(np.minimum(r, R), edges, weights=q)[0] for q in f.T]
        )
        if not np.allclose(strips.sum(axis=1), -term["blade"]):
            raise ArithmeticError("lost blade flux")
        return dict(**stats, cap=-term["blade"], patch=f, strips=strips)
    ring = -ring_field(p, t, v, c.gap + c.floor)
    return dict(**stats, metal=-v[port["drop"][0]], ring=ring.mean(axis=1), trace=ring)


def survey():
    from dataclasses import replace
    from .feedback_report import csvfile
    from .pulse_report import write
    from .oil_shutter import Glass, electrode, view, window, combined

    g = Glass(electrode(pitch=0.132))
    kref = np.linalg.inv(
        combined(3) @ view(g.section(seconds=0.0), window(g))[0] @ g.basis()[:, :2]
    )[1]
    cases = {
        "coarse": Setup(size=0.46, detail=0.100, cap=True),
        "middle": Setup(size=0.32, detail=0.067, cap=True),
        "fine": Setup(size=0.25, detail=0.052, cap=True),
        "solid": Setup(size=0.32, detail=0.067, cap=True, drill=False, rear=False),
        "traces": Setup(size=0.32, detail=0.067, cap=True, drill=False),
    }
    for offset in (0.0, 0.1, 0.5, 1.0, -1.0):
        cases["sphere" + str(offset)] = Setup(size=0.32, detail=0.067, shift=offset)
    rows = []
    normals = []
    strips = []
    curves = []
    cache = {}
    for label, c in cases.items():
        print(label, flush=True)
        cfg = replace(c, close=True, cap=False, shift=0.0)
        if cfg not in cache:
            cache[cfg] = solve(cfg)
        closed = cache[cfg]
        opened = solve(c)
        m, r = opened["metal"], opened["ring"]
        cap = closed["cap"]
        k = np.linalg.inv(np.stack([m, r], axis=1))[1]
        if label == "middle":
            k0 = k
        if label == "sphere0.0":
            ks = k
        local = k @ opened["trace"]
        if label in ("middle", "fine"):
            normals.append(
                dict(
                    case=label,
                    sector=local.reshape(36, 20).mean(axis=1),
                    strip=k @ closed["strips"],
                )
            )
        for j, (a, b) in enumerate(opened["trace"].T):
            curves.append(
                dict(case=label, phi_deg=0.25 * (j + 0.5), R=a, Q=b, estimate=local[j])
            )
        for j, (a, b) in enumerate(closed["strips"].T):
            strips.append(
                dict(
                    case=label,
                    r_mm=0.1 * (j + 0.5),
                    R_pF=a,
                    Q_pF=b,
                    weighted_pF=k @ [a, b],
                )
            )
        row = dict(
            case=label,
            h=c.size,
            local=c.detail,
            drill=int(c.drill),
            rear=int(c.rear),
            capShape=int(c.cap),
            shift=c.shift,
            openPoints=opened["points"],
            openTets=opened["tetra"],
            closedPoints=closed["points"],
            closedTets=closed["tetra"],
            balance=max(d["balance"] for d in (opened, closed)),
            residual=max(d["residual"] for d in (opened, closed)),
            mR=m[0],
            mQ=m[1],
            rR=r[0],
            rQ=r[1],
            capR=cap[0],
            capQ=cap[1],
            a=k[0],
            b=k[1],
            low=local.min(),
            high=local.max(),
            offset=k @ cap,
            pattern=np.sum(abs(closed["patch"] @ k)),
            axis40=40 * kref @ m,
            axis1=kref @ r,
            center40=40 * ks @ m if not c.cap else 40 * k @ m,
            cap40=40 * k0 @ m if label != "coarse" else 40 * k @ m,
            openR=opened["cr"],
            openQ=opened["cq"],
            openCross=opened["cross"],
            closedR=closed["cr"],
            closedQ=closed["cq"],
            closedCross=closed["cross"],
        )
        print(
            "result",
            row["openTets"],
            row["offset"],
            row["pattern"],
            row["axis40"],
            row["center40"],
            flush=True,
        )
        rows.append(row)
    csvfile("vane-3d", rows)
    csvfile("vane-angles", curves)
    csvfile("vane-strips", strips)
    write("vane-3d", dict(cases=rows, fields=normals, reference=kref))


if __name__ == "__main__":
    survey()
