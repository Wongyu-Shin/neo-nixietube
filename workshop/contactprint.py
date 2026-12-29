"""Calibration, an independent specimen log and a paired slide comparison."""

from matplotlib.patches import Circle
from cad.print_page import sheet, INK, ACCENT, GREY
from . import PLANS

PALE = "#ced8da"
TEAL = "#11676b"


def line(p, y, text):
    p.txt(13, y, text, 3.12, GREY)
    p.line(13, y + 5, 197, y + 5, PALE, 0.18)


def meter():
    with sheet(PLANS / "contact-meter.pdf", "맨유리 시험 · 두 채널 교정") as p:
        p.heading(
            "02 A   /   집에서 확인할 것",
            "전하를 넣고 다시 읽기",
            "합금과 유리 없이 합니다. 같은 회로를 두 개 두고 위와 아래 채널을 따로 확인합니다.",
        )
        p.txt(13, 44, "01     한 채널의 회로", 4.1, INK, True)
        p.txt(197, 44, "두 채널 기준점 공통  /  직류 결합", 3.05, TEAL, True, "right")
        p.box(13, 51, 184, 51, "#f5f7f7", PALE)
        p.txt(18, 62, "교정 입력", 3.05, INK, True)
        p.txt(18, 77, "±100 mV 변화", 2.8, GREY)
        p.line(20, 69, 51, 69, ACCENT, 0.45)
        for x in (51, 53):
            p.line(x, 65, x, 73, INK, 0.55)
        p.txt(52, 59, "교정용 1 nF", 3.05, ACCENT, True, "center")
        p.line(53, 69, 171, 69, TEAL, 0.45)
        p.line(91, 69, 91, 61, TEAL, 0.45)
        p.txt(91, 57, "감지 전극 단자", 3.15, TEAL, True, "center")
        p.txt(150, 61, "계측기 입력", 3.1, INK, True, "center")
        p.txt(71, 81, "1 nF", 3.15, INK, True)
        p.txt(128, 81, "10 MΩ", 3.15, INK, True)
        p.txt(177, 81, "입력 용량", 2.9, INK, True)
        for x in (91, 171):
            p.line(x, 69, x, 79, TEAL, 0.4)
            for y in (79, 81):
                p.line(x - 4, y, x + 4, y, INK, 0.55)
            p.line(x, 81, x, 91, INK, 0.4)
        p.line(123, 69, 123, 75, TEAL, 0.4)
        p.box(121.55, 75, 2.9, 10, "none", INK, 0.38)
        p.line(123, 85, 123, 91, INK, 0.4)
        for x in (91, 123, 171):
            p.ax.add_patch(Circle((x, 69), 0.95, color=TEAL))
        p.line(20, 91, 171, 91, INK, 0.4)
        p.txt(20, 97, "저전압 신호원과 계측기가 함께 쓰는 기준점", 2.95, GREY)
        p.txt(
            13,
            111,
            "10 MΩ은 프로브를 포함한 입력의 예입니다. 같은 값의 저항을 더 달면 전체 저항이 바뀝니다.",
            3.12,
            INK,
        )
        p.txt(
            13,
            118,
            "전원을 끄고 연결합니다. 상용 전원과 연결하지 말고 계측기 보호 접지를 그대로 유지합니다.",
            3.12,
            INK,
        )
        p.txt(
            13,
            125,
            "절연된 저전압 신호원만 씁니다. 교정하지 않는 쪽과 시료 기록 중의 교정 입력은 기준점에 둡니다.",
            3.12,
            INK,
        )
        p.txt(13, 138, "02     실제 계측값", 4.1, INK, True)
        line(
            p,
            147,
            "날짜 / 장비                                          전압 한계   ±                  mV               기록 한 눈금                      mV",
        )
        line(
            p,
            158,
            "위     총용량                    nF     저항                     MΩ      교정용                    nF      전압 변화                      mV",
        )
        line(
            p,
            169,
            "아래  총용량                    nF     저항                     MΩ      교정용                    nF      전압 변화                      mV",
        )
        p.txt(13, 185, "03     한 번에 한 채널만 교정", 4.1, INK, True)
        p.txt(
            13,
            193,
            "각각 독립 기록입니다. 입력을 원래 값으로 되돌리기 전에 기록을 끝냅니다. 1 nF × 100 mV = 100 pC입니다.",
            3.14,
            GREY,
        )
        for x, text in [
            (13, "기록 이름"),
            (46, "목표 (pC)"),
            (84, "복원 (pC)"),
            (122, "다른 채널 (pC)"),
            (170, "판정"),
        ]:
            p.txt(x, 204, text, 3.08, TEAL, True)
        for i, (label, q) in enumerate(
            [("top+", "+100"), ("top-", "−100"), ("bottom+", "+100"), ("bottom-", "−100")]
        ):
            y = 214 + 10 * i
            p.txt(13, y, label, 3.05, INK, True)
            p.txt(46, y, q, 3.05)
            p.line(13, y + 5, 197, y + 5, PALE, 0.2)
        p.txt(
            13,
            257,
            "교정 판정안     입력 부호 일치, 목표와 오차 10% 이내, 다른 채널은 목표 크기의 5% 이내",
            3.2,
            ACCENT,
            True,
        )
        p.txt(
            13,
            265,
            "시간 간격은 짧은 쪽 RC의 1/20 이하로 잡고, 0 ms 앞뒤 다섯 점 이상을 포함합니다. 입력 전 기준선을 먼저 확인합니다.",
            3,
            GREY,
        )
        p.footer("neo-nixietube / fountain / contact     ·     전극 쪽 전압으로 환산한 CSV를 해석합니다.")


