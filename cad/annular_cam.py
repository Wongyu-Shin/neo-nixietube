"""NXL-02 A1 dry-side PCB. 0.8 mm nominal double-sided FR-4, exposed front.
R and Q are independent pickups, G is the screen. All holes are finished sizes.
"""

from __future__ import annotations
from itertools import product
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from .board_cam import art, OUT, HOLES, NPTH, PADS, PAD_MASK
from .board_check import check, read
from sim.feedback_report import csvfile
from sim.pulse_report import write

PTH = 0.30
CENTER = (-1.60, 0.0)
RING = (4.30, 0.0)
LINES = {"R": (CENTER, (-12.0, 0.0)), "Q": (RING, (12.0, 0.0))}
VIAS = {
    "R": [CENTER],
    "Q": [RING],
    "G": [(0.0, 6.30), (0.0, -6.30), *product((-5.0, 5.0), repeat=2)],
}
FACES = (("R", 0.0, 2.30), ("Q", 2.50, 4.65), ("G", 4.85, 10.5))


def export():
    OUT.mkdir(parents=True, exist_ok=True)
    folder = OUT / "metal-annular-fab.zip"
    barrels = [pt for points in VIAS.values() for pt in points]
    layers = art(
        False, faces=FACES, lines=LINES, barrels=barrels, reference="NXL-02", pth=PTH
    )
    with ZipFile(folder, "w") as z:
        for name, raw in layers.items():
            info = ZipInfo(name.replace("NXL01-", "NXL02A1-"))
            info.external_attr = 0o100644 << 16
            data = raw.replace("NXL-01 A1", "NXL-02 A1")
            z.writestr(info, data.encode("ascii"), compress_type=ZIP_DEFLATED)
    with ZipFile(folder) as f:
        parsed = read(f)
        report = check(parsed, annular=True)
    expected = sorted([k, x, y] for k, pts in VIAS.items() for x, y in pts)
    if expected != report["through"]:
        raise ArithmeticError("connectivity mismatch")
    write("annular-drc", report)
    print(report)
    rows = []
    for tag, table, d in (
        ("rear exposed", PADS, PAD_MASK),
        ("PTH", VIAS, PTH),
        ("NPTH", {"none": HOLES}, NPTH),
    ):
        for net, pts in table.items():
            for x, y in pts:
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
    csvfile("annular-nets", rows)
    (OUT / "metal-annular-sheet.svg").write_text(sheet(), encoding="utf-8")


def sheet():
    """Dry scale check. The rear is viewed through a flip about the vertical axis."""
    out = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">',
        "<title>NXL-02 A1 · 기판과 받침의 실척 확인</title>",
        '<rect width="210" height="297" fill="white"/>',
        '<g font-family="sans-serif" fill="#15202c">',
    ]
    ink = {"G": "#6f8082", "R": "#c75b22", "Q": "#223950"}

    def text(x, y, body, size=3.6):
        out.append(f'<text x="{x}" y="{y}" font-size="{size}">{body}</text>')

    def circle(x, y, r, c):
        out.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{c}"/>')

    def board(x, y, k, back=False):
        out.append(
            f'<g transform="translate({x} {y}) scale({-k if back else k} {-k})">'
        )
        out.append(
            '<rect x="-15" y="-15" width="30" height="30" fill="none" stroke="#192132" stroke-width=".12"/>'
        )
        for u, v in HOLES:
            circle(u, v, NPTH / 2, "#243541")
            circle(u, v, 0.13, "white")
        if back:
            for tag, (src, dst) in LINES.items():
                out.append(
                    f'<path d="M{src[0]} 0H{dst[0]}" stroke="{ink[tag]}" stroke-width=".30"/>'
                )
                circle(*src, 0.35, ink[tag])
            for tag, pads in PADS.items():
                for pos in pads:
                    circle(*pos, PAD_MASK / 2, ink[tag])
            for pos in VIAS["G"]:
                circle(*pos, 0.35, ink["G"])
        else:
            for tag, r, R in reversed(FACES):
                circle(0, 0, R, ink[tag])
                if r:
                    circle(0, 0, r, "white")
            for r in (2.50, 4.00, 8.05):
                out.append(
                    f'<circle r="{r}" fill="none" stroke="#f7f7f7" stroke-dasharray=".28 .15" stroke-width=".10"/>'
                )
        for holes in VIAS.values():
            for pt in holes:
                circle(*pt, PTH / 2, "white")
        out.append("</g>")

    text(15, 20, "NXL-02   A1     /     유리 밖의 전하 감지 기판", 6)
    text(
        15,
        30,
        "A4에 배율 100%로 인쇄하고 검은 선이 100 mm인지 잽니다. 페이지 맞춤은 끕니다.",
    )
    out.append(
        '<path d="M15 37v6m0 -3h100m0 -3v6" fill="none" stroke="black" stroke-width=".18"/>'
    )
    text(120, 41, "100 mm")
    text(15, 56, "01    실물 크기     1 ∶ 1", 4.8)
    board(36, 82, 1)
    board(92, 82, 1, True)
    circle(143, 82, 4, "#435164")
    circle(143, 82, 2.5, "white")
    circle(179, 82, 5, "#a7b6b9")
    circle(179, 82, 4, "white")
    text(21, 105, "앞면   30 × 30")
    text(77, 105, "뒷면   좌우 반전")
    text(134, 105, "받침")
    text(171, 105, "관 벽")
    text(
        15,
        116,
        "종이끼리만 겹쳐 보세요. 받침은 앞면의 진한 고리에, 바깥 차폐 통은 회색 영역에 놓입니다.",
    )
    text(15, 132, "02    세 배 확대     3 ∶ 1", 4.8)
    board(57, 188, 3)
    board(153, 188, 3, True)
    text(13, 241, "앞면    주황 R · 진한 고리 Q · 바깥 G", 3.4)
    text(110, 241, "뒷면    왼쪽 Q · 오른쪽 R · 위아래 G", 3.4)
    text(
        15,
        253,
        "네 모서리 체결 구멍 지름 2.20 mm · 중심 간격 25 mm · 도금 구멍 완성 지름 0.30 mm",
    )
    text(
        15,
        262,
        "뒷면에서 넓은 차폐면과 보호막을 생략했습니다. 옆면 감지 띠 S는 이 기판에 연결하지 않습니다.",
    )
    text(
        15,
        275,
        "치수 대조용 종이 모형입니다. 제작에는 Gerber와 드릴 자료의 적합성을 따로 확인하세요.",
        3.4,
    )
    out.append("</g></svg>")
    return "\n".join(out) + "\n"


if __name__ == "__main__":
    export()
