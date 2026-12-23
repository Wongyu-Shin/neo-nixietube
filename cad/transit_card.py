"""Two A4 contact sheets. Alloy silhouettes projected onto the front glass plane."""

import json
import os

import numpy as np
from scipy.spatial import ConvexHull
from shapely.geometry import Polygon

from sim.transit_run import BIN, WEB, LAB
from sim.transit_report import slope
from .print_page import sheet, INK, GREY, ACCENT

COLUMNS = 6
COUNT = 48


def anchor(i):
    return 30 + 30 * (i % COLUMNS), 60 + 24 * (i // COLUMNS)


def silhouette(profile):
    """Perspective of a surface of revolution. Profile is in mm."""
    a = np.linspace(0, np.pi, 151)
    r, z = profile.T
    x = r[:, None] * np.sin(a)
    y = z[:, None] - 4.5
    d = 7.0 + r[:, None] * np.cos(a)
    h = np.hypot(x, y)
    s = 146.0 * slope(h, d) / np.maximum(1.0e-12, h)
    points = np.c_[(x * s).ravel(), (-y * s).ravel()]
    cloud = np.vstack((points, points * [-1, 1]))
    hull = ConvexHull(cloud)
    return Polygon(cloud[hull.vertices])


def build():
    data = json.loads((WEB / "transit-poses.json").read_text())
    series = np.fromfile(BIN / "transit.bin", "<f4").astype(float).reshape(-1, 241, 2)
    for tag, label, hz in (("held", "고정", 10), ("free", "자유", 25)):
        path = LAB / ("metal-transit-" + tag + ".pdf")
        grid = np.array(data[tag]["series"])[:, 0]
        frames, series = series[: len(grid)], series[len(grid) :]
        with sheet(path, "4 mm 합금 · 표면 " + label + "의 투영 시험") as p:
            p.heading(
                "EGaIn     /     카메라 점검표     /     표면 " + label,
                "검은 윤곽으로 세 눈금을 확인하기",
                "A4 · 배율 100% · 페이지 맞춤 끔     |     오른쪽 검사선이 50 mm인지 실제 자로 먼저 확인합니다.",
            )
            p.txt(
                13,
                43,
                f"왼쪽부터 한 줄에 6장   /   {hz} fps   /   간격 {1000 // hz} ms   /   위에서 아래로 이어집니다.",
                3.45,
                INK,
                True,
            )
            for i in range(COUNT):
                x, y = anchor(i)
                ms = 1000 * i / hz
                j = int(np.searchsorted(grid, ms, side="right"))
                f = (ms - grid[j - 1]) / (grid[j] - grid[j - 1])
                profile = frames[j - 1] * (1 - f) + frames[j] * f
                g = silhouette(profile)
                p.box(x - 14.3, y - 10.8, 28.6, 22, line="#c3cdd4", lw=0.12)
                p.polygon(g, x, y, "#11181c")
                for side in (-1, 1):
                    for offset in (-4.5, 0, 4.5):
                        p.line(
                            x + side * 4.25,
                            y + offset,
                            x + side * 6,
                            y + offset,
                            INK,
                            0.12,
                        )
                    p.line(x, y + side * 5.8, x, y + side * 7.0, ACCENT, 0.15)
                p.txt(
                    x,
                    y + 8.85,
                    f"{i:02d}    ·    {ms:.0f} ms",
                    2.55,
                    GREY,
                    False,
                    "center",
                )
            p.txt(
                13,
                249,
                "한 칸을 화면 가득 찍습니다. 옆 두 줄 사이가 앞 유리에서 9 mm이고, 짧은 주황 표시가 수직 중심선입니다.",
                3.2,
                INK,
            )
            p.txt(
                13,
                256,
                "카메라 거리 입력은 155 mm로 둡니다. 이 종이는 해당 거리에서 앞 유리에 투영되는 외곽선을 평면에 옮겼습니다.",
                3.2,
                INK,
            )
            p.txt(
                13,
                263,
                "각 칸의 숫자는 프레임 번호와 계산 시각입니다. 사진을 넘기는 시간 대신 인쇄한 시각을 사용하세요.",
                3.2,
                INK,
            )
            p.footer(
                "인쇄와 판독 점검용    /    표면 반사·윤곽의 움푹한 부분·기포는 포함하지 않습니다."
            )
        print(path.name, COUNT, hz)


if __name__ == "__main__":
    # Make the variable font's last-modified field reproducible.
    os.environ.setdefault("SOURCE_DATE_EPOCH", "1767225600")
    build()