def specimen():
    with sheet(PLANS / "contact-specimen.pdf", "맨유리 시험 · 시료별 기록") as p:
        p.heading(
            "02 B   /   시험실 기록",
            "맨유리 한 장의 기록",
            "시료별로 한 장씩 적습니다. 합금이 있는 동안에는 시험실의 취급·회수 기준을 따릅니다. 이 판은 감압 용기가 아닙니다.",
        )
        p.txt(13, 45, "01     시료와 환경", 4.1, INK, True)
        line(
            p,
            54,
            "시료 번호                                날짜 / 담당자                                                   같은 조건의 비접촉 파일",
        )
        line(
            p,
            65,
            "합금 / 질량비                                      로트 / 산소 노출 이력                                            사용량                      g",
        )
        line(
            p,
            76,
            "유리 종류 / 제품 번호                                         접촉면 / 세정 이력                                       두께                      mm",
        )
        line(
            p,
            87,
            "형성 때   기체                    압력                 온도                산소                    수분                    유지 시간",
        )
        line(
            p,
            98,
            "이탈 때   기체                    압력                 온도                산소                    수분                    유지 시간",
        )
        p.txt(13, 112, "02     같은 위치로 돌아왔는지 확인", 4.1, INK, True)
        for j, title in enumerate(["위 전극  /  바깥쪽", "아래 전극  /  바깥쪽"]):
            x = 34 + j * 46
            p.ax.add_patch(Circle((x, 135), 12.5, fill=False, linewidth=0.85))
            p.ax.add_patch(Circle((x, 135), 4.5, edgecolor=ACCENT, fill=False, linewidth=0.85))
            p.txt(x, 154, title, 2.9, INK, True, "center")
        p.txt(109, 123, "실물 크기     외경 25 mm / 두 구멍 모두 9 mm", 3.15, TEAL, True)
        p.txt(109, 132, "기준 유리 두 장은 각각 3.3 mm입니다.", 3.08)
        p.txt(109, 140, "합금 1.00 g / 시작과 끝의 틈 2 mm", 3.08)
        p.txt(109, 148, "위 접촉 지름 5 mm / 아래 정지각 142°", 3.08)
        line(
            p,
            166,
            "실제 노출 면적              mm²    잔사 면적             mm²    이탈 시간             ms     판독 지연              ms",
        )
        line(
            p,
            177,
            "전후 틈                         mm     아래 최대 변화                 mm²     파편 / 번짐                              영상 파일",
        )
        p.txt(13, 192, "03     전하와 별도 검증", 4.1, INK, True)
        line(
            p,
            201,
            "전압 파일                                      교정 통과 여부                    전극 조건                  대조군 잔차                  pC",
        )
        line(
            p,
            212,
            "유리 전하                         pC    합금 전하                       pC      합계                         pC    밀도                    µC/m²",
        )
        line(
            p,
            223,
            "첫 판독 이후                 ms에서                   pC                         ms에서                  pC        힘 신호                      µN",
        )
        line(p, 234, "광학 기록 / 암전 대조 / 동기 오차")
        p.txt(13, 249, "중단하거나 분리할 기록", 3.4, ACCENT, True)
        p.txt(
            13,
            257,
            "아래 접점 변화, 금속 잔사, 잘린 파형, 다른 시작·종료 위치가 있으면 표준 환산에서 뺍니다. 제외 사유와 파일은 남깁니다.",
            2.94,
        )
        p.txt(
            13,
            265,
            "온도·압력·산소·수분은 단위와 검출 한계도 적습니다. 같은 유리에서 반복한 횟수와 독립된 유리의 수를 나누어 기록합니다.",
            2.94,
        )
        p.footer("neo-nixietube / fountain / contact     ·     출력 후 위쪽 50 mm 선으로 크기 확인")


