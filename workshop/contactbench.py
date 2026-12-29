"""Read the charge left on a coupon, without putting a wire into the liquid.

mm, pF, pC, V. The upper charge is deposited on previously wetted *bare*
glass. Outside electrodes are removable diagnostics. An isolated conductor
can carry an unknown charge independently of the upper patch. Use the
endpoint difference of a cycle between identical separated geometries.
"""

from dataclasses import dataclass
from functools import lru_cache
from math import pi
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import splu
from .charge import EPS
from .sessile import profile

# radii of concentric zones on the upper coupon, mm
EDGES = (0.0, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0)
FACES = ("two", "ring", "freeRing", "bare")


@dataclass(frozen=True)
class Test:
    gap: float = 2.0  # apex to previously contacted upper plate
    mass: float = 1.0
    angle: float = 142.0
    radius: float = 12.5
    hole: float = 4.5
    glass: float = 3.3
    er: float = 4.6
    distance: float = 60.0
    scale: float = 1.0


@lru_cache(maxsize=24)
def bead(mass, angle):
    return profile(mass, angle, samples=241)


def mesh(c):
    """Meridian, shared edges, linear triangles. Also tag both back faces."""
    import gmsh as g

    if not (0 < c.gap and c.er >= 1 and 0 < c.glass and EDGES[-1] < c.hole < c.radius < c.distance):
        raise ValueError("invalid geometry")
    drop = bead(c.mass, c.angle)
    h = drop.height
    top, bottom = h + c.gap, -c.glass
    r, limit = c.radius, c.distance
    g.initialize([], readConfigFiles=False)
    try:
        g.option.setNumber("General.Terminal", 0)
        g.option.setNumber("General.NumThreads", 1)
        g.model.add("Contact")
        geo = g.model.geo
        L = geo.addLine

        def pt(x, y):
            return geo.addPoint(float(x), float(y), 0)

        def loop(*edges):
            return geo.addPlaneSurface([geo.addCurveLoop(edges)])

        def link(a):
            return [L(i, j) for i, j in zip(a, a[1:])]

        # The metal body is a hole. The bottom glass shares its wetted disk.
        face = [pt(x, y) for x, y in drop.points]
        liquid = link(face)
        base, low, corner, end = pt(0, 0), pt(0, bottom), pt(r, bottom), pt(r, 0)
        foot = L(base, face[-1])
        lip, wall = L(face[-1], end), L(end, corner)
        lower_ring, lower_disk = link([corner, pt(c.hole, bottom), low])
        lower = loop(foot, lip, wall, lower_ring, lower_disk, L(low, base))
        exposed = [pt(x, top) for x in (*EDGES, r)]
        bands = link(exposed)
        rim = [pt(x, top + c.glass) for x in (r, c.hole, 0)]
        side = L(exposed[-1], rim[0])
        outer, middle = link(rim)
        upper = loop(*bands, side, outer, middle, L(rim[-1], exposed[0]))
        axis = L(exposed[0], face[0])
        seam = L(end, exposed[-1])
        core = loop(*liquid, lip, seam, *[-i for i in bands[::-1]], axis)
        distant = [pt(x, y) for x, y in ((0, -limit), (limit, -limit), (limit, limit), (0, limit))]
        far = link(distant)
        # A single path through the exterior of the two coupons.
        outside = loop(
            L(low, distant[0]),
            *far,
            L(distant[-1], rim[-1]),
            -middle,
            -outer,
            -side,
            -seam,
            wall,
            lower_ring,
            lower_disk,
        )
        geo.synchronize()
        for field in ("MeshSizeFromPoints", "MeshSizeFromCurvature", "MeshSizeExtendFromBoundary"):
            g.option.setNumber("Mesh." + field, 0)
        f = g.model.mesh.field
        fid = f.add("MathEval")
        gap_step = min(c.gap / 14, 0.06)
        centre = f"Sqrt(x^2 + (y-{0.5 * (h + top)})^2)"
        mid = f"Max(Max(0,x-4.2),Max(0,Fabs(y-{top / 2})-{top / 2 + c.glass}))"
        edge = f"Min(Fabs(x-{c.hole}), Fabs(x-{r}))"
        fringe = f"Sqrt(({edge})^2+Min((y+{c.glass})^2,(y-{top + c.glass})^2))"
        f.setString(
            fid, "F", f"{c.scale} * Min(Min(0.095+0.16*{mid},0.028+0.16*{fringe}),{gap_step}+0.04*{centre})"
        )
        f.setAsBackgroundMesh(fid)
        g.model.mesh.generate(2)
        ids, pos, _ = g.model.mesh.getNodes()
        take = np.full(int(max(ids)) + 1, -1, dtype=int)
        take[ids] = np.arange(len(ids))

        def get(tag, dim=1):
            types, _, xs = g.model.mesh.getElements(dim, tag)
            assert len(types) == 1 and types[0] == dim
            return take[xs[0]].reshape(-1, dim + 1)

        def nodes(tags):
            return np.unique(np.vstack([get(i) for i in tags]))

        insulator = np.vstack([get(lower, 2), get(upper, 2)])
        gas = get(core, 2)
        return dict(
            pos=pos.reshape(-1, 3)[:, :2],
            tri=np.vstack([insulator, gas, get(outside, 2)]),
            nglass=len(insulator),
            core=gas,
            metal=nodes([foot, *liquid]),
            top=nodes([outer, middle]),
            ring=nodes([outer]),
            bottom=nodes([lower_ring, lower_disk]),
            lower_ring=nodes([lower_ring]),
            far=nodes(far),
            bands=[get(b) for b in bands[:-1]],
            axis=nodes([axis]),
        )
    finally:
        g.finalize()


