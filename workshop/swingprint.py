"""True-size metrology marks and assembly sheets. No powered paper stand."""

from cad.print_page import sheet, GREY, INK, ACCENT
from . import PLANS
from .sheets import disk, scale, LIGHT


def guide():
    with sheet(PLANS / "swing.pdf", "02 / 구리 진자 크기와 시야") as p:
        p.heading(
            "02  /  구리 진자  ·  도안",
            "실 두 가닥에 구리 고리 매달기",
            "A4 실제 크기 100%   /   가로·세로 검사선이 50 mm인지 확인합니다. 모든 치수는 mm입니다.",
        )
        scale(p, 193, 45)
        p.txt(13, 44, "위에서 본 배치  ·  중심 거리 8", 3.9, INK, True)
        # Z = 40, positive Y at the back. View along Y.
        x, y = 63, 101
        p.box(x - 36, y - 52, 72, 26, line=GREY)
        p.box(x - 5.5, y - 44.5, 11, 11, line=INK)
        p.box(x - 5.5, y - 44.5, 11, 61, line=LIGHT)
        for h in [-8.1, 8.1]:
            disk(p, x, y - h, 0.75, INK, ACCENT)
        p.box(x - 42, y - 12.7, 34, 25.4, line=GREY)
        p.box(x - 11.1, y - 24.3, 1.6, 48.6, INK)
        p.box(x - 6.5, y - 24.3, 1.2, 48.6, INK)
        p.box(x - 9.5, y - 22.2, 3, 44.4, "#f8dcac", ACCENT)
        p.box(x - 1.5, y - 17.4, 3, 34.8, "#f8dcac", ACCENT)
        p.box(x - 2, y + 17.4, 4, 0.12, INK)
        for j in [-1, 1]:
            p.box(x + 20 * j - 5, y + 14.52, 10, 9, line=GREY)
            p.line(x + 20 * j - 3.5, y + 17.52, x + 20 * j + 3.5, y + 17.52, INK, 0.24)
        p.line(x - 23, y, x + 31, y, GREY, 0.11)
        p.line(x + 27, y + 17.52, x + 40, y + 17.52, ACCENT, 0.17)
        p.txt(x + 27, y + 12, "표식 면", 2.9, ACCENT)
        p.txt(x, y + 29, "이쪽에서 촬영", 3.1, INK, True, "center")
        p.txt(106, 48, "고정 코일과 매다는 고리", 3.75, INK, True)
        for k, line in enumerate(
            [
                "코일 안지름 24, 5회씩 17층, 총 85회",
                "고리 안지름 30, 5회씩 4층, 총 20회",
                "둘 다 구리선 0.5, 감는 폭 3",
                "아래 원 그림은 각 권선의 안팎 지름입니다.",
                "고리는 틀에서 뺀 후 무게를 잽니다.",
                "위 지지대의 실 구멍 중심 간격 16.2",
                "실은 양쪽 같은 길이로 약 150씩 씁니다.",
                "코일과 고리 중심을 탁자에서 40에 맞춥니다.",
                "중심 거리 12에서 시작해 간격을 확인합니다.",
                "전원을 끄고 코일을 반대편으로 옮깁니다.",
            ]
        ):
            p.txt(106, 58 + 7.25 * k, line, 3.12, GREY)
        p.line(13, 138, 197, 138, GREY, 0.17)
        p.txt(13, 146, "권선 단면 검사", 3.95, INK, True)
        for cx, inner, outer, txt in [
            (40, 12, 22.2, "고정 24 / 44.4"),
            (91, 15, 17.4, "이동 30 / 34.8"),
        ]:
            disk(p, cx, 177, outer, INK, "#f4e1cb")
            disk(p, cx, 177, inner, INK)
            p.line(cx - 2, 177, cx + 2, 177, GREY, 0.12)
            p.line(cx, 175, cx, 179, GREY, 0.12)
            p.txt(cx, 206, txt, 3.2, INK, True, "center")
        p.txt(119, 146, "검은 표식  ·  한 줄씩 사용", 3.85, INK, True)
        for j in range(4):
            cy = 158 + 12 * j
            for off in (-20, 0, 20):
                w = 7 if off else 4
                p.box(151 + off - w / 2, cy - 4.5, w, 9, line=LIGHT, lw=0.10)
                p.box(151 + off - 0.7, cy - 3, 1.4, 6, "#090909", "#090909", 0.001)
        p.txt(119, 206, "양쪽 고정 표식 중심 간격 40", 3.12, GREY)
        p.line(13, 214, 197, 214, GREY, 0.17)
        p.txt(13, 223, "카메라로 보는 앞면", 3.85, INK, True)
        for i in (-20, 0, 20):
            if i:
                p.box(43 + i - 3.75, 226, 7.5, 42, line=GREY)
            else:
                p.box(41.5, 228 - 17.4 + 16, 3, 34.8, line=GREY)
            p.box(43 + i - (3.5 if i else 2), 239.5, 7 if i else 4, 9, "#fff", LIGHT, 0.1)
            p.box(43 + i - 0.7, 241, 1.4, 6, INK, INK)
        # Front view centered on the movable marker. No floor in this crop.
        for i, t in enumerate(
            [
                "회색 사각형을 따라 작은 표식 세 개를 잘라 씁니다.",
                "가운데만 고리에 붙이고 나머지 두 개는 별도 고정대에 붙입니다.",
                "검은 선 세 개를 같은 높이와 깊이로 맞춥니다. 가운데 선의 중심은",
                "고리 중심면에 놓습니다. 표식이 가리거나 부딪히면 진행하지 않습니다.",
                "이 종이는 위치를 재는 도구입니다. 전원이 연결된 부분을 받치지 마세요.",
            ]
        ):
            p.txt(78, 226 + 9 * i, t, 3.15, GREY)
        p.footer("대기 중의 구리 고리만 시험합니다. 유리·진공·액체금속은 쓰지 않습니다.")


