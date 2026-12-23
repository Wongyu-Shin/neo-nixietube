"""NXL-03 A1. A passive two-lead board with a concentric return ring."""

from itertools import product
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from . import board_cam as cam
from .board_check import check, read
from sim.feedback_report import csvfile
from sim.pulse_report import write

PTH = 0.30
HOLE_R = (-2.28, 0.0)
HOLE_Q = (5.75, 0.0)
BRANCH = (-9.15, 0.0)
LINES = {"R": (HOLE_R, (-12.0, 0.0)), "Q": (HOLE_Q, (12.0, 0.0))}
VIAS = {
    "R": [HOLE_R, BRANCH],
    "Q": [HOLE_Q],
    "G": [(0.0, 11.8), (0.0, -11.8), *product((-8.3, 8.3), repeat=2)],
}
FACES = (("R", 0.0, 3.08), ("Q", 3.28, 8.60), ("R", 8.80, 9.50), ("G", 9.70, 14.0))
MASK = 14.30
ALL = [p for pts in VIAS.values() for p in pts]


def export():
    folder = cam.OUT / "metal-vane-fab.zip"
    cam.OUT.mkdir(parents=True, exist_ok=True)
    arts = cam.art(
        faces=FACES,
        lines=LINES,
        barrels=ALL,
        reference="NXL-03",
        pth=PTH,
        spare=[BRANCH],
        round_opening=MASK,
    )
    with ZipFile(folder, "w") as z:
        for name, raw in arts.items():
            info = ZipInfo(name.replace("NXL01-", "NXL03A1-"))
            info.external_attr = 0o100644 << 16
            text = raw.replace("NXL-01 A1", "NXL-03 A1")
            z.writestr(info, text.encode("ascii"), compress_type=ZIP_DEFLATED)
    with ZipFile(folder) as f:
        audit = check(read(f), shutter=True)
    assert audit["through"] == sorted([k, x, y] for k, v in VIAS.items() for x, y in v)
    write("vane-check", audit)
    print(audit, flush=True)
    rows = []
    for tag, table, d in (
        ("rear", cam.PADS, cam.PAD_MASK),
        ("PTH", VIAS, PTH),
        ("NPTH", {"none": cam.HOLES}, cam.NPTH),
    ):
        for net, points in table.items():
            for x, y in points:
                rows.append(
                    dict(
                        net=net,
                        feature=tag,
                        x_mm=x,
                        y_mm=y,
                        fab_x_mm=x + 15,
                        fab_y_mm=y + 15,
                        d_mm=d,
                    )
                )
    csvfile("vane-nets", rows)


if __name__ == "__main__":
    export()
