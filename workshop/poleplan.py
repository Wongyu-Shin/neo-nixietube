"""A4 dry alignment card and paired reversal sheet. No fabrication of glass."""

from cad.print_page import sheet, INK, GREY, ACCENT
from .sheets import disk, trace, scale, LIGHT
from .poleparts import PROFILE, CENTER
from . import PLANS


def guide():
    with sheet(PLANS / "rod.pdf", "02 / 바닥 네 코일 검사 도안") as p:
        p.heading(
            "02  /  받침  ·  위에서 본 배치",
            "고리와 네 코일의 중심 맞추기",
            "A4 실제 크기 100%   /   가로와 세로 검사선 50 mm를 확인하세요. 모든 치수는 mm입니다.",
        )
        scale(p, 193, 46)
        p.txt(13, 44, "평면  ·  팔은 생략", 3.85, INK, True)
        x, y = 52.0, 126.0
        p.box(x - 16, y - 75, 32, 42, line=GREY)
        p.box(x - 3.2, y - 45.2, 6.4, 8.4, line=GREY)
        for dx in (-10, 10):
            disk(p, x + dx, y - 65, 1.8)
        disk(p, x, y, 30, INK)
        for dx, dy, key in [(1, 0, "A+"), (-1, 0, "A−"), (0, 1, "B+"), (0, -1, "B−")]:
            a = x + dx * CENTER
            b = y - dy * CENTER
            disk(p, a, b, 8.5, GREY, "#f7e4d3")
            disk(p, a, b, 4.75, GREY)
            p.txt(a, b, key, 2.65, INK, True, "center")
        p.line(x - 30, y, x + 30, y, GREY, 0.09)
        p.line(x, y - 75, x, y + 30, GREY, 0.09)
        disk(p, x, y, 0.8, INK, ACCENT)
        p.txt(x, y + 35, "중심에서 각 심까지 12.304", 3.1, INK, True, "center")
        p.txt(98, 44, "옆면  ·  옅은 선은 회전 여유", 3.85, INK, True)
        a, b = 121.0, 109.0
        trace(p, a, b, [*PROFILE, PROFILE[0]], INK, 0.24)
        p.line(a, b - 53, a, b - 19, ACCENT, 0.18)
        p.box(a - 7.5, b - 19.5, 15.0, 17.0, line=GREY)
        p.box(a - 30, b + 25.4, 60, 2.6, line=INK)
        p.box(a + 33, b + 22, 42, 6, line=LIGHT)
        for dx in (-CENTER, CENTER):
            k = a + dx
            p.box(k - 4.75, b, 9.5, 25.4, LIGHT, GREY)
            p.box(k - 8.5, b - 0.8, 17, 2.4, "#fff", INK)
            p.box(k - 8, b + 1.6, 16, 9.6, "#f7e4d3", ACCENT)
            p.box(k - 8.5, b + 11.35, 17, 0.8, "#fff", INK)
            p.box(k - 6.5, b + 15.4, 13, 10, line=GREY)
        p.line(a - 30, b + 28, a + 71, b + 28, GREY, 0.1)
        p.txt(98, 146, "높이판 없이 아래 전선 중심 3, 도면상 여유 1.7", 3.06, GREY)
        p.txt(98, 153, "판 2, 3, 4를 차례로 더하면 간격은 5, 8, 12", 3.06, GREY)
        p.txt(98, 160, "실 구멍 Ø1.6 아래에 고리 중심을 둡니다.", 3.06, GREY)
        p.line(13, 168, 197, 168, GREY, 0.14)
        p.txt(13, 176, "네 벌을 만들기 전에 한 벌만 확인", 3.93, INK, True)
        for i, (r, label) in enumerate(
            [
                (4.75, "심 9.5"),
                (5.1, "구멍 10.2"),
                (5.6, "감는 면 11.2"),
                (8.0, "감은 뒤 16"),
                (8.5, "턱 17"),
            ]
        ):
            cx = 25 + 28 * i
            disk(p, cx, 192, r, INK)
            p.txt(cx, 205, label, 2.87, GREY, False, "center")
        p.txt(173, 184, "윗면 표식", 3.02, INK, True, "center")
        for j in range(3):
            for i in range(4):
                u = 161 + 8 * i
                v = 192 + 6 * j
                p.box(u - 1.9, v - 1.2, 3.8, 2.4, line=LIGHT, lw=0.09)
                p.box(u - 0.55, v - 0.8, 1.1, 1.6, "#080808", "#080808", 0.01)
        for j, msg in enumerate(
            [
                "먼저 수지 심과 실패를 맞춰 보세요. 페라이트가 걸리면 누르지 말고 출력 치수를 고칩니다.",
                "심 네 개의 실제 길이를 재서 끝 높이를 맞추세요. 아래쪽 틈은 비금속 받침으로 조정합니다.",
                "0.5 선을 폭 9.6 안에 16회씩 4층 감습니다. 선 두 끝은 아래 고리판의 틈으로 빼고 절연합니다.",
                "표식 한 장의 중앙을 고리 윗변의 중앙에서 앞쪽으로 5.2 떨어진 곳에 붙입니다. 반대편도 같은 질량으로 맞춥니다.",
                "먼저 높이판 3장을 모두 받치고 발을 고정합니다. 전원을 빼고 고리를 돌려 닿는 곳이 없는지 확인합니다.",
                "실측한 틈과 간격을 다음 장에 적습니다. 종이 도안은 통전하기 전에 치웁니다.",
            ]
        ):
            p.txt(13, 218 + j * 9.3, msg, 3.14, GREY)
        p.footer("마른 고리 전용입니다. 이 지지대에는 유리, 액체 또는 감압 용기를 놓지 마세요.")


