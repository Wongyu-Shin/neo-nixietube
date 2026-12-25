"""Actual-size starter and extension patterns for the same glass insert."""

from . import DATA, PLANS
from .sheets import sheet, disk, trace, peg, INK, GREY, SOFT, ACCENT, LIGHT
import json


def guide(p, x, y, row, i, pins=True):
    pts = row["blank" if pins else "points"]
    trace(p, x, y, pts)
    a, b = pts[0]
    disk(p, x + a, y - b, 0.72, INK, INK)
    if pins:
        for j, q in enumerate(row["pegs"]):
            a, b = q["pin"]
            peg(p, x + a, y - b, j + 1)


def unit(p, data, x, y, i, front=True):
    row = data["rows"][i]
    p.box(x - 43, y, 86, 108, line=LIGHT)
    label = data["order"].index(i) + 1
    p.txt(x - 39, y + 8, str(i), 6, ACCENT, True)
    p.txt(x - 29, y + 8, f"{label:02d} 층", 3.1, INK, True)
    p.txt(x + 39, y + 8, f"{row['length']:.1f} mm", 3.45, INK, True, "right")
    p.line(x - 39, y + 14, x + 39, y + 14, LIGHT, 0.14)
    cy = y + (73 if i == 6 else 40)
    guide(p, x, cy, row, i)
    p.txt(
        x - 39,
        y + 102.5,
        "단자부터  ·  " + ("긴 0으로 먼저 굽힙니다" if i == 8 else f"핀 {len(row['pegs'])}개"),
        2.85,
        GREY,
    )
    p.txt(x + 39, y + 102.5, f"x {row['lead'][0]:g} mm", 2.9, INK, True, "right")


def slides(p, x, y):
    for k in [-45, 20]:
        p.box(x - 37.5, y + k, 75, 25, fill="#f4f7f8", line=SOFT)
    for sign in [-1, 1]:
        p.line(x - 2, y + sign * 20, x + 2, y + sign * 20, ACCENT, 0.3)
    p.line(x - 1.3, y, x + 1.3, y, SOFT, 0.12)
    p.line(x, y - 1.3, x, y + 1.3, SOFT, 0.12)


def pair(data):
    with sheet(PLANS / "pair.pdf", "6과 9  ·  한 쌍") as p:
        p.heading(
            "04   /   유리 받침  ·  두 층",
            "한 가닥씩 굽힌 6과 9",
            "0.4 mm 선과 3 mm 핀을 씁니다. 검은 점은 단자 끝입니다. 굽힐 순서대로 핀을 꽂으세요.",
        )
        for x, i in [(58, 6), (152, 9)]:
            unit(p, data, x, 41, i)
        x, y = 58, 213
        slides(p, x, y)
        for i in (6, 9):
            guide(p, x, y, data["rows"][i], i, False)
        p.txt(15, 157, "겹쳐 보기   /   위에서 본 모습", 3.2, INK, True)
        p.txt(109, 157, "받침 조립 순서", 3.45, INK, True)
        for j, (a, b) in enumerate(
            [
                ("평평한 작업대", "위아래 줄 사이를 40 mm 띄웁니다."),
                ("윗줄   /   6", "유리 → 숫자 6 → 유리"),
                ("아랫줄   /   9", "높이판 → 유리 → 숫자 9 → 유리"),
                ("부품", "슬라이드 75 × 25 × 1.1 mm 네 장"),
                ("높이판", "아랫줄 바닥에만 1.5 mm 한 장"),
                ("고정 전 확인", "사이에 틈이 있고 선이 닿지 않아야 합니다."),
            ]
        ):
            p.txt(109, 167 + 18 * j, a, 3.15, ACCENT, True)
            p.txt(109, 174 + 18 * j, b, 2.95, INK)
        p.footer(
            "무전원 배치용입니다. 슬라이드로 용기를 만들지 마세요. 보안경을 쓰고 유리 모서리에 주의하세요."
        )


