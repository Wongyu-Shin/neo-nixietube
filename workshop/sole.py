"""1:1 dry fit of a single winding, core gauge and rear cable exit.

No glass, pressure part, driver or termination. The dimensions of the
outer surfaces correspond to a styling study, not a load rating. The
reported clearances are geometric, before print and assembly errors.
Z is up in mm. X=10 is the post. Leads go out in the -X direction.
"""

from math import pi, cos, sin, asin, degrees
from pathlib import Path
from itertools import combinations
import sys
import json

import cadquery as cq
import numpy as np
import trimesh

from . import PLANS, save
from .pancake import trace, min_distance, curvature, PITCH, SKIN, SEP
from .stack import export, box
from .swirlcheck import sheet
from .wire import standard

SHIFT = 10.0
OFFSET = 0.18
GAUGE = 5.25
MAXPOST = 4.9
TIP = 1.0
SOCKET = -25.60
POST = 25.40
PAD = 1.0
ROOF = 1.55
BACK = -29.05
REST = -8.20
START = REST + PAD
RIM = 19.75
BORE = 5.2
WELL = 30.35
RADIUS = 34.0
WRAP = 5.1
WING = 4.20
SLIT = -6.10
R0 = 7.0
ANGLE = pi / 4
RUN = 2.0
CUT = 25.0
END = 52.0
LENGTH = 6.0 * PITCH
D = 5.0 * PITCH
RAW = SKIN / 2.0
HORIZ = (2 * R0 + D) * sin(ANGLE) + RUN * cos(ANGLE)
DROP = (2 * R0 + D) * (1 - cos(ANGLE)) + RUN * sin(ANGLE)


def height(j):
    return START + (j + 0.5) * PITCH


def ramp(j, theta):
    """First clockwise bend, 45 degree straight, second reverse bend."""
    r = R0 + j * PITCH
    x = CUT + r * sin(theta)
    z = height(j) - r * (1 - cos(theta))
    return np.array([x, z])


def leads(j):
    r = R0 + D - j * PITCH
    p = ramp(j, ANGLE)
    start = p + RUN * np.array([cos(ANGLE), -sin(ANGLE)])

    def second(t):
        return start + r * np.array([sin(ANGLE) - sin(ANGLE - t), cos(ANGLE) - cos(ANGLE - t)])

    y = (-1 if j % 2 == 0 else 1) * SEP

    def xyz(v):
        return (SHIFT - float(v[0]), y, float(v[1]))

    end = second(ANGLE)
    np.testing.assert_allclose(end, [CUT + HORIZ, height(j) - DROP], atol=1.0e-12)
    return [
        xyz(o)
        for o in [ramp(j, 0.0), ramp(j, 0.5 * ANGLE), p, start, second(0.5 * ANGLE), end, (END, end[1])]
    ]


def coordinates(j, res=54):
    p = leads(j)
    x = np.linspace(0.0, ANGLE, res + 1)
    r = R0 + j * PITCH
    r2 = 2 * R0 + D - r
    b = np.repeat(np.asarray([p[0]]), res + 1, axis=0)
    b[:, 0] -= r * np.sin(x)
    b[:, 2] -= r * (1.0 - np.cos(x))
    c = np.repeat(np.asarray([p[5]]), res + 1, axis=0)
    c[:, 0] += r2 * np.sin(x[::-1])
    c[:, 2] += r2 * (1.0 - np.cos(x[::-1]))
    q = np.vstack([b, np.linspace(p[2], p[3], 20)[1:-1], c, np.linspace(p[5], p[6], 100)[1:]])
    np.testing.assert_allclose(
        q[[0, res, res + 19, 2 * res + 19, -1]], np.asarray(p)[[0, 2, 3, 5, 6]], atol=1.0e-10
    )
    return q


def double(j, res=96):
    assert 0 <= j <= 2
    x = trace(12, res, end=CUT - OFFSET) * [-1.0, -1.0, 1.0] + [
        SHIFT - OFFSET,
        0.0,
        START + (1 + 2 * j) * PITCH,
    ]
    a = coordinates(2 * j)
    b = coordinates(2 * j + 1)
    np.testing.assert_allclose(x[[0, -1]], [a[0], b[0]], atol=1.0e-12)
    return np.vstack([a[::-1], x[1:-1], b])


def cylinder(radius, bottom, top, offset=0.0):
    return cq.Solid.makeCylinder(radius, top - bottom, (offset, 0, bottom))


def turned(section):
    return cq.Workplane("XZ").polyline(section).close().revolve(360.0, (0, 0), (0, 1)).val()