def pairs():
    with sheet(PLANS / "contact-pairs.pdf", "첫 접촉 · 슬라이드 세 쌍 비교") as p:
        p.heading(
            "02 F   /   시험실용     ·     대조와 접촉",
            "유리 여섯 장으로 한 조건 비교하기",
            "새 유리 두 장이 한 쌍입니다. 하나는 닿기 직전에 멈추고 다른 하나는 한 번만 닿습니다. 세 쌍의 측정 순서를 섞습니다.",
        )
        p.txt(13, 44, "01     여섯 장에서 같게 유지할 조건", 4.03, INK, True)
        line(
            p,
            53,
            "날짜 / 장소                                     조건 번호                         실험자                             전하 상자 / 계측기",
        )
        line(
            p,
            64,
            "유리 번호 / 로트                                        면 방향                           무코팅 확인 근거 / 세척·건조 이력",
        )
        line(
            p,
            75,
            "합금 조성 / 로트                                         놓은 환경 / 노출 시간                                       접촉 시간               s",
        )
        line(
            p,
            86,
            "분리 환경 / 기압                                  온도                  °C         습도                 %                  산소 농도 / 단위",
        )
        line(
            p,
            97,
            "시료 고정 / 이탈 방향                                         영상 배율                          공통 지연 목표                   s",
        )
        p.txt(13, 110, "02     먼저 접촉면을 확인합니다", 4.03, INK, True)
        p.txt(
            13,
            118,
            "시료에서 금속이 보이면 상자로 옮기지 않습니다. 이 줄도 남기고 사진과 제외 사유를 기록합니다.",
            3.05,
            GREY,
        )
        labels = [
            (13, "짝"),
            (25, "동작"),
            (47, "유리 번호"),
            (77, "순서"),
            (95, "노출 mm²"),
            (125, "잔사"),
            (146, "지연 s"),
            (170, "영상 번호"),
        ]
        for x, t in labels:
            p.txt(x, 128, t, 2.95, TEAL, True)
        for i in range(6):
            y = 137 + i * 9
            p.txt(13, y, str(i // 2 + 1), 3.12, INK, True)
            p.txt(25, y, "접촉" if i % 2 else "대조", 3.0, INK)
            if not i % 2:
                p.txt(100, y, "—", 3.15, GREY)
            p.line(13, y + 4, 197, y + 4, PALE if not i % 2 else GREY, 0.17)
        p.txt(13, 196, "03     한 쌍마다 배선표에 여섯 줄을 적고 계산기로 옮깁니다", 4.03, INK, True)
        p.txt(
            13,
            204,
            "지연은 분리 완료부터 상자 안쪽 전압을 읽는 시점까지입니다. 대조는 가장 가까이 갔다 돌아선 때부터 잽니다.",
            2.97,
            GREY,
        )
        for x, t in [
            (13, "짝"),
            (25, "전압 파일"),
            (63, "대조 변화 pC"),
            (103, "보정 후 pC"),
            (137, "구별 기준 pC"),
            (175, "보류 이유"),
        ]:
            p.txt(x, 214, t, 2.9, TEAL, True)
        for i in range(3):
            y = 223 + i * 9
            p.txt(13, y, str(i + 1), 3.1, INK, True)
            p.line(13, y + 4, 197, y + 4, PALE, 0.2)
        p.txt(
            13,
            254,
            "순전하 차이 = (시료 후 − 전) − (대조 후 − 전)     ·     pC로 환산한 뒤 계산합니다.",
            3.2,
            ACCENT,
            True,
        )
        p.txt(
            13,
            262,
            "부호가 다르거나 판독이 보류되면 평균을 내지 않습니다. 대조와 지연, 잔사, 습도를 다시 확인합니다.",
            3.05,
            INK,
        )
        p.txt(
            13,
            269,
            "같은 부호가 세 번 보여도 독립 재현과 광학 확인이 필요합니다. 전하 상자는 분리 순간의 전하를 측정하지 않습니다.",
            2.96,
            INK,
        )
        p.footer(
            "보호·회수 설비가 있는 시험실에서만 사용합니다. 집에서는 합금 없이 마른 종이로 순서만 확인합니다."
        )


if __name__ == "__main__":
    meter()
    specimen()
    pairs()
