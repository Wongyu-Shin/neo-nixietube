"""Measured outlines and trial log for a stand-alone atmospheric copper test."""

from math import cos, sin, pi
import numpy as np
from matplotlib.patches import FancyBboxPatch
from cad.print_page import sheet, U, INK, GREY, ACCENT
from .sheets import scale, disk, LIGHT
from . import PLANS


def portrait(p, x, y, w, h, r, c=INK):
    p.ax.add_patch(
        FancyBboxPatch(
            (x - w / 2, y - h / 2),
            w,
            h,
            boxstyle=f"round,pad=0,rounding_size={r}",
            linewidth=0.19 * U,
            facecolor="none",
            edgecolor=c,
        )
    )


def layout():
    with sheet(PLANS / "spin.pdf", "대기 중 코일과 구리 고리") as p:
        p.heading(
            "02 A   /   대기압 · 무전원 조립",
            "네 코일과 구리 고리",
            "A4 실제 크기   /   가로와 세로 50 mm 검사선을 잰 뒤 사용합니다. 수치는 mm입니다.",
        )
        x, y = 53, 82
        p.txt(13, 43, "위에서 본 배치", 4.1, INK, True)
        disk(p, x, y, 34, INK, "none")
        disk(p, x, y, 11.7, GREY, "none")
        disk(p, x, y, 7.76, ACCENT, "none")
        for a, id in enumerate(["동 A", "북 B", "서 A", "남 B"]):

            def uv(u, v):
                return x + cos(a * pi / 2) * u - sin(a * pi / 2) * v, y - sin(a * pi / 2) * u - cos(
                    a * pi / 2
                ) * v

            for lo, hi, w in [
                (12.0, 12.5, 23.2),
                (12.5, 23.3, 22.0),
                (23.3, 23.8, 23.2),
                (24.5, 29.5, 10.0),
            ]:
                q = [uv(u, v) for u in [lo, hi] for v in [-w / 2, w / 2]]
                left, t = np.min(q, axis=0)
                ww, hh = np.ptp(q, axis=0)
                p.box(left, t, ww, hh, line=GREY, lw=0.16)
            p.txt(*uv(17.9, 0), id, 2.75, INK, True, "center")
        p.box(x - 2, y - 7.5, 4.0, 15.0, line=ACCENT)
        p.line(x - 3, y, x + 3, y, c=GREY, w=0.14)
        p.line(x, y - 3, x, y + 3, c=GREY, w=0.14)
        p.txt(98, 47, "바닥의 기준", 3.8, INK, True)
        for j, s in enumerate(
            [
                "받침 지름 68  ·  가운데 지름 23.4",
                "마주 보는 틀 사이 거리 24",
                "중심에서 틀의 안쪽 면까지 12",
                "코일과 고리의 중심은 받침 윗면에서 12.1",
                "주황색 원은 회전할 때 필요한 공간입니다.",
                "고정대와 선이 원 안에 들어오지 않게 합니다.",
                "모든 틀은 바깥에서 볼 때 같은 방향으로 감습니다.",
            ]
        ):
            p.txt(98, 58 + 8.5 * j, s, 3.18, GREY)
        scale(p, 193, 54)
        p.line(13, 124, 197, 124, GREY, 0.15)
        p.txt(13, 131, "틀의 단면과 감는 방향", 4.1, INK, True)
        for i, title in enumerate(["안쪽 턱", "바깥 뚜껑", "몸통 단면", "고리용 심"]):
            xx = 35 + 46 * i
            yy = 157
            p.txt(xx, 141, title, 3.5, INK, True, "center")
            if i <= 1:
                portrait(p, xx, yy, 23.2, 24.2, 4.4)
                if i:
                    portrait(p, xx, yy, 10.3, 11.3, 1.95, GREY)
                    p.box(xx - 1.75, yy - 12.1, 3.5, 6.45, "white", "white")
                    for n in [-1, 1]:
                        p.line(xx + n * 1.75, yy - 12.1, xx + n * 1.75, yy - 5.65, ACCENT)
                else:
                    portrait(p, xx, yy, 7.0, 8.0, 1.0, GREY)
                txt = ["23.2 × 24.2  ·  두께 0.5", ["구멍 7 × 8", "홈 너비 3.5"][i]]
            elif i == 2:
                portrait(p, xx, yy, 10.0, 11.0, 1.8)
                portrait(p, xx, yy, 7.0, 8.0, 1.0, GREY)
                txt = ["10 × 11  ·  R 1.8", "실제로 감는 길이 10.8"]
            else:
                portrait(p, xx, yy, 13.5, 15.5, 1.75)
                portrait(p, xx, yy, 14, 16, 2.0, ACCENT)
                txt = ["13.5 × 15.5  ·  R 1.75", "주황색은 선의 중심"]
            for j, s in enumerate(txt):
                p.txt(xx, 176 + j * 6.3, s, 3.0, GREY, False, "center")
        p.line(13, 191, 197, 191, GREY, 0.15)
        p.txt(13, 199, "한 층에 18회씩 감고 한 칸씩 표시", 4.1, INK, True)
        p.txt(
            13,
            207,
            "1층은 바깥에서 안쪽으로 18회, 2층은 안쪽에서 바깥으로 18회 감습니다. 네 코일 모두 10층으로 끝납니다.",
            3.14,
            GREY,
        )
        for i, k in enumerate(["동 A", "서 A", "북 B", "남 B"]):
            yy = 224 + i * 11
            p.txt(13, yy + 4, k, 3.15, INK, True)
            for j in range(10):
                xx = 30 + 11 * j
                if i == 0:
                    p.txt(xx + 4, 218, str(j + 1), 2.9, GREY, False, "center")
                p.box(xx, yy, 8, 8, line=GREY, lw=0.16)
            p.txt(147, yy + 4, "저항", 3.15, GREY)
            p.line(158, yy + 7, 189, yy + 7, GREY, 0.16)
            p.txt(191, yy + 4, "Ω", 3.25, INK)
        p.footer(
            "받침과 고리의 크기 확인용입니다. 압력 용기를 제작하거나 감압하는 도면으로 쓰지 마세요."
        )


