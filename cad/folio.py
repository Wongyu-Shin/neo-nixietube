"""P10 planar one-of-ten cathodes. All geometry in mm.
Run from the repository root after sim/strokes.py. The two sheets are an
electrode insert and a registration fixture, never a pressure boundary.
"""

import csv
from itertools import combinations
import json
import math
from pathlib import Path

import cadquery as cq
import ezdxf
import numpy as np
from shapely import LineString, Point, Polygon, box, set_precision, union_all
from shapely.affinity import translate, scale, rotate

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "web/app/planar"
OUT = ROOT / "web/public/lab"
THICK = 0.2
GAP = 1.5
RIB = 0.30
HOLES = [(i, j) for i in (-36, 36) for j in (-21, 21)]


def curves():
    source = json.loads((ROOT / "web/app/lab/glyphs.json").read_text())
    config = json.loads((ROOT / "web/app/lab/strokes.json").read_text())["config"]
    for digit in range(10):
        group = source[next(i for i, c in enumerate(config) if c[0] == digit)]
        segments = [np.array(line) for line in group]
        merged = np.vstack(segments)
        center = (merged.max(axis=0) + merged.min(axis=0)) / 2
        factor = np.array([5.4 if digit == 1 else 7.0, 12.0]) / np.ptp(merged, axis=0)
        x, y = 12 * (digit % 5 - 2), (8.6 if digit < 5 else -8.6)
        yield [((s - center) * factor + [x, y]).round(4) for s in segments]


def tidy(g):
    return set_precision(g, 0.001).simplify(0.014, preserve_topology=True)


def plates():
    for digit, segments in enumerate(curves()):
        sign = 1 if digit < 5 else -1
        face = union_all([LineString(s).buffer(0.4, quad_segs=5) for s in segments])
        x = (digit % 5 - 2) * 12
        pts = np.vstack(segments)
        root = pts[
            np.argmin((pts[:, 0] - x) ** 2 * 0.055 + (pts[:, 1] - 16 * sign) ** 2)
        ]
        tab = LineString(
            [root, (root[0], 15.5 * sign), (x, 17.25 * sign), (x, 19.6 * sign)]
        ).buffer(0.42, quad_segs=4)
        foot = scale(box(x - 1.35, 18.2, x + 1.35, 25.6), 1, sign, origin=(0, 0))
        neck = scale(box(x - 0.42, 25, x + 0.42, 27.3), 1, sign, origin=(0, 0))
        attached = tidy(union_all([face, tab, foot, neck]))
        free = attached.intersection(box(-31, -26, 31, 26))
        assert attached.geom_type == free.geom_type == "Polygon" and free.is_valid
        yield tidy(face), free, attached


def carrier(pieces):
    ring = box(-40, -30, 40, 30).difference(box(-32, -27, 32, 27))
    holes = union_all([Point(x, y).buffer(1.2, quad_segs=16) for x, y in HOLES])
    assembly = union_all(
        [set_precision(ring.difference(holes), 0.001)] + [s[2] for s in pieces]
    )
    assert assembly.geom_type == "Polygon" and assembly.is_valid
    return assembly


def grid(pitch, angle, shift):
    # A central brace crosses only the unused strip between the two rows.
    theta = math.radians(angle)
    strips = [
        box(-32, -18, 32, 18).difference(box(-30.5, -16, 30.5, 16)),
        box(-31, -0.42, 31, 0.42),
    ]
    for i in range(-34, 35):
        u = (i + shift) * pitch / math.cos(theta)
        p = LineString(
            [(u - 20 * math.tan(theta), -20), (u + 20 * math.tan(theta), 20)]
        )
        strips.append(
            p.buffer(RIB / 2, cap_style="flat").intersection(box(-31.8, -17, 31.8, 17))
        )
    shape = union_all(strips)
    # Close slivers too small for a through cut. A tab at the left is
    # integral to the anode, outside the optical mask.
    holes = [r for r in shape.interiors if Polygon(r).area > 1.5]
    return tidy(Polygon(shape.exterior, holes).union(box(-36, -1.45, -31, 1.45)))


