"""A4 template for checking the dry footprint with paper only."""

from .board_cam import HOLES, BARRELS, OUT, PADS, rings, LINES, GLASS


def drawing():
    a = [
        '<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">',
        "<title>마른 기판의 종이 모형과 실물 크기 대조</title>",
        '<rect width="210" height="297" fill="white"/>',
        '<g fill="#171717" font-family="sans-serif">',
    ]

    def text(x, y, body, fs=3.8):
        a.append(f'<text x="{x}" y="{y}" font-size="{fs}">{body}</text>')

    def square(s, color="black"):
        a.append(
            f'<rect x="{-s / 2}" y="{-s / 2}" width="{s}" height="{s}" stroke="{color}" stroke-width=".16" fill="none"/>'
        )

    def disk(x, y, r, c):
        a.append(f'<circle cx="{x}" cy="{y}" r="{r:.4f}" fill="{c}"/>')

    text(15, 20, "유리 밖 감지 기판     /     종이로 크기 확인", 6)
    text(
        15,
        30,
        "A4  ·  실제 크기 100%로 인쇄합니다. 이 종이는 제작용 필름이나 천공 도면으로 쓸 수 없습니다.",
        3.4,
    )
    text(
        15,
        39,
        "먼저 아래 가로선이 100 mm인지 확인하세요. 0.5 mm 이상 다르면 페이지 맞춤을 끄세요.",
    )
    a.append(
        '<path d="M15 45v6m0 -3h100m0 -3v6" fill="none" stroke="black" stroke-width=".2"/>'
    )
    text(120, 49, "100 mm")
    text(
        15, 65, "01     실물 크기  ·  유리나 금속을 꺼내지 않고 종이끼리 겹칩니다.", 4.3
    )
    for i, (x, label) in enumerate(
        [(34, "감지면"), (81, "뒤집은 면"), (128, "덮개 크기"), (175, "간격재")]
    ):
        text(x - 14, 75, label)
        a.append(f'<g transform="translate({x} 96) scale({-1 if i == 1 else 1} -1)">')
        if i < 2:
            square(30)
            for u, v in HOLES:
                disk(u, v, 1.1, "#555")
            if i == 0:
                for _, s, e in rings()[::-1]:
                    disk(0, 0, e, "#555")
                    if s:
                        disk(0, 0, s, "white")
                for u, v in BARRELS:
                    disk(u, v, 0.1, "white")
                square(GLASS, "#888")
            else:
                for p, q in LINES.values():
                    a.append(
                        f'<path d="M{p[0]} 0H{q[0]}" stroke="#333" stroke-width=".3"/>'
                    )
                for pads in PADS.values():
                    for u, v in pads:
                        disk(u, v, 0.8, "#222")
        elif i == 2:
            square(GLASS)
        else:
            disk(0, 0, 10.35, "#555")
            disk(0, 0, 8, "white")
        a.append("</g>")
    text(
        15,
        122,
        "기판은 30 mm 정사각형입니다. 22 mm 종이를 중앙에 얹으면 네 변에 4 mm씩 남습니다.",
    )
    text(
        15,
        130,
        "얇은 간격재는 지름 16.00~20.70 mm의 고리입니다. 종이 두께는 설계와 다릅니다.",
    )
    text(15, 150, "02     다섯 배 확대  ·  구멍에서 단자까지 손으로 따라갑니다.", 4.3)
    a.append('<g transform="translate(80 215) scale(5 -5)">')
    for k, s, e in rings()[::-1]:
        disk(0, 0, e, {"R": "#d9d9d9", "Q": "#121212", "I": "#888", "O": "#888"}[k])
        if s:
            disk(0, 0, s, "white")
    for x, y in BARRELS:
        disk(x, y, 0.15, "white")
        disk(x, y, 0.1, "#111")
    a.append("</g>")
    for i, line in enumerate(
        [
            "R    가운데 원판",
            "Q    진한 감지 고리",
            "G    안과 밖의 차폐 고리",
            "",
            "뒤에서 보면 좌우가 바뀝니다.",
            "Q 단자는 왼쪽 가운데입니다.",
            "R 단자는 오른쪽 가운데입니다.",
            "남은 네 곳이 G입니다.",
        ]
    ):
        text(141, 184 + i * 8, line, 3.2)
    text(
        15,
        282,
        "NXL-01   /   A1 · A2 공통 외형     0.20 및 0.30 mm 구멍과 A2의 국소 확장부는 각 제조 파일에서 확인하세요.",
        3.1,
    )
    return "\n".join(a + ["</g></svg>", ""])


if __name__ == "__main__":
    (OUT / "metal-board-paper.svg").write_text(drawing())
