"""Full-scale optical gauge. Nothing in these drawings carries pressure."""

from cad.print_page import sheet, GREY, INK, ACCENT
from . import PLANS
from .sheets import disk, scale, LIGHT
from .poleflow import COIL


def gauge():
    with sheet(PLANS / "lateral.pdf", "02 / 수평 힘의 판독") as p:
        p.heading(
            "02  /  바닥 코일  ·  실 두 가닥",
            "고리의 중앙을 옆에서 보기",
            "A4 실제 크기 100%  /  단위 mm  /  유리·합금·감압 없이 대기에서 쓰는 시험 도안입니다.",
        )
        scale(p, 193, 44)
        p.txt(13, 45, "위에서 본 방향   ·   1 대 1", 3.9, INK, True)
        x, y = 52, 84
        for a, b, tag in [(1, 0, "동"), (-1, 0, "서"), (0, 1, "북"), (0, -1, "남")]:
            h, k = x + a * COIL.offset, y - b * COIL.offset
            disk(p, h, k, 8.5, INK, "#f9e8ce")
            disk(p, h, k, 4.75, GREY)
            p.txt(x + 26 * a, y - 26 * b, tag, 3.25, INK, True, "center")
        p.box(x - 1.775, y - 7.275, 3.55, 14.55, line=ACCENT, lw=0.32)
        for j in [-1, 1]:
            disk(p, x, y + 4.5 * j, 0.55, INK, INK)
            p.box(x + 5 * j - 1.8, y + 7.28, 3.6, 0.18, INK, INK)
        p.line(x - 5, y + 30, x + 5, y + 30, ACCENT, 0.21)
        p.txt(x, y + 36, "카메라  ·  오른쪽이 동쪽", 3.15, ACCENT, True, "center")
        p.txt(94, 48, "기존 받침에서 바꿀 부분", 3.9, INK, True)
        for j, t in enumerate(
            [
                "전원과 USB를 분리한 뒤 남쪽 코일 두 선만 바꿉니다.",
                "A는 동쪽 끝과 서쪽 끝을 그대로 연결합니다.",
                "B는 북쪽 끝과 남쪽 시작을 잇습니다.",
                "남쪽 끝은 BOUT2로 보냅니다. 두 저항은 유지합니다.",
                "한 가닥 지지대와 높이판은 빼고 별도 고정대를 씁니다.",
                "고리는 서 있게 두고 구멍이 동쪽을 보게 합니다.",
                "고리 위쪽에 실을 9 간격으로 매답니다.",
                "위 고정점도 남북 9 간격입니다. 실 두 가닥은 평행합니다.",
                "심 끝과 고리 아래 가로선 중심 거리는 12에서 시작합니다.",
                "고정대의 실 길이 기준은 위아래 매듭 사이 600입니다.",
            ]
        ):
            p.txt(94, 57 + j * 7.1, t, 3.06, GREY)
        p.line(13, 132, 197, 132, GREY, 0.18)
        p.txt(13, 141, "표식 앞면  ·  실물 크기 6세트", 3.9, INK, True)
        for j in range(6):
            x, y = 31 + (j % 3) * 29, 154 + (j // 3) * 16
            for a, b in [(-5.0, 0.0), (0.0, 0.0), (5.0, 0.0), (0.0, 5.3)]:
                p.box(x + a - 1.8, y + b - 2, 3.6, 4, line=LIGHT, lw=0.09)
                p.box(x + a - 0.175, y + b - 1.4, 0.35, 2.8, "#080808", "#080808", 0.001)
        for j, t in enumerate(
            [
                "한 세트에서 윗줄 양쪽 두 장은 고정대에,",
                "중앙 두 장은 고리 앞면과 뒷면에 한 장씩 붙입니다.",
                "고정선 중심 간격 10  /  검은 선 폭 0.35",
                "프린터 오차가 크면 실제 간격으로 환산합니다.",
                "붙인 뒤 무게와 무게중심을 다시 확인합니다.",
            ]
        ):
            p.txt(111, 146 + 7.7 * j, t, 3.08, GREY)
        p.line(13, 188, 197, 188, GREY, 0.18)
        p.txt(13, 197, "촬영 화면   ·   4배 확대", 3.9, INK, True)
        x, y = 49, 230
        p.box(x - 32, y - 14, 64, 28, line=LIGHT)
        for v in (-20, 0, 20):
            p.box(x + v - 7.2, y - 8, 14.4, 16, line=GREY)
            p.box(x + v - 0.70, y - 5.6, 1.4, 11.2, INK, INK, 0.01)
        p.line(x - 20, y + 20, x + 20, y + 20, ACCENT)
        p.txt(x, y + 26, "실제 간격 10", 3.24, ACCENT, True, "center")
        for j, t in enumerate(
            [
                "남쪽에서 세 줄을 수평으로 봅니다. 좌우 반전은 끕니다.",
                "고정 표식은 움직이는 표식과 같은 깊이에 맞춥니다.",
                "실, 고리, 표식이 어디에도 닿지 않는지 확인합니다.",
                "반복 촬영 중에 초점·노출·배율을 바꾸지 않습니다.",
                "별도 표시등 영상과 시각을 맞출 수 없다면 판정을 보류합니다.",
                "첫 점등 직전과 점등 시작 0.50초 뒤를 비교합니다.",
                "꺼질 때까지는 약 0.20초, 출력은 최대 약 0.25초입니다.",
                "독립 차단과 전류 측정이 안 되면 무전원 시험만 합니다.",
            ]
        ):
            p.txt(94, 205 + j * 8.25, t, 3.05, GREY)
        p.footer("실·표식용 종이는 지지 구조나 절연재가 아닙니다. 5 V 제한 시험 회로에만 적용합니다.")


def log():
    with sheet(PLANS / "lateral-log.pdf", "02 / 수평 변위 기록") as p:
        p.heading(
            "02  /  실 두 가닥  ·  기록",
            "통전 순서와 고리의 이동",
            "도면 lateral.pdf 기준  /  오른쪽 이동은 +, 왼쪽은 −  /  순서를 바꾸되 아래 칸에는 기재된 조건대로 기록합니다.",
        )
        for j, t in enumerate(
            [
                "시각                   시편                         심과 아래 가로선 거리                mm          고리 질량               g",
                "실 길이                 mm       자유 진동 주기               s       한 주기 뒤 진폭 비                 고리 저항                Ω",
                "고정선 사이                mm        사진에서                px        영상 속도               fps        위치 오차 합              mm",
                "단계  1 / 2       전원                 V       A·B 전류 실효값               /              A       전후 온도               /               °C",
                "단독 구동과 양방향의 전류 제한, 오류, 조기 종료, 공기 흐름, 원점 복귀 상태를 아래에 기록합니다.",
            ]
        ):
            p.txt(13, 48 + 11.5 * j, t, 3.07, GREY)
            p.line(13, 53 + 11.5 * j, 197, 53 + 11.5 * j, LIGHT, 0.14)
        p.txt(13, 116, "0.50초 뒤의 이동  ·  mm", 3.9, INK, True)
        for j in range(10):
            for i, tag in enumerate(
                ["회", "f 닫음", "f 열림", "r 닫음", "r 열림", "전원 끔", "a 단독", "b 단독"]
            ):
                x, y = 13 + 23 * i, 124 + 10 * j
                p.box(x, y, 23, 10, LIGHT if not j else "none", GREY, 0.14)
                if not i or not j:
                    p.txt(x + 11.5, y + 5, tag if not j else str(j), 3.13, INK, True, "center")
        for i, t in enumerate(
            [
                "고리를 열 때는 전원을 분리하고 접점만 열어 무게·형상이 달라지지 않도록 합니다. 완전히 멎을 때까지 기다립니다.",
                "a와 b는 각각 한 쌍만 켭니다. s는 작은 힘이 남으므로 대조 칸에 넣지 않습니다. 전원 끔에도 같은 간격으로 잽니다.",
                "닫음에서 열림을 뺍니다. f는 왼쪽, r은 오른쪽인지 확인합니다. 위치 오차와 대조군 흔들림이 더 크면 보류합니다.",
                "분석에서 뺀 회차와 이유",
            ]
        ):
            p.txt(13, 235 + 9 * i, t, 3.1, GREY)
        p.line(13, 272, 197, 272, LIGHT, 0.15)
        p.footer(
            "순서를 바꾸면 수평 힘의 부호가 바뀌는지 확인하는 시험입니다. 용기나 액체의 성능을 판정하지 않습니다."
        )


if __name__ == "__main__":
    gauge()
    log()