def search():
    # Sweep horizontal viewing angle in the gas. The rib thickness in the
    # viewing direction is included. Use the projected stroke centreline for
    # selecting a screen and re-check with finite stroke area afterwards.
    digits = []
    for paths in curves():
        pts = []
        for p in paths:
            line = LineString(p)
            pts.extend(
                [
                    line.interpolate(float(z)).coords[0]
                    for z in np.arange(0, line.length, 0.08)
                ]
            )
        digits.append(np.array(pts))
    tangent = np.tan(np.radians(np.arange(-25, 26, 5)))[:, None]
    best = []
    for pitch in (1.8, 2.0, 2.2, 2.4, 2.6, 2.8, 3.0):
        for angle in (0, 10, 17, 24, 31, 38):
            theta = math.radians(angle)
            span = RIB / 2 + abs(tangent) * THICK * math.cos(theta) / 2
            coords = [
                (x[:, 0] + (GAP + THICK / 2) * tangent) * math.cos(theta)
                - x[:, 1] * math.sin(theta)
                for x in digits
            ]
            for shift in np.arange(0, 1, 0.125):
                samples = np.stack(
                    [
                        np.mean(
                            abs((v - shift * pitch + pitch / 2) % pitch - pitch / 2)
                            > span,
                            axis=1,
                        )
                        for v in coords
                    ]
                )
                best.append(
                    dict(
                        pitch=pitch,
                        angle=angle,
                        shift=float(shift),
                        worst=float(samples.min()),
                        mean=float(samples.mean()),
                        path=round(math.hypot(GAP, (pitch - RIB) / 2), 4),
                        span=round(15.58 / math.cos(theta), 3),
                    )
                )
    # Hard bounds on maximum path to a metal strip and unsupported length.
    allowed = [s for s in best if s["path"] <= 1.85 and s["span"] <= 20]
    choice = max(allowed, key=lambda r: (r["worst"], r["mean"]))
    return best, choice


def visibility(pieces, screen, *, gap=GAP, yaw_step=1.25):
    # A ruled mask extruded along the viewing ray. Each convex opening is
    # the intersection of its front/back projected outlines.
    rows = []
    for yaw in np.arange(-25, 25.01, yaw_step):
        tan = math.tan(math.radians(yaw))
        front = translate(screen, xoff=-gap * tan)
        back = translate(screen, xoff=-(gap + THICK) * tan)
        mask = front.union(back)
        fractions = [
            (f.area - f.intersection(mask).area) / f.area for f, _, _ in pieces
        ]
        rows.append([float(yaw), *np.round(fractions, 6).tolist()])
    return rows


def compare(pieces, screen, choice):
    # Permit the vertical reference the same eight offsets as the tilted
    # grid. For every reference use all finite stroke polygons and angles.
    def lower(table):
        return float(np.min(np.asarray(table)[:, 1:]))

    refs = []
    for phase in np.arange(0, 1, 0.125):
        ref = visibility(pieces, grid(choice["pitch"], 0, phase))
        refs.append((lower(ref), float(phase), ref))
    optimum = max(refs, key=lambda item: item[0])
    offsets = []
    for x in (-0.2, 0, 0.2):
        for tilt in (-0.4, 0, 0.4):
            oriented = translate(rotate(screen, tilt, origin=(0, 0)), xoff=x)
            for gap in (1.35, 1.5, 1.65):
                table = visibility(pieces, oriented, gap=gap)
                fractions = np.asarray(table)[:, 1:]
                i, d = np.unravel_index(np.argmin(fractions), fractions.shape)
                offsets.append(
                    dict(
                        x=x,
                        rotation=tilt,
                        gap=gap,
                        minimum=lower(table),
                        digit=int(d),
                        yaw=table[i][0],
                    )
                )
    holes = [Polygon(r) for r in screen.interiors]
    etch = []
    for delta in (-0.08, -0.05, 0, 0.05, 0.08):
        # Uniform planar allowance applied on both edges of every cut.
        # An intact silhouette may still warp or retain dross after cutting.
        trial = screen.buffer(delta)
        shapes = [p.buffer(delta) for _, p, _ in pieces]
        etch.append(
            dict(
                edge=delta,
                screen=trial.geom_type == "Polygon",
                apertures=sum(
                    len(p.interiors) for p in getattr(trial, "geoms", [trial])
                ),
                numbers=sum(p.geom_type == "Polygon" for p in shapes),
                smallestGap=min(p.distance(q) for p, q in combinations(shapes, 2)),
            )
        )
    return optimum[2], dict(
        phase=optimum[1],
        scores=[r[0] for r in refs],
        tolerances=offsets,
        etch=etch,
        holes=len(holes),
        smallest=min(h.area for h in holes),
    )