def log():
    with sheet(PLANS / "spin-log.pdf", "회전각 대조 기록") as p:
        p.heading(
            "02 A   /   코일 · 대조 시험",
            "구리 고리의 첫 0.20초",
            "위에서 내려다보고 반시계방향을 +로 기록합니다. 시작 각도를 빼고 같은 시간의 변화량을 적습니다.",
        )
        x, y = 56.0, 84.0
        for r in (34.0, 40.0):
            disk(p, x, y, r, GREY, "none", 0.17)
        for angle in range(360):
            a = pi * angle / 180
            w = 2.5 if angle % 10 == 0 else 1.7 if angle % 5 == 0 else 0.75
            p.line(
                x + (40 - w) * sin(a),
                y + (40 - w) * cos(a),
                x + 40 * sin(a),
                y + 40 * cos(a),
                c=INK,
                w=0.11,
            )
            if angle % 30 == 0:
                p.txt(
                    x + 36 * sin(a),
                    y + 36 * cos(a),
                    str((angle + 180) % 360 - 180),
                    2.23,
                    INK,
                    True,
                    "center",
                )
        p.line(x - 34, y, x + 34, y, c=LIGHT, w=0.15)
        p.line(x, y - 34, x, y + 34, c=LIGHT, w=0.15)
        p.line(x, y, x, y + 26, c=ACCENT, w=0.34)
        p.txt(x + 3, y + 19, "표식", 3.2, ACCENT, True)
        p.txt(105, 47, "기준을 맞춥니다", 4.1, INK, True)
        for i, s in enumerate(
            [
                "표식이 남쪽, 고리 면이 동쪽을 향하면 0°입니다.",
                "카메라를 고정하고 좌우 반전을 끕니다.",
                "처음 장면과 0.20초 뒤 장면을 포갭니다.",
                "60 fps는 12칸, 120 fps는 24칸 뒤입니다.",
                "같은 각도·전류에서 f, r, r, f 순서로 비교합니다.",
                "한 번마다 진동과 실의 비틀림이 풀려야 합니다.",
                "눈금을 읽기 어렵다면 영상을 확대합니다.",
            ]
        ):
            p.txt(105, 59 + i * 9.0, s, 3.1, GREY)
        p.txt(13, 134, "촬영", 3.3, INK, True)
        for i, s in enumerate(["fps", "첫 전류 A", "둘째 전류 A", "각도 분해능 °"]):
            xx = 28 + i * 43
            p.txt(xx, 134, s, 3.0, GREY)
            p.line(xx, 143, xx + 36, 143, GREY, 0.16)
        p.txt(13, 155, "회전각 기록   /   모든 값의 단위는 °", 4.0, INK, True)
        for i, title in enumerate(["전류가 통하는 고리", "끊긴 고리"]):
            p.txt(72 + i * 84, 166, title, 3.1, INK, True, "center")
        for i, title in enumerate(["회차", "f", "r", "r", "f", "f", "r", "r", "f"]):
            xx = 13 + 20 * i
            p.txt(xx + 10, 174, title, 3.1, INK, True, "center")
            for j in range(5):
                p.box(xx, 179 + j * 11.5, 20.0, 11.5, line=GREY, lw=0.13)
        p.line(113, 179, 113, 236.5, c=ACCENT, w=0.41)
        for i, title in enumerate(["추가 대조", "A만", "B만", "같은 위상", "전류 없음"]):
            p.txt(13 + i * 37, 246, title, 3.15, INK, True)
            if i:
                p.line(13 + i * 37, 256, 46 + i * 37, 256, GREY, 0.16)
        p.txt(
            13,
            266,
            "고리를 바꾸면 질량과 실의 길이를 맞춥니다. 접촉, 과열, 비정상 소음이 있으면 중단합니다.",
            3.15,
            GREY,
        )
        p.footer(
            "각 회차의 숫자 8개를 왼쪽부터 시험 기록 창에 입력하세요. 회차 번호는 입력하지 않습니다."
        )


