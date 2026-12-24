"""One sided, small cross targets for a projective paper test."""

from .bowl_card import sheet, LAB, BLUE, GREY, INK, ACCENT, SUB, PALE, M, dot
from sim.bowl_aperture import position
from sim.bowl_anchor import TAGS, RADIUS


def probes():
    with sheet(
        LAB / "metal-bowl-cross.pdf", "휴대폰 사진에서 여섯 교차점을 읽는 표적"
    ) as p:
        p.heading("반사 오브제    /    03    촬영 교정", "휴대폰으로 각도 읽기", SUB)
        p.txt(
            13,
            42,
            "컬러로 인쇄합니다. 파란 ×와 색점 네 개가 한 묶음입니다. 짙은 회색 선은 V의 꼭짓점에, 옅은 십자는 윗변에 맞춥니다.",
            3.12,
            INK,
        )
        p.txt(
            13,
            49,
            "이 장은 판 뒷끝에서 2 mm만 띄웁니다. 촬영 방향은 정면에서 오른쪽입니다. 검은 원 표적과 배치가 다릅니다.",
            3.10,
            GREY,
        )
        for k, (theta, beta) in enumerate(
            [
                (15, 0),
                (20, 8),
                (25, 17.4),
                (25, 25),
                (30, 0),
                (30, 8),
                (30, 17.4),
                (30, 30),
            ]
        ):
            left = 13 + 46 * (k % 4)
            top = 55 + (k // 4) * 43
            x = left + 23
            y = top + 36
            p.box(left, top, 46, 43, line=PALE, lw=0.16)
            p.txt(left + 2.5, top + 4, f"T{k + 1}", 3.5, INK, True)
            p.txt(
                left + 43.5,
                top + 4,
                f"{theta}°   /   {beta}°",
                2.94,
                GREY,
                False,
                "right",
            )
            for side in (-1, 1):
                p.line(
                    x + side * 11, y - 22.51666, x + side * 15, y - 22.51666, PALE, 0.13
                )
                p.line(x + side * 13, y - 21.2, x + side * 13, y - 23.8, PALE, 0.13)
                p.line(x + side * 3, y, x + side * 8, y, GREY, 0.14)
            p.line(x, y + 3.4, x, y + 0.2, GREY, 0.18)
            h, z = position(M, theta, lag=beta)[1]
            for sign in (-1, 1):
                p.line(
                    x + h - 0.34,
                    y - z - 0.34 * sign,
                    x + h + 0.34,
                    y - z + 0.34 * sign,
                    "#0045cc",
                    0.18,
                )
            for xx, zz, color in TAGS:
                dot(p, x + xx, y - zz, RADIUS, color)
        p.txt(13, 151, "01     파란 선이 교차하는 점의 의미", 3.85, INK, True)
        p.txt(
            13,
            159,
            "왼쪽 각도는 손잡이를 돌린 각도입니다. 오른쪽은 방울이 벽을 따라간 각도입니다. 교점은 이 두 값으로 정한 위치입니다.",
            3.0,
            INK,
        )
        p.txt(
            13,
            165,
            "T5와 T8을 비교하세요. 두 손잡이 모두 30°입니다. T5는 방울이 곧장 내려오고 T8은 벽에 붙어 정지한 경우입니다.",
            3.0,
            INK,
        )
        p.line(13, 172, 197, 172, PALE, 0.2)
        p.txt(13, 180, "02     판과 표적을 정면에서 보기", 3.85, INK, True)
        x, y = 39, 220
        for sign in (-1, 1):
            p.line(x, y, x + 13 * sign, y - 22.51666, BLUE, 0.54)
        p.line(x - 13, y - 22.51666, x + 13, y - 22.51666, PALE, 0.25)
        p.line(x, y, x, y - 19, GREY, 0.12)
        p.line(x, y - 19, x + 6.75, y - 19, GREY, 0.12)
        dot(p, x + 6.75, y - 19, 1, ACCENT)
        p.txt(39, 192, "반사면 한 변 26 mm", 2.9, BLUE, True, "center")
        p.txt(
            65, 193, "주황색 점은 카메라 렌즈를 놓을 자리의 정면 투영입니다.", 3.15, INK
        )
        p.txt(65, 201, "가로로 6.75 mm, 꼭짓점 위 19 mm입니다.", 3.18, ACCENT, True)
        p.txt(65, 209, "렌즈에서 판 앞끝까지 46 mm, 표적까지 208 mm입니다.", 3.11, INK)
        p.txt(65, 217, "파란 × 여섯 개와 색점 24개가 함께 나오게 찍습니다.", 3.11, INK)
        p.txt(13, 231, "03     위에서 본 길이", 3.85, INK, True)
        p.txt(
            13,
            238,
            "렌즈는 왼쪽 끝에서 46 mm 더 왼쪽에 놓습니다. 두 판은 늘 나란한 길이 방향을 유지합니다.",
            3.02,
            GREY,
        )
        p.line(17, 251, 177, 251, BLUE, 0.68)
        p.line(179, 245, 179, 256, ACCENT, 0.35)
        for i in range(0, 161, 10):
            p.line(17 + i, 247, 17 + i, 252, BLUE, 0.19)
            if i % 40 == 0:
                p.txt(17 + i, 256.5, str(i), 2.87, GREY, False, "center")
        p.txt(182, 250, "표적", 2.85, ACCENT, True)
        p.txt(
            13,
            268,
            "실내 확산광에서 촬영하고 스마트폰과 판이 닿지 않게 고정하세요. 판의 절단면과 모서리는 감싸세요.",
            2.97,
            INK,
        )
        p.footer(
            "평면 표적 전용     /     실제 방울의 반짝임은 교점 위치를 대신할 수 없습니다."
        )


if __name__ == "__main__":
    probes()