def elements(c, d):
    tri, pts = d["tri"], d["pos"]
    xy = pts[tri]
    edges = np.roll(xy, -1, axis=1) - np.roll(xy, 1, axis=1)
    twice = abs(edges[:, 1, 0] * edges[:, 2, 1] - edges[:, 1, 1] * edges[:, 2, 0])
    assert twice.min() > 1e-14
    # Axisymmetric energy uses the exact triangle mean of radius.
    weight = EPS * 1e9 * pi * xy[:, :, 0].mean(axis=1) / twice
    weight[: d["nglass"]] *= c.er
    ke = (edges @ edges.transpose(0, 2, 1)) * weight[:, None, None]
    # Basis load: +1 pC on each annulus, independent of area.
    zones = np.zeros((len(pts), len(d["bands"])))
    for j, band in enumerate(d["bands"]):
        a, b = pts[band, 0].T
        for i, t in enumerate((2 * a + b, a + 2 * b)):
            np.add.at(zones[:, j], band[:, i], pi / 3 * abs(b - a) * t)
    area = zones.sum(axis=0)
    np.testing.assert_allclose(area, pi * np.diff(np.square(EDGES)), rtol=1e-8)
    return ke, zones / area, area


def solve(d, elem, kind="two"):
    """Solve the direct charging cases and two independent unit-voltage tests.

    Each column of 'read' maps 1 pC deposited on the indicated ring (or on
    the metal) to the compensating charge read at BOTH external terminals.
    """
    assert kind in FACES
    ke, zones, area = elem
    pts, tri = d["pos"], d["tri"]
    # Node order: far boundary, upper/lower (if present), liquid, free nodes.
    terminals = []
    if kind in ("ring", "freeRing"):
        terminals = [d["ring"], d["lower_ring"]]
    elif kind == "two":
        terminals = [d["top"], d["bottom"]]
    conductors = [d["far"], *terminals, d["metal"]]
    ids = np.full(len(pts), -1, dtype=int)
    for i, group in enumerate(conductors):
        ids[group] = i
    ids[ids == -1] = np.arange(len(conductors), len(conductors) + (ids == -1).sum())
    index = ids[tri]
    n = ids.max() + 1
    K = coo_matrix(
        (ke.ravel(), (np.repeat(index, 3, axis=1).ravel(), np.tile(index, (1, 3)).ravel())), shape=(n, n)
    ).tocsc()
    pads = kind in ("two", "ring")
    fixed = 3 if pads else 1
    nj = len(area)
    rhs = np.zeros((n, nj + 1))
    np.add.at(rhs[:, :nj], ids, zones)
    metal = len(conductors) - 1
    rhs[metal, nj] = 1
    fields = np.zeros((n, nj + fixed))
    if pads:
        fields[1:3, -2:] = np.eye(2)
    load = np.c_[rhs[fixed:], -K[fixed:, 1:fixed].toarray()]
    fields[fixed:] = splu(K[fixed:, fixed:]).solve(load)
    check = K @ fields
    np.testing.assert_allclose(check[fixed:], np.pad(rhs[fixed:], ((0, 0), (0, fixed - 1))), atol=5e-9)
    np.testing.assert_allclose(check[:fixed, : nj + 1].sum(axis=0), -1, atol=1e-8)
    read = -check[1:fixed, : nj + 1]
    if pads:
        np.testing.assert_allclose(read, fields[:, -2:].T @ rhs, atol=2e-8)
    # Field of +1 pC on each ring balanced by -1 pC on the metal.
    pair = fields[:, :nj] - fields[:, nj, None]
    rel = pair[ids] - pair[metal]
    H = zones.T @ rel
    np.testing.assert_allclose(H, H.T, atol=1e-7)
    axis = d["axis"]
    order = axis[np.argsort(pts[axis, 1])]
    path = pts[order, 1]
    assert (np.diff(path) > 0).all()
    return dict(
        area=area, read=read, pair=rel, H=H, base=path, axis=rel[order], cap=check[1:fixed, nj + 1 :], n=n
    )


def disk(sol, radius=2.5, inner=0.0):
    """Values at +1 µC/m² on glass, opposite free charge on the alloy."""
    section = slice(EDGES.index(inner), EDGES.index(radius))
    q = np.zeros_like(sol["area"])
    q[section] = sol["area"][section]
    assert q.sum() > 0
    axis = sol["axis"] @ q
    read = sol["read"]
    data = dict(area=q.sum(), volt=axis[-1], peak=np.max(sol["pair"] @ q), energy=q @ sol["H"] @ q / 2)
    if read.size:
        transfer = np.c_[read[:, :-1] @ q / q.sum(), read[:, -1]]
        gain = np.linalg.inv(transfer)
        data.update(
            top=transfer[0, 0],
            bottom=transfer[1, 0],
            mt=transfer[0, 1],
            mb=transfer[1, 1],
            pickup=transfer[0, 0] - transfer[0, 1],
            condition=np.linalg.cond(transfer),
            noise=np.linalg.norm(gain[0]),
            ca=sol["cap"][0, 0],
            cb=sol["cap"][1, 1],
            cab=sol["cap"][0, 1],
        )
    return data
