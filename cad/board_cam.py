"""Two-layer passive pickup for a dry fixture, seen through the top side.

Run python -m cad.board_cam. Outputs an unpackable RS-274X/Excellon package.
No PCB touches liquid. All dimensions in mm, finished hole diameters.
"""

from pathlib import Path
from itertools import product
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
import csv

from sim.rim_board import pattern

OUT = Path(__file__).resolve().parents[1] / "web/public/lab"
PCB = 30.0
HOLES = list(product((-12.5, 12.5), repeat=2))
NPTH = 2.2
PTH = 0.20
ECONOMY_DRILL = 0.30
LAND = 0.64
VIA_PAD = 0.70
PAD = 1.80
PAD_MASK = 1.60
TRACE = 0.30
MOAT = 0.25
PLANE = 29.10
VOID = 3.30
FRONT = 22.8
G = 10.5
BORE = 8.0
RIM = 10.35
PET = 0.010
GLASS = 22.0
INK = 0.16
LINES = {"R": ((0.0, 0.0), (-12.0, 0.0)), "Q": ((4.88, 0.0), (12.0, 0.0))}
GUARD = [(0.0, 4.09), (0.0, -4.09), *product((-5.0, 5.0), repeat=2)]
PADS = {k: [v[1]] for k, v in LINES.items()}
PADS["G"] = list(product((-12.0, 12.0), (-3.0, 3.0)))
VIAS = {k: [v[0]] for k, v in LINES.items()}
VIAS["G"] = GUARD
BARRELS = [q for v in VIAS.values() for q in v]


def rings():
    (a, b), (c, d), (e, f) = pattern().lower.edges()
    return [("R", 0.0, a), ("I", b, c), ("Q", d, e), ("O", f, G)]


def legend(economy=False, reference="NXL-01"):
    """Rear silkscreen. Mirror through Y axis when viewed from top."""
    glyphs = {
        "R": ["0004242202", "0220"],
        "G": ["240400202212"],
        "Q": ["0004242000", "1130"],
        "A": ["0003142320", "0222"],
        "N": ["00042024"],
        "X": ["0024", "0420"],
        "L": ["040020"],
        "1": ["031410", "0020"],
        "2": ["042422020020"],
        "3": ["04242000", "0222"],
        "4": ["040222", "2420"],
        "0": ["0004242000"],
        "-": ["0222"],
    }
    for x, y, t, h in [
        (9.7, 0, "R", 1.5),
        (-9.7, 0, "Q", 1.5),
        (9.7, -3, "G", 1.4),
        (-9.7, -3, "G", 1.4),
        (9.7, 3, "G", 1.4),
        (-9.7, 3, "G", 1.4),
        (0, 11, reference, 1.8),
        (0, -11, "A2" if economy else "A1", 1.4),
    ]:
        pitch = h * 0.84
        for i, char in enumerate(t):
            left = x + pitch * (i - (len(t) - 1) / 2) - h / 4
            for path in glyphs[char]:
                p = [
                    (-left - a * h / 4, y + (b - 2) * h / 4)
                    for a, b in zip(map(int, path[::2]), map(int, path[1::2]))
                ]
                for start, end in zip(p, p[1:]):
                    if start != end:
                        yield start, end


def pos(pt):
    x, y = pt
    return f"X{round((x + PCB / 2) * 1e6)}Y{round((y + PCB / 2) * 1e6)}"


class Artwork:
    def __init__(self, function):
        self.function = function
        self.commands = []
        self.tools = {}
        self.dark = True

    def pen(self, diameter, square=False):
        spec = (
            "R," + f"{diameter:.6f}X{diameter:.6f}"
            if square
            else "C," + f"{diameter:.6f}"
        )
        number = self.tools.setdefault(spec, len(self.tools) + 10)
        self.commands.append(f"D{number}*")

    def color(self, dark):
        if self.dark != dark:
            self.commands.append("%LPD*%" if dark else "%LPC*%")
            self.dark = dark

    def dot(self, d, point=(0, 0), square=False):
        self.pen(d, square)
        self.commands.append(pos(point) + "D03*")

    def stroke(self, d, start, end):
        self.pen(d)
        self.commands.extend([pos(start) + "D02*", pos(end) + "D01*"])

    def text(self):
        pol = "Negative" if "Soldermask" in self.function else "Positive"
        header = [
            "G04 NXL-01 A1 dry external electrode*",
            "%TF.FileFunction," + self.function + "*%",
            "%TF.Part,Single*%",
            "%TF.FilePolarity," + pol + "*%",
            "%FSLAX46Y46*%",
            "%MOMM*%",
            *(f"%ADD{n}{s}*%" for s, n in self.tools.items()),
            "%LPD*%",
            "G01*",
        ]
        return "\r\n".join(header + self.commands + ["M02*", ""])


