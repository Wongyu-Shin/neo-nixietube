import Link from "next/link";
import { Paper, Section, Grid, Download } from "./ui";
import { Budget, Photometer, Log } from "./Bench";
export const metadata = { title: "가정 실험실" };
const toc = [
  ["rules", "작업 범위"],
  ["cost", "비용 계산기"],
  ["bench", "시편 만들기"],
  ["photo", "영상 분석기"],
  ["log", "관찰 기록지"],
];
export default function Lab() {
  return (
    <Paper
      index="03  /  WORKBENCH"
      title="가정 실험실"
      summary="숫자가 얼마나 잘 보이는지, 어느 움직임에서 빛이 나야 자연스러운지 먼저 확인하세요. 방전관 제작을 맡길 때 필요한 조건도 여기서 준비할 수 있습니다."
      sections={toc}
    >
      <Section id="rules" n="01 / 05" title="식탁 한 자리에서 할 수 있는 일">
        <div className="actions"><Link className="btn primary" href="/planar/bench">평면 숫자 판독</Link><Link href="/prism/bubble" className="btn">기포와 종이</Link><Link className="btn" href="/action-plan#flow">기포 관찰 기록</Link><Link href="/action-plan#budget" className="btn">시편별 통합 예산</Link></div>
        <p>
          처음이라면 <Link href="/action-plan">실행 계획</Link>에서 시편의 모양과 시험 순서를 먼저 확인하세요.
          여기서는 예산과 촬영 영상을 처리하고 관찰 결과를 저장합니다. 기관에서 받은 자료가 있다면 <Link href="/gallium#diagnosis">관찰한 현상으로 다음 시험을 찾거나</Link> <Link href="/gallium/oxide">표면 사진 세 장의 변화를 비교</Link>할 수 있습니다.
        </p>
        <p>
          서울의 일반 가정에서 전용 환기, 공작 기계, 가스 보관 설비를 쓰지 않는 조건을 잡았습니다. 가정용
          시편은 유리 가공, 불꽃, 가스통, 감압, 고전압과 수은을 모두 제외합니다. 예산을 늘려도 이 조건은
          유지합니다.
        </p>
        <Grid
          heads={["장소", "확인할 질문", "중단 기준"]}
          rows={[
            ["화면", "10개 숫자를 서로 구분할 수 있나", "숫자 획이 끊기거나 두 숫자가 겹쳐 보임"],
            [
              "투명 필름",
              "실물 크기에서도 순서와 위치 보정이 유효한가",
              "인쇄 축척 오류, 켜짐을 모사할 표식이 불명확",
            ],
            [<Link href="/prism/bubble#build" key="a">수동 광학</Link>,"기포나 물에서 은빛이 움직이나","불안정한 용기, 액체 누출, 주변 전기 기기 접촉 가능성"],
            ["USB 보드", "기울기가 바뀔 때만 잔광이 생기는가", "노출 핀 접촉, 케이블 당김, 이상 발열·냄새"],
            [
              "전문 시설",
              "기체가 실제로 더 낮은 전압이나 움직임으로 빛나는가",
              "무수은 이력·차폐·전류 제한·누설 시험 중 하나라도 미확인",
            ],
          ]}
        />
        <p>
          진공 유리에는 바깥 공기가 계속 힘을 가합니다. 깨질 때 파편이 흩어질 수 있어{" "}
          <a href="https://ehs.princeton.edu/laboratory-research/laboratory-equipment-and-engineering/pressure-and-vacuum-systems">
            진공용 부품과 차폐
          </a>
          가 필요합니다. 전원을 끈 회로도 축전기에 전하가 남을 수 있습니다. 보관본의 가스 치환, 가열, 점화와
          장시간 통전 절차는 가정용 안내에서 철회했습니다.
        </p>
        <p className="call">
          한 조건이라도 확인하지 못하면 해당 시편은 보류합니다. 이 선별 기준으로 소비자용 제품의 안전성이나 KC
          적합성이 입증되지는 않습니다.
        </p>
      </Section>
      <Section id="cost" n="02 / 05" title="한 번의 실패에 얼마를 쓸 것인가">
        <p>현행 설계는 <Link href="/action-plan#budget">평면 숫자·기포·물방울·프리즘 비용표</Link>에서 선택합니다. 아래 표는 이전 보드와 필름을 비교할 경우에만 씁니다.</p>
        <p>
          첫 구매 상한을 5만 원으로 제안합니다. PC와 USB-A 포트, 촬영용 기기는 보유한다고 가정했습니다. 전원
          어댑터, 인쇄 대행, USB-C 변환이나 별도 공구가 필요하면 비용에 넣으세요. 기본값은 수량 1개씩, 작업
          시간 비용은 제외했습니다.
        </p>
        <Budget />
        <p>
          2026년 12월 20일에 확인한 디바이스마트의{" "}
          <a href="https://www.devicemart.co.kr/goods/view?no=14484310">micro:bit V2</a>와{" "}
          <a href="https://www.devicemart.co.kr/goods/view?no=1061716">USB-A ↔ Micro-B 케이블</a> 부가세 포함
          표시가입니다. 배송 2,700원은 일반 배송 한 건 가정입니다. 부자재 8,000원과 예비비 15%는 계획값입니다.
          케이블 포함 여부, 재고와 결제 총액을 확인한 뒤 상한을 적용하세요.
        </p>
        <h3>유리 셀의 가격을 확정하기 전</h3>
        <p>
          <a href="https://neonsign.kr/">국내 네온 유리 가공 업체</a>가 간판을 만든다고 해서 센서용 소형 셀의
          압력 기록과 무수은 공정을 보증할 수 있는지는 알 수 없습니다. 같은 이유로{" "}
          <a href="https://ddm.startup-plus.kr/rental/equipment/18">공공 레이저 장비</a>는 교육과 재료 승인,
          니켈 가공 능력을 먼저 확인해야 합니다. 승인되지 않은 재료는 반입하지 마세요.
        </p>
        <p>
          첫 견적에서는 준비비와 반복 단가, 불량 시 비용, 시험 성적서, 차폐 비용, 세금과 운송을 분리합니다.
          가정용 예산과 섞지 않습니다. 아래 파일은 문의 초안이며 발주한 항목은 없습니다.
        </p>
        <Download file="request.txt">전문 제작·시험 문의서</Download>
      </Section>
      <Section id="bench" n="03 / 05" title="비교용 필름과 보드 만들기">
        <h3>01　가려지는 획을 실물 크기로 보기</h3>
        <ol>
          <li>
            사용하는 프린터용 투명 필름을 골라 R3 도안을 A4 실제 크기 100%로 인쇄합니다. 먼저 종이에서 50 mm
            눈금을 확인합니다. 0.5 mm 이상 차이 나면 자동 축소를 끕니다.
          </li>
          <li>
            각 칸을 분리해 <Link href="/nixie#r3">R3 적층 순서</Link>대로 십자선을 맞춥니다. 흰 바탕과 고른
            실내 조명에서 한 층씩 더해 가려지는 부분을 촬영합니다. 목표 숫자만 별도 필름에 선명한 색으로
            인쇄해 교체하면 숫자 구분 시험도 할 수 있습니다.
          </li>
          <li>
            숫자마다 두 장씩 섞어 20차례, 색이 없는 대조 화면도 20차례 섞습니다. 관찰자는 순서를 모른 채 50
            cm에서 답합니다. 처음에는 정면만 봅니다. 양옆 15°는 간격재를 넣은 별도 시험입니다. 각도마다 시편
            ID를 바꿉니다.
          </li>
        </ol>
        <Download file="r3.svg">R3 적층 도안 · A4</Download>
        <p>
          그다음 비교에서는 R4 도안의 01번부터 12번까지 차례로 겹치고 03번과 11번 망만 A에서 C로 교체합니다.
          인터페이스의 3D 뷰어에서 각 층을 따로 볼 수 있습니다. 유리가 없는 필름 시험은 가림의 방향과 판독률을
          살피는 용도입니다.
        </p>
        <Download file="r4-ac.svg">R4 기본 망과 가로살 축소 망 · A4</Download>
        <h3>02　움직임에 반응하는 5 V 시편</h3>
        <p>
          micro:bit V2의 기울기 센서와 5 × 5 LED를 씁니다. 전력을 USB에서 받으므로 운동으로 얻는 에너지,
          기체의 색이나 닉시관의 해상도는 이 시험으로 판단할 수 없습니다.
        </p>
        <ol>
          <li>
            아래 파이썬 파일을 <a href="https://python.microbit.org/v/3">공식 편집기</a>에서 열거나 내용을
            붙여 넣습니다. 데이터 케이블로 보드를 연결해 컴파일된 HEX를 MICROBIT 드라이브로 복사합니다. 쓰기가
            끝난 뒤 전원을 분리합니다.
          </li>
          <li>
            거치대를 두꺼운 종이에 인쇄합니다. 실선을 자르고 점선을 접어 밑면 70 mm인 삼각기둥을 만듭니다. 옆
            벽 바깥에 별도의 통풍 가능한 절연 케이스를 고정합니다. 기판의 좌우 방향이 밑면의 긴 모서리와
            평행하도록 둡니다.
          </li>
          <li>
            <a href="https://microbit.org/get-started/user-guide/electrical-product-guidance/">제조사 지침</a>
            에 맞는 PC USB로만 연결합니다. 배터리와 외부 핀은 쓰지 않습니다. 케이블을 느슨하게 둔 채 보드의
            양옆 높이가 바뀌도록 거치대 전체를 천천히 기울입니다. 기판을 잡거나 흔들지 않습니다.
          </li>
          <li>
            처음 한쪽으로 기울이면 방향만 기억합니다. 반대쪽으로 넘길 때 약 0.9초 동안 빛이 줄어듭니다. B
            버튼은 동작과 숫자 모드를 오가고 A 버튼은 숫자를 한 칸 넘깁니다. 끝나면 전원을 분리합니다.
          </li>
        </ol>
        <div className="actions">
          <Download file="bench.svg">종이 거치대 · A4</Download>
          <Download file="afterglow.py">MicroPython 코드</Download>
        </div>
        <details>
          <summary>각도가 약 20°인 이유</summary>
          <p>
            정지한 보드에서{" "}
            <a href="https://microbit-micropython.readthedocs.io/en/v2-docs/accelerometer.html">
              가속도계의 가로축 값
            </a>
            은 기울기에 따라 중력의 일부가 됩니다. 좌우로 ±340 mg를 넘어갈 때만 방향을 바꿉니다. 1 g를 1,000
            mg로 보면 arcsin(0.34) ≈ 19.9°입니다. 여기서 mg는 중력 가속도의 천분의 일입니다. 빠르게 흔들면
            가속도까지 섞이므로 기준 각도가 달라집니다.
          </p>
          <p>
            50 ms 간격으로 최대 18단계가 줄어듭니다. 정지 20구간과 천천히 방향을 바꾼 20구간을 촬영합니다.
            실물 보드에서의 지연과 잔광 시간은 미측정입니다.
          </p>
        </details>
      </Section>
      <Section id="photo" n="04 / 05" title="움직임 전후의 빛 비교하기">
        <Photometer />
        <p>
          LED 시편으로 먼저 촬영 위치와 노출을 잡으세요. 셀 시험 영상에서는 처음 30초 동안 셀을 움직이지 말고
          ‘셀 시험’을 고르세요. 배경 기준을 바꾸면 같은 표본으로 다시 계산합니다. 반전 뒤 0.5초 안에 시작한
          구간만 남깁니다. 반전 한 번당 최대 한 건을 기록합니다.
        </p>
        <p>
          센서 잡음, 초점 이동, 반사광도 문턱을 넘을 수 있습니다. 반대로 카메라가 못 잡은 짧은 펄스도
          있습니다. 가스의 정체는 <Link href="/barometric#compare">분광 확인과 대조 시험</Link>으로
          판단합니다.
        </p>
      </Section>
      <Section id="log" n="05 / 05" title="관찰 기록 남기기">
        <p>
          시편 하나와 대조군 하나를 각각 20번 시험한 뒤 입력하세요. 숫자별 오독, 운동 시점, 촬영 조건은
          원자료에 보관합니다. 이 표는 회차별 요약입니다. 웹 주소와 브라우저가 같을 때만 이전 기록을 읽을 수
          있으니 CSV로 따로 보관하세요.
        </p>
        <Log />
        <p className="hint">
          개별 사건을 독립이라고 가정해도 20회 중 18회 성공의 95% 윌슨 구간은 약 70~97%입니다. 같은 사람이
          반복하면 불확실성이 더 커질 수 있습니다. 1차 통과는 다음 시편을 만들 근거에 한정합니다.
        </p>
      </Section>
    </Paper>
  );
}
