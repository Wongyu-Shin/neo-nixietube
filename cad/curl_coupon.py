"""Optional 32 × 2.4 mm witness strips in unused space in p10-cut.dxf."""

from .folio import OUT, DATA, carrier, plates, grid
from shapely.affinity import translate
from shapely import box
import ezdxf
import json


def layout():
    spec = json.loads((DATA / "p10.json").read_text())["choice"]
    support = translate(carrier(list(plates())), xoff=42, yoff=31)
    screen = translate(
        grid(spec["pitch"], spec["angle"], spec["shift"]), xoff=44, yoff=81
    )
    # Two independent coupons. The 30 mm central chord leaves 1 mm at each end.
    return [support, screen, box(26, 29.8, 58, 32.2), box(3, 65, 5.4, 97)]


def export():
    a, b, x, y = layout()
    doc = ezdxf.readfile(OUT / "p10-cut.dxf")
    msp = doc.modelspace()
    before = len(msp)
    for coupon in (x, y):
        assert box(0, 0, 84, 100).contains(coupon)
        clear = min(coupon.distance(g) for g in (a, b))
        print(coupon.bounds, clear)
        assert clear > 0.98
        msp.add_lwpolyline(list(coupon.exterior.coords)[:-1], close=True)
    fn = OUT / "p10-witness.dxf"
    doc.saveas(fn)
    result = list(ezdxf.readfile(fn).modelspace())
    assert len(result) == before + 2 and all(p.closed for p in result)
    print("paths", before, len(result))


if __name__ == "__main__":
    export()
