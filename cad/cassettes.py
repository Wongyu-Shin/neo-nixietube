"""Contact-measurement and household optical mock-ups. No vacuum envelope.
Nominal footprints, disposable paper patterns and masks in mm, A4 at 100%.
"""

import json
from pathlib import Path
from math import sqrt
import cadquery as cq
from shapely import LineString, Point, Polygon, box

if __package__:
    from .folio import step, svg_path
else:
    from folio import step, svg_path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "web/public/lab"
PRISM = 50.0
FRAME = 68.0
TRACK = [(-6, 21), (6, 21), (20, 7), (20, -7), (6, -21), (-6, -21), (-20, -7), (-20, 7)]
STRIP = 4.0


def layout():
    best = json.loads((ROOT / "web/app/gallium/identify.json").read_text())["nominal"][
        "settings"
    ]
    a, b, w = best["separation"] / 2, best["extent"], best["width"] / 2
    window = box(-38, -13, 38, 13)
    slot = LineString([(-24, 0), (24, 0)]).buffer(8, quad_segs=12)
    spacer = window.difference(slot)
    electrodes = [box(-b, -w, -a, w), box(a, -w, b, w)]
    objects = [
        (window, -1, 1),
        (spacer, 0, 9),
        (window, 9, 1.5),
        *((e, -1.035, 0.035) for e in electrodes),
    ]
    gasket = box(-34, -24, 34, 24).difference(Polygon(TRACK))
    post = Point(0, 0).buffer(STRIP, quad_segs=24)
    return objects, gasket, post


def prism_layout(gasket, post):
    # Start in the liquid plane. Rotate the sheet vertical about X, then
    # around Z. Its in-plane +u axis is (1,-1,0)/sqrt(2).
    from cadquery import Solid, Wire

    side = PRISM / 2

    def triangle(points):
        w = Wire.makePolygon([(x, y, -side) for x, y in points], close=True)
        return Solid.extrudeLinear(w, [], (0, 0, 2 * side))

    offset = 1 / sqrt(2)
    a = triangle([(-side, -side), (side, -side), (-side, side)]).translate(
        (-offset, -offset, 0)
    )
    b = triangle([(-side, side), (side, -side), (side, side)]).translate(
        (offset, offset, 0)
    )

    def sheet(p):
        def ring(r):
            return Wire.makePolygon(
                [(x, y, -1) for x, y in list(r.coords)[:-1]], close=True
            )

        shape = Solid.extrudeLinear(
            ring(p.exterior), [ring(r) for r in p.interiors], (0, 0, 2)
        )
        return shape.rotate((0, 0, 0), (1, 0, 0), 90).rotate((0, 0, 0), (0, 0, 1), -45)

    file = OUT / "prism.step"
    cq.exporters.export(
        cq.Compound.makeCompound([a, b, sheet(gasket), sheet(post)]), str(file)
    )
    clear, second, spacer, pillar = cq.importers.importStep(str(file)).val().Solids()
    assert abs(clear.distance(second) - 2) < 1e-6
    assert all(s.isValid() for s in [clear, second, spacer, pillar])
    assert max(clear.distance(spacer), second.distance(pillar)) < 1e-7
    assert spacer.distance(pillar) > 14


