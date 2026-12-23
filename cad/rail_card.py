"""A4 setup and run sheet. Water only, no sealed cell or electrical parts."""

from matplotlib.patches import Circle
from .print_page import sheet, INK, GREY, ACCENT
from sim.rail_cases import LAB

BLUE = "#105867"
PALE = "#e4f1f3"
SAND = "#f7e6d4"


def guide(p, x, y):
    # External diameter and both empty tracks in plan, all at paper scale.
    p.box(x - 40, y - 8, 25, 16, PALE, "none")
    p.box(x + 15, y - 8, 25, 16, PALE, "none")
    for sign in (-1, 1):
        p.box(x - 40, y + sign * 1.35 - 1, 80, 2, "white", INK, 0.12)
        p.line(x - 40, y + sign * 1.35, x + 40, y + sign * 1.35, BLUE, 0.08)
    for side in (-40, -15, 0, 15, 40):
        p.line(x + side, y - 10, x + side, y - 4, INK, 0.17)
        p.line(x + side, y + 4, x + side, y + 10, INK, 0.17)
    for pos, text in [(-27.5, "받침 25"), (0, "빈 구간 30"), (27.5, "받침 25")]:
        p.txt(x + pos, y + 14, text, 3.1, BLUE, True, "center")
    p.line(x - 40, y - 12, x + 40, y - 12, INK, 0.22)
    p.txt(x, y - 16, "튜브 길이 80 mm  ·  두 줄", 3.28, INK, True, "center")
    for dx in (-40, 40):
        p.line(x + dx, y - 13.6, x + dx, y - 10.4, INK, 0.18)


def main():
    LAB.mkdir(parents=True, exist_ok=True)
    with sheet(LAB / "metal-rail-water.pdf", "두 지지선 물 시험 · 실제 크기") as p:
        p.heading(
            "WATER    /    01",
            "두 줄 위의 물 한 방울",
            "A4 실제 크기 100%로 인쇄하세요. 페이지 맞춤을 끄고 검사선의 두 끝이 50 mm인지 자로 확인합니다.",
        )
        p.txt(13, 44, "1  위에서 본 배치", 4.55, INK, True)
        guide(p, 57, 73)
        p.txt(110, 53, "두 줄 사이의 빈틈은 0.70 mm", 3.78, BLUE, True)
        for j, text in enumerate(
            [
                "지름 2 mm의 PTFE 튜브와 물만 씁니다.",
                "같은 높이의 받침 두 개를 쟁반에 둡니다.",
                "양 끝은 테이프로 눌러 고정하고 중앙은",
                "비웁니다. 받침과 탁자의 수평을 봅니다.",
            ]
        ):
            p.txt(110, 61 + 5.55 * j, text, 3.31, INK)
        p.line(13, 97, 197, 97, GREY, 0.12)
        p.txt(13, 105, "2  빈 레일을 먼저 찍습니다", 4.55, INK, True)
        p.txt(
            13,
            111.7,
            "왼쪽은 튜브 끝을 본 10배 그림입니다. 오른쪽은 같은 높이에서 옆면을 찍을 때 필요한 사진의 예입니다.",
            3.12,
            GREY,
        )
        for x in (43.5, 70.5):
            p.ax.add_patch(Circle((x, 139), 10, fc=PALE, ec=BLUE, lw=1.0))
            p.ax.add_patch(Circle((x, 139), 5, fc="white", ec=BLUE, lw=0.7))
            p.line(x, 121, x, 140, BLUE, 0.14)
            p.line(x - 1.2, 139, x + 1.2, 139, BLUE, 0.14)
        p.line(43.5, 123, 70.5, 123, BLUE, 0.2)
        p.txt(57, 119.4, "중심 간격 2.70", 3.42, INK, True, "center")
        p.txt(57, 155, "외경 2   /   내경 1", 3.3, INK, True, "center")
        p.box(104, 133, 92, 16, PALE, BLUE, 0.14)
        p.ax.add_patch(Circle((151, 132), 15, fc=SAND, ec=INK, lw=0.7))
        p.box(131, 133, 41, 16, PALE, "none")
        p.line(104, 133, 196, 133, BLUE, 0.14)
        p.line(104, 149, 196, 149, BLUE, 0.14)
        for j, (x, y) in enumerate(
            [(113, 133), (186, 133), (113, 149), (151, 117), (136, 132), (166, 132)]
        ):
            p.ax.add_patch(Circle((x, y), 1, fc=ACCENT, ec="none"))
            p.txt(x, y + 4 if j >= 3 else y - 4, str(j + 1), 3.24, INK, True, "center")
        p.txt(150, 155, "측정 위치 여섯 곳  ·  확대 예시", 3.3, INK, True, "center")
        p.txt(
            13,
            164.7,
            "위에서 찍은 사진에서 튜브 외경과 틈의 비율을 확인합니다. 틈이 왼쪽과 오른쪽에서 다르면 다시 맞춥니다.",
            3.27,
            INK,
        )
        p.line(13, 172, 197, 172, GREY, 0.12)
        p.txt(13, 180, "3  물을 올리고 같은 높이에서 옆면을 찍습니다", 4.55, INK, True)
        for j, text in enumerate(
            [
                "마른 튜브 중간에 물 한 방울을 살며시 옮깁니다. 스포이드 끝이 레일에 닿지 않게 합니다.",
                "앞뒤 튜브가 포개질 때 사진을 찍고, 물이 사이로 내려가거나 한쪽만 적시면 그 상태도 남깁니다.",
                "사진 도구에서 위쪽 두 점, 아래쪽 한 점, 물의 꼭대기와 좌우 끝을 찍습니다. 같은 사진의 점을 씁니다.",
                "매회 물을 닦아 말립니다. 표 안의 치수는 mm입니다. 흘러내렸다면 부피 대신 실패한 모양을 적습니다.",
            ]
        ):
            p.txt(13, 188 + 5.45 * j, text, 3.3, INK)
        cols = [13, 28, 54, 80, 106, 132, 197]
        p.box(13, 212, 184, 8, PALE, "none")
        for x in cols:
            p.line(x, 212, x, 265, GREY, 0.13)
        for y in [212, 220, 229, 238, 247, 256, 265]:
            p.line(13, y, 197, y, GREY, 0.13)
        for i, k in enumerate(
            ["회", "중심 간격", "물 가로", "물 높이", "경과 초", "상태와 파일 번호"]
        ):
            p.txt((cols[i] + cols[i + 1]) / 2, 216, k, 3.15, INK, True, "center")
        for i in range(5):
            p.txt(20.5, 224.5 + 9 * i, str(i + 1), 3.17, BLUE, True, "center")
        p.txt(
            13,
            271,
            "종이의 선은 배치용입니다. 프린터의 번짐 때문에 실제 간격은 사진으로 다시 확인합니다.",
            3.18,
            GREY,
        )
        p.footer(
            "물과 빈 튜브만 사용하는 가정용 관찰지   /   합금·전기·가열 없이 진행합니다."
        )


if __name__ == "__main__":
    main()