def drill(points, d, plated):
    kind = "Plated,1,2,PTH" if plated else "NonPlated,1,2,NPTH"
    return "\r\n".join(
        [
            "M48",
            "; #@! TF.FileFunction," + kind,
            "METRIC",
            f"T01C{d:.4f}",
            "%",
            "T01",
            *(f"X{x + PCB / 2:.5f}Y{y + PCB / 2:.5f}" for x, y in points),
            "M30",
            "",
        ]
    )


def art(
    economy=False,
    *,
    faces=None,
    lines=LINES,
    barrels=BARRELS,
    reference="NXL-01",
    pth=PTH,
    spare=(),
    round_opening=None,
):
    faces = rings() if faces is None else faces
    top = Artwork("Copper,L1,Top")
    for _, inner, outer in faces[::-1]:
        top.color(True)
        top.dot(2 * outer)
        if inner:
            top.color(False)
            top.dot(2 * inner)
    if economy:
        top.color(True)
        for center in barrels:
            top.dot(LAND, center)
    bottom = Artwork("Copper,L2,Bot")
    bottom.dot(PLANE, square=True)
    bottom.color(False)
    for p in HOLES:
        bottom.dot(VOID, p)
    for dark, d in [(False, 2 * MOAT), (True, 0.0)]:
        bottom.color(dark)
        for a, b in lines.values():
            bottom.stroke(TRACE + d, a, b)
            bottom.dot(PAD + d, b)
            bottom.dot(VIA_PAD + d, a)
        for point in spare:
            bottom.dot(VIA_PAD + d, point)
    mask = Artwork("Soldermask,Top")
    if round_opening is not None:
        mask.dot(2 * round_opening)
    else:
        mask.dot(FRONT, square=True)
    rear = Artwork("Soldermask,Bot")
    for pts in PADS.values():
        for p in pts:
            rear.dot(PAD_MASK, p)
    silk = Artwork("Legend,Bot")
    for a, b in legend(economy, reference):
        silk.stroke(INK, a, b)
    outline = Artwork("Profile,NP")
    e = PCB / 2
    verts = [(-e, -e), (e, -e), (e, e), (-e, e), (-e, -e)]
    for a, b in zip(verts, verts[1:]):
        outline.stroke(0.1, a, b)
    return {
        "NXL01-F_Cu.gtl": top.text(),
        "NXL01-B_Cu.gbl": bottom.text(),
        "NXL01-F_Mask.gts": mask.text(),
        "NXL01-B_Mask.gbs": rear.text(),
        "NXL01-B_Silkscreen.gbo": silk.text(),
        "NXL01-Edge_Cuts.gko": outline.text(),
        "NXL01-PTH.drl": drill(barrels, ECONOMY_DRILL if economy else pth, True),
        "NXL01-NPTH.drl": drill(HOLES, NPTH, False),
    }


def export(economy=False):
    stem = "metal-board-a2" if economy else "metal-board"
    OUT.mkdir(parents=True, exist_ok=True)
    with ZipFile(OUT / (stem + "-fab.zip"), "w") as z:
        for name, content in art(economy).items():
            if economy:
                name = name.replace("NXL01-", "NXL01A2-")
                content = content.replace("NXL-01 A1", "NXL-01 A2")
            info = ZipInfo(name)
            info.external_attr = 0o100644 << 16
            z.writestr(info, content.encode("ascii"), compress_type=ZIP_DEFLATED)
    with (OUT / (stem + "-nets.csv")).open("w", newline="") as f:
        w = csv.writer(f)
        w.writerow(
            [
                "net",
                "feature",
                "centered_x_mm",
                "centered_y_mm",
                "fab_x_mm",
                "fab_y_mm",
                "diameter_mm",
            ]
        )
        for name, table, d in [
            ("rear exposed", PADS, PAD_MASK),
            ("PTH", VIAS, ECONOMY_DRILL if economy else PTH),
            ("NPTH", {"none": HOLES}, NPTH),
        ]:
            for net, holes in table.items():
                for x, y in holes:
                    w.writerow([net, name, x, y, x + PCB / 2, y + PCB / 2, d])


if __name__ == "__main__":
    export()
    export(True)