def patterns(objects, gasket, post):
    window, body, _, left, right = [p for p, _, _ in objects]
    text = f"""<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">
<path fill="white" d="M0 0H210V297H0Z"/>
<g font-family="sans-serif" font-size="3.5" fill="#1c252f">
<text x="15" y="17" font-size="6" font-weight="bold">FLOW   /   OPTICAL MOCK-UPS</text>
<text x="15" y="25">A4 · 100% scale · mm · use paper and light for alignment · no pressure or live electrodes</text>
<path d="M145 18h50m-50-2v4m50-4v4" stroke-width=".25" fill="none" stroke="#172125"/>
<text x="165" y="15">50 mm</text>
<text x="15" y="36">01   METAL CELL  /  dry template only</text>
<text x="111" y="36">02   PICKUP  /  bottom view through floor</text>
<g stroke="#243240" stroke-width=".16" fill="none">
<path transform="translate(53 55)" d="{svg_path(body)}"/>
<path transform="translate(151 55)" d="{svg_path(window)}"/>
<path d="M23 55h60m-30-11v22M119 55h64m-32-11v22" stroke="#7e8992" stroke-dasharray=".7 .6"/>
</g>
<path transform="translate(151 55)" fill="#bc571f" d="{svg_path(left) + svg_path(right)}"/>
<g fill="none" stroke="#222" stroke-width=".2"><path d="M141 50v10m20-10v10M135 51v8"/></g>
<text x="121" y="65">−16</text><text x="137" y="65">−10</text><text x="158" y="65">+10</text>
<text x="15" y="76">Seal and metal supplied by a facility only.</text>
<text x="111" y="76">Trace coordinate x from left to right.</text>
<text x="15" y="91">03   PRISM  /  optional centre post</text>
<text x="111" y="91">04   PRISM  /  control with no post</text>
<g stroke="#172125" stroke-width=".18" fill="none" fill-rule="evenodd">
<path transform="translate(53 123)" d="{svg_path(gasket) + svg_path(post)}"/>
<path transform="translate(151 123)" d="{svg_path(gasket)}"/>
<path d="M53 116v14m-7-7h14" stroke-dasharray=".65 .55"/>
<g stroke="#ab421e">
<path d="M53 108v5m-2.5-2.5h5M151 108v5m-2.5-2.5h5" stroke-width=".29"/>
<circle cx="53" cy="110.5" r="7.1365" stroke-dasharray=".7 .9"/>
<circle cx="151" cy="110.5" r="7.1365" stroke-dasharray=".7 .9"/>
</g>
</g>
<text x="15" y="155">Frame 68 × 48 · target gap 2.0</text><text x="111" y="155">Cavity 40 × 42 · post diameter 8</text>
<text x="15" y="161" fill="#ab421e">+  Start 8.5 mm below the cavity top · dashed circle shows 320 µL at a 2 mm gap</text>
<text x="15" y="167">05   LIGHT TEST  /  stand behind rear prism facing the viewing direction</text>
<defs><linearGradient id="silver" x2=".81" y2=".54">
<stop stop-color="#111822"/><stop offset=".21" stop-color="#d8dde1"/><stop offset=".25" stop-color="white"/>
<stop offset=".28" stop-color="#545b66"/><stop offset=".45" stop-color="#12171c"/>
<stop offset=".48" stop-color="#fafafa"/><stop offset=".74" stop-color="#515b68"/><stop offset=".80" stop-color="#eee"/>
<stop offset="1" stop-color="#252c33"/></linearGradient></defs>
<path d="M28 173h50v50H28Z" fill="url(#silver)"/><path d="M126 173h50v50h-50Z" fill="#101012"/>
<text x="15" y="231">Rear pattern · 50 × 50</text><text x="111" y="231">Side light trap · 50 × 50</text>
<text x="15" y="245">Use the dry control first. The rear pattern must disappear at the viewing angle.</text>
<text x="15" y="253">Test on a tray. Use a small amount of glycerol only in the prism cell. Stop at any leak.</text>
<text x="15" y="261">Do not mix the materials or procedures of the two assemblies. Never open a metal capsule.</text>
<text x="15" y="280">Neo Nixie Lab  /  G · projected footprint   +   P · passive prism</text></g></svg>"""
    (OUT / "flow-print.svg").write_text(text)


def build():
    objects, gasket, post = layout()
    body = step("metal-cell.step", objects)
    assert abs(body[-1].distance(body[-2]) - 1.0) < 1e-6
    assert abs(body[0].distance(body[2]) - 9.0) < 1e-6
    prism_layout(gasket, post)
    patterns(objects, gasket, post)


if __name__ == "__main__":
    build()