def lead_solid(j):
    x = [cq.Vector(*q) for q in leads(j)]
    edges = [
        cq.Edge.makeThreePointArc(*x[:3]),
        cq.Edge.makeLine(x[2], x[3]),
        cq.Edge.makeThreePointArc(*x[3:6]),
        cq.Edge.makeLine(x[5], x[6]),
    ]
    path = cq.Wire.assembleEdges(edges)
    return cq.Solid.sweep(cq.Wire.makeCircle(RAW, x[0], (-1, 0, 0)), [], path, True, False)


def cradle():
    # The shoulder projects under the sleeve. A single printed base locates
    # the entire column. All active parts are replaced by mechanical gauges.
    a = turned(
        [
            (0, -31.75),
            (30.45, -31.75),
            (31.90, -30.30),
            (31.90, BACK),
            (29.90, BACK),
            (29.90, -28.4),
            (0, -28.4),
        ]
    )
    return (
        a.fuse(cylinder(7.5, -28.4, REST, SHIFT)).cut(cylinder(BORE, SOCKET, REST + 0.5, SHIFT)).clean()
    )


def sleeve():
    a = turned(
        [(WELL, BACK), (32.6, BACK), (34.0, -27.65), (34.0, -3.70), (32.75, -2.45), (WELL, -2.45)]
    )
    return a.cut(box(-32.0, 0, (SLIT + BACK - 1.0) / 2, 12.0, 2 * WING, SLIT - BACK + 1.0)).clean()


def seat():
    # Print upside down, on the whole flat upper face.
    return turned(
        [
            (0, ROOF),
            (29.60, ROOF),
            (29.95, 1.20),
            (29.95, -2.45),
            (32.70, -2.45),
            (32.70, -1.75),
            (33.40, -1.75),
            (34.0, -1.15),
            (34.0, -0.85),
            (30.15, 3.0),
            (0, 3.0),
        ]
    )


def disc(z):
    return cylinder(RIM, z, z + PAD, SHIFT).cut(cylinder(5.30, z - 0.1, z + PAD + 0.1, SHIFT))


def pieces(diameter=9.50, length=POST):
    z = TIP - length
    assert z > SOCKET and diameter < WRAP * 2
    return {
        "base": cradle(),
        "shell": sleeve(),
        "seat": seat(),
        "shim": cylinder(4.8, SOCKET, z, SHIFT),
        "post": cylinder(diameter / 2, z, TIP, SHIFT),
        "wrap": cylinder(WRAP, z + 0.2, REST - 0.20, SHIFT).cut(cylinder(diameter / 2, z, REST, SHIFT)),
        "lower": disc(REST),
        "upper": disc(START + LENGTH),
    }


def packing():
    # The cylindrical envelope is for the main body of the winding only.
    # The expansion into the exit corridor is checked on the true centre
    # lines separately. The six curved tails use actual swept solids.
    z = START + 0.5 * PITCH - RAW
    h = height(5) + RAW
    ring = cylinder(19.45, z, h, SHIFT).cut(cylinder(5.30, z - 0.2, h + 0.2, SHIFT))
    return {"pack": ring, **{"tail" + str(i): lead_solid(i) for i in range(6)}}


def wire_limits(res=256):
    # Sample spacings are small. Segment gaps are computed on the actual
    # polyline, without rounding the wire diameter before subtraction.
    out = []
    for i in range(3):
        line = double(i, res)
        arc = trace(12, res, end=CUT - OFFSET) * [-1.0, -1.0, 1.0] + [
            SHIFT - OFFSET,
            0.0,
            START + (1 + 2 * i) * PITCH,
        ]
        local = np.linalg.norm(arc[:, :2] - [SHIFT, 0.0], axis=1)
        inside = local.min() - RAW - MAXPOST
        outside = WELL - np.max(np.linalg.norm(arc[:, :2], axis=1)) - RAW
        clearance = min(PITCH, min_distance(line)) - SKIN
        curve = curvature(line)
        length = np.linalg.norm(np.diff(line, axis=0), axis=1).sum()
        assert 0 < clearance < 0.031 and inside > 0.0 and outside > 0.0 and curve > 5.0
        out.append([i + 1, length, (2100.0 - length) / 2, curve, inside, outside, clearance])
    return out


def gauge(d, h):
    a = pieces(d, h)
    return [
        d,
        h,
        TIP - h - SOCKET,
        WRAP - d / 2.0,
        BORE - WRAP,
        ROOF - TIP,
        ROOF - (SOCKET + h),
        WELL - SHIFT - RIM,
        a["seat"].distance(a["post"]),
        a["post"].distance(a["base"]),
    ]


def solid_mesh(o):
    xyz, faces = o.tessellate(0.008, 0.062)
    return [standard([[v.x, v.y, v.z] for v in xyz]), faces]


