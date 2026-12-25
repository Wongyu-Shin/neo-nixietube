"""Scale drawing of the open-tube optical bench, and one static water profile."""

from math import pi, cos, sin
import numpy as np
from matplotlib.patches import Circle
from cad.print_page import sheet, ACCENT, INK, GREY, U
from . import PLANS, save
from .meniscus import Glass, Pool
from .wallstudy import SCOPES

SOFT = "#a1b4bd"
BLUE = "#286470"
CENTER = 60.0
SCALE = 15.5


def build(rig):
    # Trial contact angle; only used to show a curved, connected water surface.
    glass = Glass(radius=rig.inner, advance=45.0, recede=45.0, sigma=0.072, rho=997.0)
    case = Pool(glass, 96).solve(0.0, s=np.cos(pi / 4))
    return dict(
        r=np.r_[0.001, case["x"], rig.inner].tolist(),
        z=(CENTER + np.r_[case["center"], case["y"], case["edge"]] - case["edge"]).tolist(),
    )


def make(n):
    rig = SCOPES[n]
    ox, oy = 52.0, 82.5
    x, y = ox, oy + rig.camera
    a = rig.beta * pi / 180
    sx = ox + rig.lamp * sin(a)
    sy = oy + rig.lamp * cos(a)
    w = rig.width / 2
    tube = f"{2 * rig.outer:.0f} / {2 * rig.inner:.0f}"
    with sheet(PLANS / f"wall-{n + 1}.pdf", f"원통 촬영 · {tube} mm") as p:
        p.heading(
            "02   /   열린 원통    ·    위에서 본 실제 크기",
            f"물과 빛으로 보는 경계   {tube} mm",
            "바깥지름 / 안지름    ·    A4 세로 100%로 두 장을 출력합니다. 둘째 장에서 아래 표식을 잘라 씁니다.",
        )
        p.line(ox, oy - 22, ox, y, SOFT, 0.19)
        p.line(ox - 17, oy, ox + 17, oy, SOFT, 0.19)
        p.line(x - 8, y, x + 8, y, GREY, 0.25)
        p.line(x, y - 4, x, y + 4, GREY, 0.25)
        p.txt(x + 12, y, "렌즈 중심", 3.3, INK, True)
        p.txt(13, 114, "렌즈까지", 3, GREY)
        p.txt(13, 120, "190 mm", 3.65, INK, True)
        p.txt(13, oy - 3, "원통 중심", 3.1, INK, True)
        p.txt(13, oy + 4, "고정한 받침", 2.85, GREY)
        for r in (rig.outer, rig.inner):
            p.ax.add_patch(Circle((ox, oy), r, fc="none", ec=INK, lw=U * 0.25))
        p.ax.add_patch(Circle((ox, oy), 0.62, fc=INK))
        p.line(ox, oy, sx, sy, SOFT, 0.19)
        p.line(sx - w * cos(a), sy + w * sin(a), sx + w * cos(a), sy - w * sin(a), ACCENT, 0.82)
        p.ax.add_patch(Circle((sx, sy), 0.48, fc=ACCENT))
        p.txt(sx + 8, sy + 1, "흰 띠 중심", 3.3, ACCENT, True)
        p.txt(sx + 8, sy + 7, f"55 mm   ·   {rig.beta:.1f}°", 3.0, GREY)
        p.line(ox + SCALE - 3, oy - rig.focus, ox + SCALE + 3, oy - rig.focus, BLUE, 0.78)
        p.txt(ox + 20, oy - rig.focus, "두 눈금", 3.3, BLUE, True)
        p.txt(ox + 20, oy - rig.focus + 6, "폭 6 mm", 2.8, GREY)
        # Reverse path to the diffuser, projected to the horizontal table.
        coord = [(x, y)]
        for r, q in zip((rig.outer, rig.inner, rig.outer), rig.polar(rig.aim)):
            coord.append((ox + r * sin(q * pi / 180), oy + r * cos(q * pi / 180)))
        coord.append((sx, sy))
        for a, b in zip(coord, coord[1:]):
            p.line(*a, *b, ACCENT, 0.15)
        p.txt(82, 107, "1장   /   배치", 3.7, INK, True)
        for j, t in enumerate(
            [
                "뚜껑을 열고 물만 사용합니다.",
                "둥근 시험관은 전용 꽂이로 지지합니다.",
                "원통 안팎을 공기에 열어 둡니다.",
                "기울거나 흔들리면 촬영을 멈춥니다.",
                "",
                "흰 종이나 확산판을 검정 종이에 대고",
                f"{rig.width:.0f} × 32 mm만 밝게 보이게 합니다.",
                "주황선에 세워 원통 쪽으로 향합니다.",
                "다른 방향은 무광 검정 종이로 가립니다.",
                "",
                "렌즈, 두 눈금 사이, 흰 띠의 중심과",
                "벽의 물 높이를 같은 높이에 맞춥니다.",
                "예시 높이는 모두 바닥에서 60 mm입니다.",
                "눈금은 물과 떨어진 별도 받침에 붙입니다.",
                "",
                "유리 오른쪽에 가느다란 밝은 줄을 찾고",
                "윗부분만 밝은 줄과 눈금 두 개를 함께",
                "가깝게 잘라 두 사진을 비교합니다.",
                "노출과 초점을 고정하고 물만 바꿉니다.",
                "",
                "스마트폰은 물과 분리하고 충전선을 뺍니다.",
                "조명은 주위 빛을 씁니다. 가열하거나",
                "레이저로 비추거나 유리를 깎지 않습니다.",
            ]
        ):
            p.txt(82, 115 + j * 6.1, t, 3.17, GREY if j % 5 else INK, j % 5 == 0)
        p.txt(161, 80, "둘째 장   /   표식", 3.23, INK, True)
        p.txt(161, 89, "흰 띠", 3.1, ACCENT, True)
        p.txt(187, 89, "눈금", 3.1, BLUE, True)
        p.box(161, 95, rig.width, 32, "white", ACCENT, 0.2)
        p.box(187, 95, 6, 32, "white", BLUE, 0.2)
        for dy in (-5, 5):
            p.box(187, 111 + dy - 0.45, 6, 0.9, INK, "none")
        p.txt(161, 133, f"{rig.width:.0f} × 32", 2.92, ACCENT)
        p.txt(187, 133, "6 × 32", 2.92, BLUE)
        p.txt(161, 140, "단위 mm", 2.78, GREY)
        p.line(161, 145, 197, 145, SOFT, 0.17)
        for i, t in enumerate(
            [
                "검은 선 중심 사이가",
                "10 mm여야 합니다.",
                "색 테두리는 자를 때",
                "함께 제거합니다.",
                "",
                "두 눈금 중간 높이와",
                "흰 띠의 중심이 같은지",
                "옆에서 다시 봅니다.",
            ]
        ):
            p.txt(161, 152 + i * 5.4, t, 2.85, GREY)
        p.footer(
            "배치 보조용입니다. 실제 안지름과 벽 두께를 확인하세요. 유리의 강도나 진공 적합성을 검사할 수 없습니다."
        )


def main():
    PLANS.mkdir(parents=True, exist_ok=True)
    for n in range(len(SCOPES)):
        make(n)
    save("scope", dict(tube=1, level=CENTER, scale=SCALE, water=build(SCOPES[1])))


if __name__ == "__main__":
    main()