def log():
    with sheet(PLANS / "swing-log.pdf", "02 / 구리 진자 비교 기록") as p:
        p.heading(
            "02  /  한 코일  ·  측정",
            "코일을 옮기면 방향이 바뀌나요",
            "시작점과 D13 표시등이 꺼진 순간을 비교합니다. 카메라에서 오른쪽 이동은 +, 왼쪽은 −입니다.",
        )
        p.txt(13, 45, "변경 전에 기록", 3.9, INK, True)
        for j, t in enumerate(
            [
                "날짜와 조립 번호                                      구리 고리 질량                         g        접합부 저항                   Ω",
                "고정 코일 안팎 지름                  /                   mm       고리 안팎 지름                    /                    mm",
                "두 실의 길이                          mm             한 번 왕복한 시간                    초       다음 진폭 / 처음 진폭",
                "고정 표시 두 점의 거리                       px                 촬영 속도                      fps           측정 오차                 mm",
                "중심 거리                              mm             최저 여유 거리                        mm       설정 단계                     1 / 2 / 4",
                "전압                  V          관측 전류 실효값                 A       최댓값                 A       전후 온도                 /               °C",
            ]
        ):
            p.txt(13, 56 + 10.2 * j, t, 3.18, GREY)
            p.line(13, 60 + 10.2 * j, 197, 60 + 10.2 * j, LIGHT, 0.15)
        p.txt(13, 124, "모든 칸에 이동 거리 기록   /   mm", 3.9, INK, True)
        p.txt(197, 124, "왼쪽·오른쪽은 고정 코일의 위치입니다.", 3.1, GREY, False, "right")
        bounds = [13, 27, 61, 95, 129, 163, 197]
        for j in range(9):
            y = 132 + j * 10
            for i, (left, right) in enumerate(zip(bounds, bounds[1:])):
                p.box(left, y, right - left, 10, LIGHT if not j else "none", GREY, 0.14)
                if not j or not i:
                    msg = (
                        str(j)
                        if j
                        else ["회", "왼쪽 닫음", "왼쪽 열림", "오른쪽 닫음", "오른쪽 열림", "전원 끔"][i]
                    )
                    p.txt(0.5 * (left + right), y + 5, msg, 3.2, INK, True, "center")
        p.txt(13, 233, "다음 조건을 충족해야 비교합니다", 3.9, INK, True)
        for j, t in enumerate(
            [
                "표시등은 사진의 시간을 맞추는 용도입니다. 표시가 끝나도 약 0.05초 동안 전류가 흐릅니다.",
                "전원을 분리한 뒤 고리의 연결 상태나 코일의 위치를 바꿉니다. 각 묶음에서 측정 순서를 바꿉니다.",
                "고리의 질량과 위치가 달라지거나 흔들림이 남은 회차는 따로 둡니다. 최소 세 묶음을 비교합니다.",
                "왼쪽 닫음에서 열림을 빼면 +, 오른쪽은 −가 되는지 확인합니다. 전원 끔은 같은 길이의 대기 구간입니다.",
            ]
        ):
            p.txt(13, 243 + j * 8, t, 3.16, GREY)
        p.footer(
            "통전 전 배선·전류 제한·독립 차단을 확인합니다. 보드 오류와 과열, 부품 접촉이 있으면 즉시 중단하세요."
        )


if __name__ == "__main__":
    guide()
    log()
