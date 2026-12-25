"""Envelope for a paper roll. The three exported parts carry no energized
components, wiring, pressure or real glass. Dimensions in millimetres.
"""

from math import pi
import json
import cadquery as cq
import trimesh
from . import DATA, PLANS, save
from .stack import export
from .wire import standard
from .sheets import disk, scale, LIGHT
from cad.print_page import sheet, INK, GREY, ACCENT

R, GLASS, NECK = 9.0, 11.0, 11.6
BOTTOM, RIM, TOP = -14.0, 18.3, 55.0
LOWER, UPPER = 9.0, 44.0
OUTER = 34.0

# Travel along the lower surface toward the rim, then up and inward.
# One solid ring reserves the space of the proposal, including both flanges.
# No grooves, retaining clamps or feedthroughs for real operation.
PROFILES = dict(
    base=[
        (0, BOTTOM),
        (28.7, BOTTOM),
        (29.2, -13.5),
        (29.2, -11.5),
        (29.4, -11.25),
        (30.2, -11.1),
        (33.5, -7.8),
        (33.84, -7.24),
        (34, -6.55),
        (34, 1.3),
        (33.91, 1.64),
        (33.65, 1.85),
        (33.15, 1.9),
        (33.15, 3),
        (30, 3),
        (30, 4.8),
        (29.8, 5),
        (21.7, 5),
        (21.7, 12.6),
        (21.4, 12.9),
        (NECK, 12.9),
        (NECK, -2),
        (0, -2),
    ],
    lid=[
        (30.35, 3),
        (33.24, 3),
        (33.71, 3.08),
        (33.94, 3.34),
        (34, 3.74),
        (34, 11.63),
        (33.88, 12.12),
        (33.6, 12.60),
        (28.5, 17.7),
        (27.9, 18.08),
        (27.16, RIM),
        (12.05, RIM),
        (NECK, 17.85),
        (NECK, 17.32),
        (23.75, 17.32),
        (23.75, 5.4),
        (30.35, 5.4),
    ],
    spacer=[
        (11.55, 12.9),
        (23.15, 12.9),
        (23.15, 17.1),
        (11.55, 17.1),
    ],
)


def contents():
    # z=0 is the inner bottom. Cylinder plus two hemispheres.
    void = pi * R**2 * (UPPER - LOWER + 4 * R / 3) / 1000
    metal = pi * R**2 * (21 - LOWER + 2 * R / 3) / 1000
    return dict(total=void, metal=metal, gas=void - metal)