def prism(poly, z, depth):
    def ring(r):
        return cq.Wire.makePolygon(
            [(x, y, z) for x, y in list(r.coords)[:-1]], close=True
        )

    return cq.Solid.extrudeLinear(
        ring(poly.exterior), [ring(i) for i in poly.interiors], (0, 0, depth)
    )


def step(file, objects):
    solids = [prism(p, z, t) for p, z, t in objects]
    assert all(s.isValid() and len(s.Solids()) == 1 for s in solids)
    group = cq.Compound.makeCompound(solids)
    cq.exporters.export(group, str(OUT / file))
    read = cq.importers.importStep(str(OUT / file)).val().Solids()
    assert len(read) == len(solids) and all(s.isValid() for s in read)
    for (p, z, t), s in zip(objects, read):
        assert abs(s.Volume() - p.area * t) < 0.0001
    return read


def dxf(objects):
    doc = ezdxf.new("R2010")
    doc.units = ezdxf.units.MM
    msp = doc.modelspace()
    for shape in objects:
        for ring in [shape.exterior, *shape.interiors]:
            msp.add_lwpolyline(list(ring.coords)[:-1], close=True)
    file = OUT / "p10-cut.dxf"
    doc.saveas(file)
    loops = list(ezdxf.readfile(file).modelspace())
    assert len(loops) == sum(1 + len(p.interiors) for p in objects)
    assert all(x.closed for x in loops)


def svg_path(p):
    return "".join(
        "M" + " ".join(f"{x:g},{-y:g}" for x, y in list(r.coords)[:-1]) + "Z"
        for r in [p.exterior, *p.interiors]
    )


def sheet(frame, screen, base, bar):
    path = OUT / "p10-print.svg"
    path.write_text(f"""<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">
<path fill="white" d="M0 0H210V297H0Z"/>
<g font-family="sans-serif" fill="#172125" font-size="3.4">
<text x="14" y="17" font-size="6" font-weight="700">P10  /  ONE-PLANE CATHODES</text>
<text x="14" y="25">A4 · print at 100% · millimetres · optical fit only · no power or vacuum</text>
<g stroke="#19222a" stroke-width=".25" fill="none"><path d="M145 18h50m-50-2v4m50-4v4"/></g>
<text x="164" y="15">50 mm</text>
<text x="14" y="37">01   CARRIER  80 × 60</text><text x="111" y="37">02   REGISTER  80 × 60</text>
<path fill="#162027" fill-rule="evenodd" d="{svg_path(frame)}" transform="translate(54 72)"/>
<path d="M23 46H85M23 98H85" stroke="#f57221" stroke-width=".24" stroke-dasharray="1 .6"/>
<path fill="none" stroke="#1d272e" stroke-width=".18" d="{svg_path(base)}" transform="translate(151 72)"/>
<path d="M121 72h60M151 55V89" fill="none" stroke="#999" stroke-width=".15"/>
<text x="14" y="111">03   FRONT ANODE  68 × 36</text><text x="111" y="111">04   TWO CLAMP STRIPS  62 × 6</text>
<path fill-rule="evenodd" d="{svg_path(screen)}" transform="translate(56 135)"/>
<g fill="none" stroke="#162027" stroke-width=".18"><path d="{svg_path(bar)}" transform="translate(151 126)"/>
<path d="{svg_path(bar)}" transform="translate(151 143)"/></g>
<text x="14" y="169" font-size="4.5">No-voltage check</text>
<text x="14" y="177">1. Confirm 49.5–50.5 mm at the scale. Check the carrier against the four corner circles.</text>
<text x="14" y="184">2. Overlay the anode on clear film at the same centre. Cover the tails outside the 61 × 32 mm window.</text>
<text x="14" y="191">3. Check the ten digits in random order at the front and both sides. Log errors and assembly time.</text>
<text x="14" y="198">4. Orange dashes mark the ten release necks for a fabricator. Use paper only for this rehearsal.</text>
<text x="14" y="218">05   DIGIT SELECTOR  /  align the 12 mm pitch window by hand</text>
<path d="M14 225H94V285H14ZM49 247V263H59V247Z" fill-rule="evenodd" fill="#171717"/>
<text x="111" y="231">Upper row   0   1   2   3   4</text><text x="111" y="239">Lower row   5   6   7   8   9</text>
<text x="111" y="253">Pitch 12.0   /   rows 17.2</text><text x="111" y="261">Nominal stroke 0.8</text>
<text x="111" y="276">neo-nixietube  ·  P10</text>
</g></svg>""")