def grow(data):
    for j in range(2):
        with sheet(PLANS / f"add-{j + 1}.pdf", "여덟 층 추가") as p:
            digits = data["order"][-3 - 4 * j :: -1][:4]
            p.heading(
                f"0{j + 5}   /   유리 받침  ·  확장",
                "아랫줄에 네 층 더하기",
                "단자에서 출발합니다. 6과 9가 놓인 상태에서 왼쪽 위부터 숫자 하나, 유리 한 장을 번갈아 올리세요.",
            )
            for a, i in enumerate(digits):
                unit(p, data, 58 + 94 * (a % 2), 41 + 113 * (a // 2), i)
            p.txt(
                13,
                269,
                "쌓는 순서    "
                + "   →   ".join(map(str, digits))
                + "      /      층 번호는 앞에서 뒤로 센 값입니다.",
                3.05,
                GREY,
            )
            p.footer(
                "8의 허리를 누를 때는 어깨 핀 네 개만 남기고 단자가 올라올 공간을 비워 주세요."
                if not j
                else "검은 점 아홉 개가 한 줄을 이루는지 확인하세요. 위쪽의 숫자 6은 그대로 둡니다."
            )


def layout(data, wire):
    with sheet(PLANS / "align.pdf", "배치 확인") as p:
        p.heading(
            "07   /   유리 받침  ·  배치",
            "8의 허리와 아홉 단자",
            "8은 가운데를 양쪽에서 누릅니다. 위와 아래 끝은 가운데로 각각 4.70 mm 움직입니다.",
        )
        x, y = 58, 75
        trace(p, x, y, data["rows"][8]["blank"], SOFT, 0.14)
        guide(p, x, y, data["rows"][8], 8, False)
        for a, b in wire["press"]["posts"]:
            peg(p, x + a, y - b)
        for s in (-1, 1):
            a, b = [x + s * wire["press"]["steps"][i][2] for i in (0, -1)]
            p.line(a, y, b, y, ACCENT, 0.22)
            disk(p, a, y, 1.5, SOFT, "none")
            peg(p, b, y)
        p.txt(16, 46, "8    /    회색에서 검은색으로", 3.25, INK, True)
        p.txt(109, 46, "누르는 핀 두 개", 3.25, ACCENT, True)
        for j, txt in enumerate(
            [
                "핀 중심 간격   21.00 → 5.07 mm",
                "한쪽 이동량   7.96 mm",
                "선 표면 사이 목표   1.27 mm",
                "중심에서 어깨 핀까지",
                "가로 7.10 mm   ·   세로 5.71 mm",
                "풀었을 때 허리 간격을 다시 재세요.",
            ]
        ):
            p.txt(109, 57 + j * 12, txt, 3.05, GREY)
        p.line(13, 144, 197, 144, LIGHT, 0.18)
        p.txt(14, 153, "받침 위치   /   실물 크기", 3.35, INK, True)
        x, y = 58, 213
        slides(p, x, y)
        for i in data["order"]:
            row = data["rows"][i]
            a, b = row["lead"]
            p.line(x + a, y - b, x + a, y - b + (-1 if b < 0 else 1) * 12, ACCENT, 0.42)
            disk(p, x + a, y - b, 0.55, ACCENT, ACCENT)
            p.txt(x + a, y - b + (-1 if b > 0 else 1) * 4, str(i), 2.85, INK, True, "center")
        p.txt(109, 153, "위쪽에서 내려다보기", 3.35, INK, True)
        for j, txt in enumerate(
            [
                "윗줄 유리 2장, 아랫줄 유리 10장",
                "아래쪽 단자 사이 간격   5.5 mm",
                "단자가 유리 밖으로 9 mm씩 나옵니다.",
                "작업대에서 가까운 순서",
                "윗줄    6",
                "아랫줄    9  8  4  0  5  1  2  7  3",
                "받침의 두께 차이와 밀림을 확인하세요.",
                "최종 높이는 실제로 잽니다.",
            ]
        ):
            p.txt(109, 165 + j * 13, txt, 3.02, GREY)
        p.footer(
            "유리판은 선의 위치를 맞출 때만 씁니다. 왼쪽 아래 그림에서 회색 영역이 받침 자리입니다."
        )


if __name__ == "__main__":
    bank = json.loads((DATA / "bank.json").read_text())
    wire = json.loads((DATA / "wire.json").read_text())
    pair(bank)
    grow(bank)
    layout(bank, wire)