def fit_grid():
    path = trace(12, 1024, end=CUT)

    def inner(b):
        return np.min(np.hypot(path[:, 0] + b, path[:, 1])) - RAW

    for i in range(81):
        x = i * 0.005
        r = inner(x)
        yield [x, r, r - MAXPOST, r - GAUGE, r - WRAP]


def throat_grid():
    # Conservative bound for rotating the slotted sleeve about a fixed
    # axis with a prescribed additional transverse offset at the exit.
    for width in [5.2, 6.0, 7.0, 8.0, 8.4, 9.0]:
        for shift in [0.0, 0.25, 0.50, 1.0]:
            allowed = width / 2.0 - SEP - RAW - shift
            yield [width, shift, allowed, max(0.0, degrees(asin(allowed / RADIUS)))]


def stl(parts):
    flat = []
    for key, x, y in [
        ("base", 0, 0),
        ("seat", 74, 0),
        ("shell", 0, 75),
        ("lower", 61, 63),
        ("upper", 107, 63),
        ("post", 83, 98),
        ("mandrel", 53, 97),
    ]:
        o = parts[key]
        if key in ("shell", "seat"):
            o = o.rotate((0, 0, 0), (1, 0, 0), 180.0)
        b = o.BoundingBox()
        flat.append(o.translate((x - (b.xmax + b.xmin) / 2, y, -b.zmin)))
    combo = cq.Compound.makeCompound(flat)
    assert all(a.distance(b) > 2.0 for a, b in combinations(flat, 2))
    f = PLANS / "sole.stl"
    cq.exporters.export(combo, str(f), tolerance=0.01, angularTolerance=0.050)
    mesh = trimesh.load(f)
    assert mesh.is_volume and mesh.is_watertight and len(mesh.split()) == len(flat)
    assert abs(mesh.volume / combo.Volume() - 1.0) < 0.001
    return [mesh.volume / 1000, *mesh.extents]


def main(folder):
    fixed = pieces()
    pack = packing()
    components = {**fixed, **pack}
    assert all(q.isValid() and len(q.Solids()) == 1 for q in components.values())
    step = export("sole", list(components.items()))
    # A credible printed fit needs both physical access and numerical margin.
    tails = [o for k, o in pack.items() if k.startswith("tail")]
    gaps = [q.distance(fixed["shell"]) for q in tails]
    print("STEP", step, "slot", gaps, flush=True)
    rows = wire_limits()
    checks = [gauge(d, h) for d in [9.2, 9.5, 9.8] for h in [24.6, 25.4, 26.2]]
    sheet(
        "sole-wire",
        "double length_mm tail_each_mm minimum_bend_mm to_max_rod_mm to_housing_before_drop_mm insulation_gap_mm",
        standard(rows),
    )
    sheet(
        "sole-post",
        "diameter_mm length_mm bottom_insert_mm radial_wrap_mm socket_space_mm tip_gap_mm gap_without_insert_mm tip_measured_mm nearest_base_mm",
        [standard(r[:7] + r[8:]) for r in checks],
    )
    print("wires", standard(rows), flush=True)
    fits = list(fit_grid())
    slots = list(throat_grid())
    sheet(
        "sole-centre",
        "shift_towards_leads_mm inner_radius_mm gap_to_max_post_mm gap_to_gauge_mm gap_to_10p2_mm",
        standard(fits),
    )
    sheet(
        "sole-slit",
        "slot_width_mm transverse_mm remaining_side_mm guaranteed_angle_deg",
        standard(slots),
    )
    printed = stl({**fixed, "mandrel": cylinder(GAUGE, 0.0, 16.0)})
    models = {k: solid_mesh(v) for k, v in fixed.items()}
    models["lines"] = [standard(double(i, 108)) for i in range(3)]
    (folder / "sole.json").write_text(json.dumps(models))
    # Additional coordinate sheet at a smaller chord length than the browser.
    sheet(
        "sole-path",
        "double point x_mm y_mm z_mm",
        ([i + 1, j, *standard(q)] for i in range(3) for j, q in enumerate(double(i, 160))),
    )
    save(
        "sole",
        standard(
            dict(
                step=step,
                stl=printed,
                gaps=gaps,
                leads=rows,
                fit=checks,
                drop=DROP,
                aperture=2 * WING,
                slit=SLIT,
                rail=WELL,
                rim=RIM,
                shift=SHIFT,
                front=TIP,
                seat=ROOF,
                post=POST,
                wrap=WRAP,
                top=START + LENGTH,
                pad=PAD,
                pocket=SOCKET,
                shaft=BORE,
                end=END,
                offset=OFFSET,
                minimum=MAXPOST,
                gauge=GAUGE,
                fits=fits,
                slots=slots,
            )
        ),
    )
    print("print", printed)


if __name__ == "__main__":
    main(Path(sys.argv[1]))