def drawing():
    with sheet(PLANS / "pod.pdf", "02 / 눈높이와 비례를 확인하는 종이 모형") as p:
        p.heading(
            "02   /   외관  ·  종이 한 장",
            "탁자 위에서 얼마나 보일까",
            "A4 실제 크기 100%   /   가로와 세로 검사선이 모두 50 mm인지 확인합니다. 단위는 mm입니다.",
        )
        # Stand, with its long dimension along the sheet.
        left, y = 13, 43
        p.box(left, y, RIM - BOTTOM, 2 * pi * OUTER + 7)
        p.box(left, y + 2 * pi * OUTER, RIM - BOTTOM, 7, LIGHT)
        p.line(left + 4, y, left + 4, y + 2 * pi * OUTER, GREY, 0.18)
        p.line(left + 16.4, y, left + 16.4, y + 2 * pi * OUTER, ACCENT, 0.24)
        p.txt(left + 16, y + 2 * pi * OUTER + 3.5, "겹침 7", 2.7, INK, True, "center")
        p.txt(left + 24, y + 8, "위", 2.9, INK, True, "center")
        p.txt(left + 8, y + 8, "아래", 2.8, INK, False, "center")
        # Open vertical roll. Its lowest 12 mm stands on the paper desk.
        u, v, width = 53, 47, 2 * pi * GLASS
        p.box(u, v, width + 7, TOP - BOTTOM + 4)
        p.box(u + width, v, 7, TOP - BOTTOM + 4, LIGHT)
        for offset in [0, 2]:
            for j in range(18):
                p.line(
                    u + j * 4,
                    v + TOP - BOTTOM + offset,
                    u + j * 4 + 2,
                    v + TOP - BOTTOM + offset,
                    GREY,
                    0.12,
                )
        p.box(u, v + TOP - RIM, width, RIM + 2, "#d4dee0", GREY, 0.15)
        for dz in [2, 4]:
            p.line(u, v + TOP - RIM + dz, u + width, v + TOP - RIM + dz, GREY, 0.14)
        p.line(u, v + TOP - 21, u + width, v + TOP - 21, GREY, 0.14)
        p.line(u, v + TOP - 19.708, u + width, v + TOP - 19.708, ACCENT, 0.2)
        p.txt(u + width / 2, v + 13, "윗끝", 3.0, GREY, True, "center")
        p.txt(u + width / 2, v + 45, "받침에 가리는 부분", 3.1, INK, True, "center")
        p.txt(u + width / 2, v + 63, "다리 12, 14, 16 중 선택", 3.0, GREY, False, "center")
        p.txt(u + width + 3.5, v + 8, "겹침", 2.5, GREY, False, "center")
        scale(p, 193, 50)
        p.txt(135, 50, "지름 22  ·  길이 57", 3.55, INK, True)
        for j, t in enumerate(
            [
                "선 사이 폭은 실제 크기입니다.",
                "회색은 같은 양을 평평하게",
                "펼쳤을 때의 높이입니다.",
                "주황색은 계산한 유리벽의",
                "접촉선으로 테두리 위로",
                "약 1.4 mm만 보입니다.",
            ]
        ):
            p.txt(135, 61 + 7.3 * j, t, 3.03, GREY)
        cx, cy = 91, 162
        disk(p, cx, cy, OUTER, INK)
        disk(p, cx, cy, NECK, INK)
        p.line(cx + NECK, cy, cx + OUTER, cy, ACCENT, 0.16)
        p.txt(cx, cy - 22, "지름 68", 3.05, INK, True, "center")
        p.txt(cx, cy + 23, "구멍 23.2", 3.05, GREY, False, "center")
        p.txt(133, 134, "세 부분을 연결합니다", 3.68, INK, True)
        for j, t in enumerate(
            [
                "긴 띠의 양 끝을 7 겹쳐",
                "테이프로 붙입니다.",
                "원판은 주황선을 따라 열고",
                "안쪽 원을 오린 뒤 닫습니다.",
                "긴 띠 윗면에 원판을 얹고",
                "작은 테이프로 고정합니다.",
                "사각형도 7 겹쳐 말고 세웁니다.",
                "윗 점선에서 자르면 기본형입니다.",
            ]
        ):
            p.txt(133, 144 + 7.08 * j, t, 3.09, GREY)
        p.line(53, 207, 197, 207, GREY, 0.15)
        p.txt(53, 217, "앉은 자리에서 주황선이 가려지는지 확인합니다", 4.05, INK, True)
        for j, t in enumerate(
            [
                "유리와 전원 없이 높이와 폭을 살피는 열린 모형입니다. 받침의 경사와 유리의 둥근 끝,",
                "굴절은 생략했습니다. 종이의 두께와 이음부에 따라 지름이 조금 달라집니다.",
                "다리를 16, 14, 12 순으로 줄이면 2씩 낮아집니다. 출력한 받침에서는 다리를 전부 자릅니다.",
                "기본 높이 69    /    받침 32.3    /    노출 36.7    /    원통을 4 올리면 노출 40.7",
            ]
        ):
            p.txt(53, 229 + 8.6 * j, t, 3.18, GREY)
        p.footer("비례 확인 전용   /   유리나 액체 금속을 넣거나 밀폐·감압·통전하지 마세요.")


def build():
    parts = []
    for name, profile in PROFILES.items():
        solid = cq.Workplane("XZ").polyline(profile).close().revolve(360, (0, 0), (0, 1)).val()
        assert solid.isValid()
        parts.append((name, solid))
        if name == "lid":
            solid = solid.rotate((0, 0, 0), (1, 0, 0), 180)
        solid = solid.translate((0, 0, -solid.BoundingBox().zmin))
        loc = PLANS / ("pod-" + name + ".stl")
        cq.exporters.export(solid, str(loc), tolerance=0.012, angularTolerance=0.07)
        v = trimesh.load(loc)
        assert v.is_watertight and v.is_volume and abs(v.volume / solid.Volume() - 1) < 0.001
    check = export("pod", parts)
    disc = cq.Workplane("XY").circle(11.25).extrude(2).val()
    filename = PLANS / "pod-lift.stl"
    cq.exporters.export(disc, str(filename), tolerance=0.012, angularTolerance=0.07)
    trial = trimesh.load(filename)
    assert trial.is_volume and abs(trial.volume / disc.Volume() - 1) < 0.001
    # Only an open paper cylinder on the seat. Check both bottom and openings.
    roll = (
        cq.Workplane("XY")
        .circle(GLASS)
        .circle(GLASS - 0.15)
        .extrude(TOP + 2)
        .val()
        .translate((0, 0, -2))
    )
    fits = []
    for n in range(3):
        kit = parts + [(f"lift-{i}", disc.translate((0, 0, 2 * i - 2))) for i in range(n)]
        for _, s in kit:
            assert s.intersect(roll.translate((0, 0, 2 * n))).Volume() < 1e-6
        if n:
            fits.append(export(f"pod-{2 * n}", kit))
    data = json.loads((DATA / "induction.json").read_text())
    coil = data["coil"]
    inner, low = coil["inner"], coil["top"] - coil["pitch"] * coil["turns"]
    assert inner > 11.55 and inner + coil["pitch"] * coil["layers"] < 23.15
    assert low > 12.9 and coil["top"] < 17.1
    record = dict(
        profiles=PROFILES,
        raised=fits,
        check=check,
        space=contents(),
        top=TOP,
        lower=LOWER,
        upper=UPPER,
        rim=RIM,
        foot=BOTTOM,
        wall=data["rest"][-1] - RIM,
    )
    save("pod", standard(record))
    print(check, record["space"], record["wall"])
    drawing()


if __name__ == "__main__":
    build()
