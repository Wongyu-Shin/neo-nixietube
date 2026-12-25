"""Additional work for the removable front anode including optical cost."""

import ctypes as ct
from pathlib import Path
import sys
import numpy as np
from . import save, PLANS
from .compare import engine, probe, views
from .choose import sample
from .form import wind
from .frame import hairpin
from .cell import ORDER, solids, metal
from .stack import box, export, design, sweep
from .wire import active, geometry, standard
from .sheets import INK, GREY, ACCENT, LIGHT, trace, peg, sheet, disk


def show(folder):
    # Keep the window datum fixed in both trials. This isolates the effect
    # of the frame wire rather than moving the observation aperture with it.
    n = 1536
    sel = []
    for row in design()["rows"]:
        sel.append((None, None, None, np.asarray(row["ink"]), np.asarray(row["wire"])))
    target = engine(folder)
    angles = views(0.5)
    dep = np.arange(10) * 1.5
    r = probe(target, sel, ORDER, angles, n, dep)
    rays = np.array([sample(x[3], n) for x in sel])
    slope = np.ascontiguousarray(np.tan(np.deg2rad(angles)))
    order = np.array(ORDER, np.int32)
    path = Path(folder) / "recheck.so"
    frame = ct.CDLL(str(path.resolve())).frame
    frame.argtypes = [ct.c_int] * 3 + [ct.c_void_p] * 6
    frame.restype = None
    scores = []
    baseline = (r >= 0.2**2).mean(axis=-1)
    for w, h in [(11.6, 16.6), (13.6, 17.7), (14.6, 18.7)]:
        rim = np.ascontiguousarray(active(geometry(hairpin(w, h))[0]))
        adjusted = r.copy()
        frame(
            n, len(slope), len(rim), *[x.ctypes.data for x in [rim, rays, order, slope, dep, adjusted]]
        )
        a = (adjusted >= 0.2**2).mean(axis=-1)
        scores.append(
            dict(
                w=w,
                h=h,
                front=baseline[len(angles) // 2] - a[len(angles) // 2],
                delta=(baseline - a).max(),
                min0=baseline.min(),
                min1=a.min(),
                affected=int((baseline > a).sum()),
            )
        )
    return scores


def guide(s):
    with sheet(PLANS / "guard.pdf", "보조 양극") as p:
        p.heading(
            "01   /   적층형  ·  선택 사항",
            "3 앞에 더하는 테두리 선",
            "열 장을 무전원으로 조립한 뒤 비교합니다. 0.4 mm 선을 지름 3 mm 핀 두 개로 굽힙니다.",
        )
        x, y = 59, 95
        p.txt(14, 46, "1  /  실물 크기", 3.35, INK, True)
        p.box(x - 37.5, y + 20, 75, 25, fill="#f4f7f8", line=LIGHT)
        trace(p, x, y, s["points"])
        for j, q in enumerate(s["bends"]):
            peg(p, x + q["pin"][0], y - q["pin"][1], j + 1)
        disk(p, x - 14.6, y + 54, 0.7, INK, INK)
        p.txt(21.5, 157, "검은 점에서 출발", 3.0, GREY)
        p.txt(107, 46, "2  /  앞에서 본 겹침", 3.35, INK, True)
        x = 149
        p.box(x - 37.5, y + 20, 75, 25, fill="#f4f7f8", line=LIGHT)
        trace(p, x, y, s["points"], ACCENT)
        trace(p, x, y, geometry(metal(3))[0], INK)
        p.txt(111.5, 157, "주황  ·  테두리       검정  ·  3", 3.0, GREY)
        for j, (title, words) in enumerate(
            [
                (
                    f"선 길이 {s['length']:.2f} mm",
                    "왼쪽의 긴 끝이 단자입니다. 두 모서리 모두 직각으로 굽히고 판 위에 놓아 복원각을 확인합니다.",
                ),
                (
                    "한 층 추가",
                    "3 앞의 아랫줄 유리 위에 테두리를 올리고 같은 슬라이드 한 장으로 덮습니다. 끝 간격은 29.2 mm입니다.",
                ),
                (
                    "평행한 두 다리",
                    "좌우로 밀리지 않게 양쪽 끝을 받칩니다. 다른 단자에 닿지 않는지 아래에서 보고, 무게로 흔들리지 않는지 확인합니다.",
                ),
                (
                    "비교",
                    "정면과 좌우에서 같은 위치로 사진을 찍어 3의 아랫단과 위쪽 획이 가려지는지 확인합니다.",
                ),
            ]
        ):
            p.txt(14, 177 + 23 * j, title, 3.45, INK, True)
            p.txt(14, 185 + 23 * j, words, 3.0, GREY)
        p.footer(
            "무전원 조립용입니다. 유리판은 위치를 맞추는 지지대입니다. 감압이나 전원 연결을 하지 마세요."
        )


def backguide(s):
    with sheet(PLANS / "twin.pdf", "앞뒤 테두리") as p:
        p.heading(
            "01   /   적층형  ·  양쪽 보강",
            "한 도안으로 앞뒤 두 장",
            "같은 본으로 두 개를 만듭니다. 뒤쪽 하나는 종이 면 안에서 180도로 돌리고, 긴 끝이 위를 향하게 둡니다.",
        )
        for i, x in enumerate((56, 149)):
            sign = 1 - 2 * i
            y = 107
            p.txt(x - 36, 44, ["앞   /   3 앞에 둡니다", "뒤   /   6 뒤에 둡니다"][i], 3.55, INK, True)
            p.box(x - 37.5, y + sign * 32.5 - 12.5, 75, 25, fill="#e2eef1", line=LIGHT)
            trace(p, x, y, s["points"] * sign, ACCENT)
            disk(p, x - 14.6 * sign, y + 54 * sign, 0.65, INK, INK)
            for j, q in enumerate(s["bends"]):
                peg(p, x + sign * q["pin"][0], y - sign * q["pin"][1], j + 1)
        p.txt(
            14,
            174,
            "검정  ·  긴 단자       /       하늘색  ·  유리 위치       /       세로선 중심 간격 29.2 mm",
            3.16,
            GREY,
        )
        for j, (title, words) in enumerate(
            [
                (
                    "받침을 평행하게",
                    "아랫줄 맨 밑의 1.5 mm 받침을 두 장 겹칩니다. 윗줄은 맨 뒤의 6 뒤에 들어갈 자리를 비웁니다.",
                ),
                (
                    "뒤에서부터",
                    "윗줄 덮개 한 장 → 뒤 테두리 → 윗줄 유리 → 6 → 윗줄 유리 순서입니다. 아래쪽은 숫자 열 장을 올립니다.",
                ),
                (
                    "마지막 앞 테두리",
                    "3 앞 아랫줄 유리 → 앞 테두리 → 아랫줄 덮개 순서입니다. 전극 12개의 모든 조합 66쌍이 서로 절연돼야 합니다.",
                ),
            ]
        ):
            p.txt(14, 190 + j * 23, title, 3.4, INK, True)
            p.txt(14, 198 + j * 23, words, 2.98, GREY)
        p.line(14, 264, 64, 264, INK, 0.3)
        p.txt(68, 265, "50 mm   /   A4 실제 크기", 3.1, ACCENT)
        p.footer(
            "무전원 조립에만 사용하세요. 1.1 mm 슬라이드는 두께를 실측하세요. 유리판에 감압이나 전원을 가하지 마세요."
        )


def build(folder):
    v = hairpin()
    p, b, L, _ = geometry(v)
    shapes = [
        *solids(),
        ("wire-anode", sweep(v, 1.5)),
        ("extra-cover", box(0, -32.5, 2.25, 75, 25, 1.1)),
    ]
    rep = export("guard", shapes)
    twin = export(
        "twin",
        [
            *shapes,
            ("wire-rear", sweep(-v, -15.0)),
            ("extra-upper", box(0, 32.5, -15.75, 75, 25, 1.1)),
            ("extra-datum", box(0, -32.5, -15.55, 75, 25, 1.5)),
        ],
    )
    assert abs(twin["gap"] - 1.1) < 1.0e-6
    moves = wind(v, steps=720)
    results = dict(points=p, bends=b, length=L, solid=rep, twin=twin, passes=moves, scores=show(folder))
    print(L, moves, rep["gap"], results["scores"])
    save("rim", standard(results))
    guide(results)
    backguide(results)


if __name__ == "__main__":
    build(Path(sys.argv[1]))
