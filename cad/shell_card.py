"""A 180x geometric silhouette comparison. All print coordinates in mm.
The optical transfer calculation is deliberately not used to draw edges.
"""

import json
import numpy as np
from matplotlib.patches import Polygon, Circle
from .print_page import sheet, INK, GREY, ACCENT
from sim.shell_files import APP, LAB, save, table
from sim.shell_sections import contour, SITES
from sim.shell_stress import basis

SCALE = 0.18
X0 = 105.0
EXTENT = 400
RADIUS = 2.1
PINS = [(25, 45), (185, 45), (185, 245), (25, 245), (45, 45)]
ORIGINS = [82, 119, 156, 193, 230]
IDS = ("sheet0", "sheet100", "shift60", "shift100", "sheet60")
BLUE = "#123fe4"
DARK = "#18212a"
OPT = LAB.parent / "optics"


def curve(name, x):
    s = json.loads((APP / "shapes.json").read_text())
    data = s[name.replace("shift", "sheet")]
    dz = -data["depth"] if name.startswith("shift") else 0.0
    if dz:
        data = s["sheet0"]
    spec = data["coeff"]
    m, ell, c = map(np.array, zip(*spec))
    m = m.astype(int)
    ell = ell.astype(int)
    a = data["a"] * 1.0e3
    r = x * 0.0 + a
    for _ in range(30):
        u = np.sqrt(1 - (x / r) ** 2)
        t = basis(u, max(ell), max(m))
        trial = a * (c @ t[m, ell])
        if np.max(abs(r - trial)) < 1.0e-9:
            break
        r = trial
    else:
        raise ArithmeticError("unresolved edge")
    return a + data["gap"] * 1.0e3 + dz - np.sqrt(trial**2 - x**2)


def specimens():
    items = []
    x = np.arange(EXTENT + 1)
    for i, name in enumerate(IDS):
        height = curve(name, x)
        for loc in SITES:
            assert abs(height[loc] - contour(name, loc)(0)) < 1.0e-7
        items.append(dict(label="ABCDE"[i], name=name, y=ORIGINS[i], edge=height))
    return items


def targets(p, rows):
    p.heading(
        "은빛 방울    /    윤곽 비교    × 180",
        "어느 틈이 더 휘었을까",
        "색상으로 A4 한 장에 인쇄합니다. 실제 크기 100%를 고르고 위의 검사선 길이를 확인합니다.",
    )
    p.txt(
        116,
        45,
        "파란 점 다섯 개와 A부터 E까지를 한 장에 담으세요.",
        3.08,
        GREY,
        True,
        "center",
    )
    for i, (x, y) in enumerate(PINS):
        p.ax.add_patch(
            Circle((x, y), RADIUS if i != 4 else 1.52, facecolor=BLUE, edgecolor="none")
        )
    x = np.arange(-EXTENT, EXTENT + 1)
    left = X0 - EXTENT * SCALE
    right = X0 + EXTENT * SCALE
    for item in rows:
        y = item["y"]
        edge = np.column_stack([X0 + x * SCALE, y - SCALE * item["edge"][abs(x)]])
        pts = np.vstack(([left, y - 27], [right, y - 27], edge[::-1]))
        p.ax.add_patch(Polygon(pts, closed=True, facecolor=DARK, edgecolor="none"))
        p.box(left, y, right - left, 3, fill=DARK, line="none", lw=0.0)
        p.txt(21, y - 13, item["label"], 6.1, INK, True, "center")
        p.txt(
            188,
            y - 15,
            "기준" if item["label"] == "A" else "비교",
            3.15,
            GREY,
            True,
            "center",
        )
        p.txt(188, y - 8, "×180", 3.05, GREY, False, "center")
        for j in SITES:
            for xx in [X0] if j == 0 else [X0 - SCALE * j, X0 + SCALE * j]:
                p.line(
                    xx, y + 3.5, xx, y + 5 if j else y + 6, ACCENT, 0.34 if j else 0.6
                )
    p.txt(
        105,
        245,
        "가운데와 양옆 눈금에서 흰 띠의 높이를 잽니다.",
        3.12,
        INK,
        True,
        "center",
    )
    p.line(13, 253, 197, 253, "#b4c0c5", 0.2)
    p.txt(
        13,
        260,
        "01    각 줄의 가운데 눈금 위에서 틈이 같은 두 쌍을 찾으세요. A는 비교 기준입니다.",
        3.15,
        INK,
    )
    p.txt(
        13,
        268,
        "02    양끝 눈금에서 높이를 다시 비교하세요. 가장 바깥 눈금은 가운데에서 66.6 mm 떨어져 있습니다.",
        3.15,
        INK,
    )
    p.footer(
        "윤곽만 같은 비율로 확대한 길이 표적입니다. 실제로 빛이 퍼지는 폭과 전하량은 이 종이로 잴 수 없습니다."
    )


def main():
    OPT.mkdir(exist_ok=True, parents=True)
    rows = specimens()
    with sheet(LAB / "metal-shell-card.pdf", "유리와 은빛 방울 사이의 틈 · 180배") as p:
        targets(p, rows)
        p.fig.savefig(
            OPT / "shell-card-print.webp",
            format="webp",
            dpi=152.4,
            pil_kwargs=dict(lossless=True),
        )
    save("card", dict(scale=SCALE, x=X0, pins=PINS, sites=SITES, rows=rows))
    table(
        "card",
        [
            dict(
                label=row["label"],
                name=row["name"],
                x=x,
                height=row["edge"][x],
                print_mm=row["edge"][x] * SCALE,
            )
            for row in rows
            for x in SITES
        ],
    )


if __name__ == "__main__":
    main()
