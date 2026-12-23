"""NXL-04. R reads the 5 mm diameter disk. Bond Q to G externally."""

from itertools import product
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from . import board_cam as cam
from .board_check import check, read
from sim.feedback_report import csvfile
from sim.pulse_report import write

PTH = 0.30
BRANCH = None
LINES = {"R": ((-1.70, 0.0), (-12.0, 0.0)), "Q": ((5.75, 0.0), (12.0, 0.0))}
VIAS = {
    "R": [LINES["R"][0]],
    "Q": [LINES["Q"][0]],
    "G": [(0.0, 11.8), (0.0, -11.8), *product((-8.3, 8.3), repeat=2)],
}
FACES = (("R", 0.0, 2.5), ("Q", 2.7, 9.50), ("G", 9.70, 14.0))
MASK = 14.30
ALL = [p for pts in VIAS.values() for p in pts]


def export():
    folder = cam.OUT / "metal-coin-fab.zip"
    cam.OUT.mkdir(parents=True, exist_ok=True)
    arts = cam.art(
        faces=FACES,
        lines=LINES,
        barrels=ALL,
        reference="NXL-04",
        pth=PTH,
        round_opening=MASK,
    )
    with ZipFile(folder, "w") as z:
        for name, raw in arts.items():
            info = ZipInfo(name.replace("NXL01-", "NXL04A1-"))
            info.external_attr = 0o100644 << 16
            text = raw.replace("NXL-01 A1", "NXL-04 A1")
            z.writestr(info, text.encode("ascii"), compress_type=ZIP_DEFLATED)
    with ZipFile(folder) as f:
        audit = check(read(f), coin=True)
    assert audit["through"] == sorted([k, x, y] for k, v in VIAS.items() for x, y in v)
    write("coin-check", audit)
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
    csvfile("coin-nets", rows)


if __name__ == "__main__":
    export()