def log():
    with sheet(PLANS / "rod-log.pdf", "02 / 코일 심과 회전 각도") as p:
        p.heading(
            "02  /  받침  ·  대조 시험",
            "끊어진 고리와 이어진 고리 비교",
            "한 장에는 한 간격과 한 전류 설정만 기록합니다. 위에서 본 반시계 회전은 +, 시계 회전은 −입니다.",
        )
        for j, msg in enumerate(
            [
                "날짜와 조립 번호                                     심 길이 4개                  /                 /                 /                  mm",
                "심 끝에서 고리 맨 아래 선 중심까지                 mm      가장 좁은 틈                mm       설정    1  /  2",
                "질량                 g      고리 연결부 저항                 Ω          왕복 주기                 초       한 주기 뒤 진폭 비",
                "사진 반지름                 px        점 선택 오차               px      촬영 속도                fps            각도 오차                °",
                "전원              V    전류 상한             A    코일 쌍별 전류 실효값              /              A     전후 온도              /             °C",
            ]
        ):
            p.txt(13, 46 + 10 * j, msg, 3.22, GREY)
            p.line(13, 51 + 10 * j, 197, 51 + 10 * j, LIGHT, 0.15)
        p.txt(13, 100, "전류를 끈 뒤 고리가 처음 멎는 각도와 시작 후 걸린 시간", 3.9, INK, True)
        bounds = [13, 25, 47, 68, 89, 110, 131, 152, 173, 197]
        for j in range(9):
            y = 107 + 12 * j
            for i, (a, b) in enumerate(zip(bounds, bounds[1:])):
                p.box(a, y, b - a, 12, LIGHT if not j else "none", GREY, 0.14)
                if not j or i < 2:
                    msg = (
                        [
                            "회",
                            "심",
                            "f 닫음 °",
                            "r 닫음 °",
                            "f 열림 °",
                            "r 열림 °",
                            "전원 끔 °",
                            "f 닫음 s",
                            "r 닫음 s",
                        ][i]
                        if not j
                        else str(j)
                        if not i
                        else ("수지", "자성", "자성", "수지")[(j - 1) % 4]
                    )
                    p.txt(0.5 * (a + b), y + 6, msg, 2.88, INK, True, "center")
        for j, msg in enumerate(
            [
                "자성은 페라이트 심입니다. 네 줄마다 수지 → 자성 → 자성 → 수지 순서를 지켜 시간에 따른 변화를 확인합니다.",
                "한 번 구동한 뒤 처음 멎는 장면을 찾습니다. 전원 끔은 같은 시간 동안의 변화입니다. 매번 정지 상태로 되돌립니다.",
                "각 방향에서 닫음 값에서 열림 값을 뺍니다. f와 r의 부호가 반대인지, 수지와의 차이가 오차보다 큰지 확인합니다.",
                "고리가 닿거나 기울거나 전류가 제한되면 해당 줄을 지우지 말고 표시합니다. 원인을 고친 뒤 새 묶음을 잽니다.",
                "고정대와 카메라, 시작 각도가 같아야 합니다. 바꿀 때마다 전원을 분리합니다.",
            ]
        ):
            p.txt(13, 228 + 9.3 * j, msg, 3.06, GREY)
        p.footer(
            "5 V 고리 시험 전용입니다. 전류 제한과 별도 차단 장치를 확인하고 과열, 냄새, 진동이 생기면 즉시 끄세요."
        )


if __name__ == "__main__":
    guide()
    log()