def build():
    DATA.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    pieces = list(plates())
    frame = carrier(pieces)
    # Geometric release check. Two straight sweep bands cut ten separate
    # necks. The central pieces are exactly the ten net shapes in the STEP.
    bands = union_all([box(-31, 26, 31, 26.28), box(-31, -26.28, 31, -26)])
    released = frame.difference(bands)
    assert len(released.geoms) == 11
    assert len(frame.intersection(bands).geoms) == 10
    for _, part, _ in pieces:
        assert min(part.symmetric_difference(p).area for p in released.geoms) < 1e-5
    sweep, choice = search()
    screen = grid(**{k: choice[k] for k in ("pitch", "angle", "shift")})
    rows = visibility(pieces, screen)
    upright, control = compare(pieces, screen, choice)
    anode_z = GAP + THICK
    # Centred holder gasket and four registration points. A through
    # cutout keeps the active area away from the fixture.
    base = box(-40, -30, 40, 30).difference(box(-30, -17.5, 30, 17.5))
    base = base.difference(
        union_all([Point(x, y).buffer(1.2, quad_segs=16) for x, y in HOLES])
    )
    bar = box(-31, -3, 31, 3).difference(
        union_all([Point(x, 0).buffer(1.15, quad_segs=12) for x in (-29.4, 29.4)])
    )
    base = base.difference(
        union_all(
            [
                Point(x, y).buffer(1.15, quad_segs=12)
                for x in (-29.4, 29.4)
                for y in (-21, 21)
            ]
        )
    )
    solids = step(
        "p10.step", [(p, 0, THICK) for f, p, a in pieces] + [(screen, anode_z, THICK)]
    )
    step("p10-carrier.step", [(frame, 0, THICK)])
    step(
        "p10-jig.step",
        [(base, -2.4, 2.4)] + [(translate(bar, yoff=y), THICK, 1.2) for y in (-21, 21)],
    )
    distances = [a.distance(b) for a, b in combinations(solids[:10], 2)]
    gaps = [s.distance(solids[-1]) for s in solids[:10]]
    assert min(distances) > 2 and min(gaps) > 1.49 and max(gaps) < 1.51
    dxf([translate(frame, xoff=42, yoff=31), translate(screen, xoff=44, yoff=81)])
    sheet(frame, screen, base, bar)
    with (OUT / "p10-screen.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(choice))
        writer.writeheader()
        writer.writerows(sweep)
    with (OUT / "p10-view.csv").open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["screen", "yaw_deg", *[str(i) for i in range(10)]])
        for name, table in (("slant", rows), ("vertical", upright)):
            for entry in table:
                w.writerow([name, *entry])
    with (OUT / "p10-tolerances.csv").open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(control["tolerances"][0]))
        w.writeheader()
        w.writerows(control["tolerances"])
    records = dict(
        choice=choice,
        control=control,
        tested=len(sweep),
        kk=min(distances),
        ka=gaps,
        area=[p.area for _, p, _ in pieces],
        view=rows,
        baseline=upright,
        carrier=svg_path(frame),
        screen=svg_path(screen),
        vertical=svg_path(grid(choice["pitch"], 0, control["phase"])),
        faces=[svg_path(f) for f, _, _ in pieces],
        paths=[svg_path(p) for _, p, _ in pieces],
        curves=[[a.tolist() for a in group] for group in curves()],
    )
    (DATA / "p10.json").write_text(json.dumps(records, separators=(",", ":")) + "\n")
    print(choice, records["kk"], gaps)
    print(min(min(row[1:]) for row in rows), min(min(row[1:]) for row in upright))


if __name__ == "__main__":
    build()