def lift():
    from .cradle import OUTLINE

    with sheet(PLANS / "spin-lift.pdf", "코일 시험대 지지대와 높이판") as p:
        p.heading(
            "02 A   /   대기압 · 높이별 비교",
            "고리 높이를 바꾸는 지지대",
            "100%로 출력해 가로와 세로 50 mm 검사선을 잽니다. 수치는 mm입니다. 동력 없이 맞춰 본 뒤 반드시 고정합니다.",
        )
        scale(p, 193, 51)
        p.txt(13, 44, "①  옆에서 본 팔", 3.7, INK, True)
        x, y = 18, 101
        for a, b in zip(OUTLINE, OUTLINE[1:] + OUTLINE[:1]):
            p.line(x + a[0], y - a[1], x + b[0], y - b[1])
        for s in (-0.8, 0.8):
            p.line(x + s, y - 49, x + s, y - 45, ACCENT, 0.2)
        p.line(x, 56, x, 92, GREY, 0.12)
        p.txt(15, 96, "실", 3.2, GREY)
        p.txt(25, 65, "끝에서 3", 3.0, GREY)
        p.txt(25, 72, "위에서 Ø1.6", 3.0, GREY)
        p.txt(25, 85, "높이 59.6", 3.0, GREY)
        p.txt(25, 92, "두께 6", 3.0, GREY)
        p.txt(80, 44, "②  바닥판", 3.7, INK, True)
        p.txt(133, 44, "③  높이판", 3.7, INK, True)
        for i, left in enumerate([81, 134]):
            p.box(left, 52, 32, 40)
            if i == 0:
                p.box(left + 12.8, 81.8, 6.4, 8.4, line=ACCENT)
            for a in (6, 26):
                disk(p, left + a, 62, 1.8, INK)
                p.line(left + a - 2.7, 62, left + a + 2.7, 62, GREY, 0.11)
                p.line(left + a, 59.3, left + a, 64.7, GREY, 0.11)
            p.txt(left + 16, 71, "Ø3.6 × 2", 3.1, GREY, False, "center")
            p.txt(left + 16, 98, ("두께 6 · 1장", "두께 4 · 최대 3장")[i], 3.1, INK, True, "center")
        p.txt(81, 106, "폭 32 × 길이 40   /   구멍 중심은 옆에서 6, 뒤에서 10", 3.0, GREY)
        p.txt(81, 113, "팔 끼우는 홈 6.4 × 8.4   /   중심은 앞에서 6", 3.0, GREY)
        p.line(13, 121, 197, 121, GREY, 0.14)
        p.txt(13, 130, "위에서 본 두 받침의 위치", 3.95, INK, True)
        # Actual footprint. The top of the paper corresponds to +Y in the STEP.
        x, y = 51, 217
        disk(p, x, y, 34, INK, "none")
        disk(p, x, y, 11.7, GREY, "none")
        p.box(x - 16, y - 75, 32, 40, line=INK)
        for side in (-10, 10):
            disk(p, x + side, y - 65, 1.8, INK)
        p.box(x - 3.2, y - 45.2, 6.4, 8.4, line=ACCENT)
        p.line(x, y - 41, x, y + 4, ACCENT, 0.16)
        p.line(x - 4, y, x + 4, y, ACCENT, 0.16)
        p.txt(x + 4, y - 20, "41", 3.0, ACCENT)
        p.txt(x, y + 22, "받침 외경 68", 3.15, GREY, False, "center")
        p.txt(98, 130, "지지대부터 고정합니다", 3.95, INK, True)
        for i, s in enumerate(
            [
                "비전도성 판을 깎거나 도안대로 출력합니다.",
                "팔을 끼워 바닥과 맞추고 수직으로 고정합니다.",
                "두 판 사이 1 mm, 실이 내려오는 위치는",
                "고리 회전축과 일치해야 합니다.",
                "높이판은 지지대 밑에만 넣습니다.",
                "뒤쪽을 집게나 비전도성 나사 두 개로 고정하고",
                "손을 떼어도 흔들리거나 들리지 않는지 봅니다.",
            ]
        ):
            p.txt(98, 142 + 7 * i, s, 3.2, GREY)
        p.txt(98, 199, "고리 중심은 원형 받침 윗면에서 잽니다", 3.7, INK, True)
        for j, n in enumerate(["판 수", "높이", "판독 오차", "보정 평균"]):
            p.txt(108 + 24 * j, 209, n, 3.0, GREY, True, "center")
        for i in range(4):
            yy = 218 + i * 10
            p.txt(108, yy, str(i), 3.35, INK, True, "center")
            p.txt(132, yy, f"{12.1 + 4 * i:.1f}", 3.35, INK, True, "center")
            for c in (156, 180):
                p.line(c - 9, yy + 2, c + 9, yy + 2, GREY, 0.14)
        p.txt(
            13,
            263,
            "전원을 분리하고 판 수를 바꿉니다. 실 길이와 고리, 전류, 출발 방향은 유지합니다.",
            3.35,
            INK,
            True,
        )
        p.txt(
            13,
            270,
            "매번 고리가 자유롭게 도는지 확인합니다. 표식과 실이 비틀리거나 고리가 코일에 닿으면 중단합니다.",
            3.1,
            GREY,
        )
        p.footer("이 도면은 구리 고리와 외부 지지대 전용입니다. 유리관을 끼우거나 감압하지 마세요.")


if __name__ == "__main__":
    layout()
    log()
    lift()
