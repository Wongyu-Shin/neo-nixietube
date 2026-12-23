import Link from "next/link";
import { Paper, Section, Grid, Download, Figure } from "../lab/ui";
import Assembly from "../study/Assembly";
import s from "../study/study.module.css";
import { Carrier, Aperture } from "./Plate";
import { Gain, Price } from "./Gain";
import { reference, faceMin, percentage, toleranceMin } from "./model";
import plate from "./p10.json";
import data from "./gain.json";

export const metadata = { title: "한 장에서 시작하는 평면 닉시관" };
const toc = [
  ["why", "움직이는 숫자"],
  ["film", "화면과 종이로 볼 때"],
  ["carrier", "열 개의 전극 고정"],
  ["screen", "망의 각도와 가림"],
  ["gain", "전압을 낮출 조건"],
  ["check", "다시 계산해 보기"],
  ["model", "평면 조립도"],
  ["cost", "국내 제작과 견적"],
  ["test", "통전 전에 결정할 것"],
];

function Reruns() {
  const names = [
    "0.25 / 0.10",
    "0.20 / 0.10",
    "0.125 / 0.10",
    "세로망",
    "간격 1.4",
    "간격 1.6",
    "영역 1.25배",
    "0.10 / 0.05",
    "영역 1.5배",
    "발까지 노출",
    "발 노출 · 부유",
  ];
  return (
    <Grid
      heads={["번호와 조건", "쓴 경로", "중앙값 최솟값", "중앙값 최댓값", "숫자 8의 C"]}
      rows={data.runs.map((r, i) => {
        const index = i === 7 ? 114 : 1;
        const vs = r.results.map((v) => v[index][1]);
        return [
          i + " · " + names[i],
          r.retained + " / " + r.total,
          Math.min(...vs).toFixed(4),
          Math.max(...vs).toFixed(4),
          r.C[8].toFixed(3) + " pF",
        ];
      })}
    />
  );
}

export default function Page() {
  return (
    <Paper
      index="01  /  PLANAR NIXIE"
      title="한 장에서 나온 열 개의 숫자"
      summary="일렬로 쌓던 금속 숫자를 두 줄로 펼칩니다. 뒤에 숨는 획을 줄이고 숫자가 바뀔 때마다 빛이 자리를 옮기는 작은 계기판을 설계했습니다."
      sections={toc}
    >
      <Section id="why" n="01 / 09" title="빛의 위치까지 정보로 쓴다면">
        <figure className={s.heroPic}>
          <Figure name="p10-room" alt="숫자가 두 줄로 배열된 금속판 위로 8의 모양을 따라 켜지는 주황빛" />
          <figcaption>
            P10 · 열 개 중 하나를 고르는 평면 전극. 윗줄은 0~4, 아랫줄은 5~9입니다. 전극 가까이에 빛이 난다고
            놓고 유리 반사와 가림을 계산한 모습입니다.
          </figcaption>
        </figure>
        <p>
          닉시관은 봉인한 기체 속에서 숫자 모양의 금속판을 골라 그 주변 기체를 빛나게 합니다. 선택한 음극이
          전자를 내보내고, 앞쪽의 금속망인 양극이 전자를 받아들입니다. 전자가 이동하며 네온 원자와 부딪힐 때
          원자가 에너지를 얻었다가 일부를 빛으로 돌려줍니다.{" "}
          <Link href="/discharge#avalanche">점화와 발광의 차이</Link>
        </p>
        <p className="call"><b>낮은 전압이 우선이라면</b> 숫자 다섯 개를 한 조각으로 잇고, 가느다란 열선의 위치로 열을 선택하는 <Link href="/planar/comb">24 V 두 행 표시판</Link>도 비교하세요. 같은 네온에서 빛을 내지만 전자가 이동하는 방향과 부품이 달라집니다.</p>
        <p>
          일반 적층형은 같은 위치에 숫자가 나타납니다. 그 대신 뒤쪽 숫자는 앞쪽 금속에 가려지고 각 층을 절연해
          고정해야 합니다. P10에서는 <b>광점이 이동해도 좋은 초 단위 표시나 열 단계 눈금</b>에 집중합니다.
          숫자 한 개를 같은 자리에서 읽어야 하는 시계에는 <Link href="/nixie#r4">적층형 R4</Link>의 장점이
          남습니다.
        </p>
        <Grid
          heads={["원영상의 장면", "제작에서 드러난 문제", "P10에서 검증할 변경"]}
          rows={[
            [
              <a key="a" href="https://www.youtube.com/watch?v=3xf3A6VSyqA&t=716s">
                PCB 영상 11분 56초
              </a>,
              "여러 기판을 한꺼번에 조립하고 분리합니다.",
              "판의 테두리가 숫자 위치를 기억하도록 합니다.",
            ],
            [
              <a key="b" href="https://www.youtube.com/watch?v=v1iEvRrmtfM&t=285s">
                polymatt 4분 45초
              </a>,
              "얇은 음극을 자르기 위해 파이버 레이저를 사용합니다.",
              "개별 금속 가공을 한 번의 판 가공 의뢰로 묶습니다.",
            ],
            [
              <a key="c" href="https://www.youtube.com/watch?v=v1iEvRrmtfM&t=1118s">
                18분 38초
              </a>,
              "고정 금속의 오염과 들뜸을 다룹니다.",
              "기준 구멍과 넓은 발을 두고 누름대로 고정합니다.",
            ],
            [
              <a key="d" href="https://www.youtube.com/watch?v=v1iEvRrmtfM&t=1149s">
                19분 9초
              </a>,
              "녹은 금속이 다시 붙어 절단선이 닫힙니다.",
              "사진식각 견적도 받아 관통 구멍과 잔여 연결을 검사합니다.",
            ],
            [
              <a key="e" href="https://www.youtube.com/watch?v=v1iEvRrmtfM&t=1282s">
                21분 22초
              </a>,
              "절연 부품 사이로 핀을 맞추고 여러 층을 조립합니다.",
              "음극은 한 높이에서 두 줄만 정렬합니다.",
            ],
            [
              <a key="f" href="https://www.youtube.com/watch?v=v1iEvRrmtfM&t=1477s">
                24분 37초
              </a>,
              "제작자는 나머지 장치의 누설을 설명합니다.",
              "밀봉은 독립된 위험입니다. 기밀 검사 전에는 완성관으로 계산하지 않습니다.",
            ],
          ]}
        />
        <p>
          <a href="https://makezine.com/article/craft/homemade-panaplex-display/">
            아마추어의 평면 방전 표시 사례
          </a>
          와 Panaplex처럼 평면에 기체 표시기를 만드는 발상은 이미 있습니다. 이번에 시험할 것은 완전한 숫자 열
          개를 자른 한 판, 두 줄 분리, 비스듬한 공통망을 조합했을 때 작업과 판독 오류를 함께 줄일 수
          있는지입니다.
        </p>
        <div className={s.rel}>
          <a href="#film">지금 시험하기</a>
          <Link href="/planar/fixture">무전원 고정과 휨</Link>
          <a href="#model">3D 보기</a>
          <a href="#gain">전압 계산</a>
          <a href="#cost">도면 내려받기</a>
        </div>
      </Section>
      <Section id="film" n="02 / 09" title="금속을 주문하기 전의 1대1 모형">
        <p>
          숫자 획의 중심선은 높이 12 mm, 선폭은 0.80 mm입니다. 한 칸의 간격은 12 mm, 두 줄 중심 간격은 17.2
          mm입니다. 먼저 이 크기와 위치 변화가 실제로 편한지 봅니다. 자와 화면이 있으면 바로 시작할 수
          있습니다.
        </p>
        <figure className={s.heroPic}>
          <Figure name="p10-off" alt="공통망 뒤 0부터 9까지의 무전원 전극 배치" />
          <figcaption>
            꺼진 숫자도 구조상 남습니다. 어두운 방과 거실에서 각각 꺼진 획이 켜진 숫자로 오인되는지 봅니다.
          </figcaption>
        </figure>
        <ol>
          <li>
            <b>기준선을 맞춥니다.</b> 화면 시험에서 자로 50 mm를 맞춥니다. 종이는 A4, 실제 크기 100%로
            인쇄합니다. 50 mm 선이 49.5~50.5 mm를 벗어나면 자동 맞춤을 해제합니다.
          </li>
          <li>
            <b>고정을 연습합니다.</b> 실제 크기 도안에서 01을 02 위에 얹고 구멍 네 개를 맞춥니다. 04의 두 띠로
            끝을 고정하고 03 양극을 투명 필름에 인쇄해 중심을 맞춥니다. 프린터 호환 필름만 사용합니다. 주황색
            띠는 가공용 표식입니다.
          </li>
          <li>
            <b>판독과 장식 효과를 따로 봅니다.</b> 05의 창으로 한 개씩 드러냅니다. 50 cm 앞에서 무작위 숫자를
            읽고 혼동한 쌍, 정렬 시간, 다시 맞춘 횟수를 기록합니다. 화면의 발광 시험에서는 망 없음, 세로,
            17°를 번갈아 비교합니다.
          </li>
        </ol>
        <div className="actions">
          <Link className="btn primary" href="/planar/bench">
            실물 크기와 판독 시험
          </Link>
          <Download file="p10-print.svg">A4 조립 연습지</Download>
          <Link className="btn" href="/action-plan#film">
            적층형과 비교
          </Link>
        </div>
      </Section>
      <Section id="carrier" n="03 / 09" title="낱개로 흩어지는 순간을 맨 뒤로 미루기">
        <p>
          테두리는 80 × 60 mm, 판 두께는 0.20 mm입니다. 전류를 연결할 평평한 끝을 발이라 부릅니다. 각 발에서
          폭 0.84 mm의 가는 연결부 하나만 테두리로 뻗습니다. 한 부품이던 판이 마지막에 열 개가 되는
          구조입니다.
        </p>
        <Carrier />
        <p>
          기준 구멍은 중심에서 좌우 36 mm, 위아래 21 mm에 있고 지름은 2.4 mm입니다. 62 × 6 mm 누름대는 발의
          양쪽 줄을 덮습니다. 제작사가 중심선에서 위아래로 26.00~26.28 mm 구간을 분리하는 조건을 계산했습니다.
          두 띠와 겹치는 연결부는 정확히 열 곳이고, 결과는 테두리 하나와 도면의 음극 열 개입니다.
        </p>
        <p>
          각 음극은 이웃과 최소 {plate.kk.toFixed(3)} mm 떨어지고 양극과의 최단거리는 모두 1.500 mm입니다. 이
          수치는 STEP을 다시 읽어 계산했습니다. 누름대와 발은 시험 고정구입니다. 완성관은 단자 열한 개, 절연
          지지물, 빛이 새지 않게 발을 덮는 재료, 기밀한 외벽을 따로 설계해야 합니다.
        </p>
        <details>
          <summary>윤곽을 너무 많이 깎거나 덜 깎았다면</summary>
          <p>
            명목 윤곽의 모든 가장자리를 같은 양만큼 옮겼습니다. −0.08 mm는 0.30 mm 살의 양쪽에서 0.08 mm씩
            줄어 폭이 0.14 mm만 남는 가혹한 조건입니다. 표는 연결성이 유지되는지만 보여 줍니다. 기계 강도와
            가공 가능 폭은 실물 확인 대상입니다.
          </p>
          <Grid
            heads={["가장자리 변화", "숫자", "양극의 구멍", "최소 간격"]}
            rows={plate.control.etch.map((v) => [
              v.edge + " mm",
              v.numbers,
              v.apertures,
              v.smallestGap.toFixed(3) + " mm",
            ])}
          />
        </details>
      </Section>
      <Section id="screen" n="04 / 09" title="세로획과 나란히 서는 망을 피하기">
        <p>
          숫자 1의 긴 획과 그 앞의 금속 살이 나란하면 보는 위치가 조금 바뀌는 순간 많이 가려집니다. 살이
          비스듬하면 가리는 부분이 한 획에 오래 머물지 않습니다. 아래에서 1과 8을 번갈아 고르고 보는 각도를
          바꿔 보세요.
        </p>
        <Aperture />
        <p>
          폭 0.30 mm의 살을 놓는 간격 7개, 기울기 6개, 시작 위치 8개를 조합한 {plate.tested}개 후보를
          계산했습니다. 살 사이 한가운데서 가장 가까운 살까지의 대각 거리 1.85 mm 이하, 지지되지 않은 길이 20
          mm 이하를 설계 가정으로 뒀습니다. 중심선 표본으로 선별한 망은{" "}
          <b>간격 2.4 mm, 17°, 한 주기의 3/8만큼 이동</b>입니다.
        </p>
        <p>
          선별 후 실제 획의 면적과 망의 두께를 반영해 각도 41개 × 숫자 열 개를 다시 계산했습니다. 같은 간격의
          세로망에도 시작 위치 8개를 허용해 가장 좋은 것을 골랐습니다. 전체 조합에서 가장 적게 보이는 획은
          세로망 {percentage(faceMin(plate.baseline), 2)}, 기울인 망 {percentage(faceMin(plate.view), 2)}
          입니다. 일부 각도에서는 세로망이 유리합니다.
        </p>
        <p>
          좌우 정렬 ±0.20 mm, 회전 ±0.4°, 높이 ±0.15 mm에 중앙값까지 넣은 27가지 조립 편차에서도 가장 낮은
          값은 {percentage(toleranceMin, 2)}입니다. 이 수치는 기체 내부의 수평 시선 각도 −25°~25°에서 본
          면적입니다. 사람의 정답률은 별도로 측정합니다.
        </p>
        <div className="actions">
          <Download file="p10-screen.csv">후보 336개</Download>
          <Download file="p10-view.csv">시선별 결과</Download>
          <Download file="p10-tolerances.csv">조립 편차</Download>
        </div>
      </Section>
      <Section id="gain" n="05 / 09" title="같은 120 V에서 전자를 더 늘릴 수 있을까">
        <p>
          <b>24 V와 120 V에서 시도하는 원리가 다릅니다.</b> 전극과 기체가 스스로 다음 전자를 돌려보내는
          방식에서는 전압을 낮출수록 순환이 끊기기 쉽습니다.{" "}
          <Link href="/planar/electrons">24 V에서 외부가 전자를 계속 공급하는 구조</Link>에서는 숫자 모양의
          전극이 전자를 받아들입니다. 두 구조의 양극과 음극이 바뀝니다.
        </p>
        <p>
          한 번 충돌할 때마다 전자가 늘어날 수 있습니다. 기체에서 생긴 양이온이나 빛이 다시 음극에서 전자를
          꺼내면 다음 세대가 시작됩니다. 전압을 낮출 두 변수는 같은 전압으로 기체에서 전자를 얼마나
          불리는가와, 불어난 전자 무리가 음극에서 다음 전자를 얼마나 잘 꺼내는가입니다.
        </p>
        <p>
          앞의 효과를 이온화 적분 I로 표시하면 처음의 전자 한 개가 exp(I)개로 불어납니다. 추가로 늘어난 양에
          대한 새 전자 공급 비율을 유효 2차 방출 계수 γ라고 둡니다. 간단한 타운젠트 모형에서 새 전자가 한 개
          이상 돌아올 조건은 다음과 같습니다.
        </p>
        <div className="call">
          γ × [exp(I) − 1] ≥ 1<br />
          그래서 필요한 γ = 1 ÷ [exp(I) − 1]
        </div>
        <p>
          네온이 충돌 에너지를 잠시 간직했다가 제논에 넘기면 제논에서 전자 하나가 더 나올 수 있습니다. 이를
          페닝 효과라고 부릅니다.{" "}
          <a href="https://doi.org/10.1103/PhysRevA.13.1219">Bhattacharya의 니켈 평판 실험 표 I</a>에서 순수
          네온과 제논 0.01% 혼합물의 이온화 효율을 가져왔습니다. 원 실험의 간격은 21.5 mm입니다. P10의 간격은
          1.5 mm입니다.
        </p>
        <Gain />
        <p>
          가령 논문의 환산 압력 p₀ = 40 Torr, 120 V에서 표가 설명하는 부분만 더하고 열 숫자 각각의 중앙값을
          봅니다. 가장 까다로운 숫자에서 필요한 γ는 순수 네온 0.731, 혼합물 0.048입니다. 전자가 초기에 속도를
          얻는 구간을 가정해 처음 15 V를 제외하면 혼합물은 0.070까지 높아집니다. 15 V는 민감도를 보기 위한
          선택입니다. 이때 필요한 γ가 실제로 가능한지 확인하는 것이 첫 관문입니다.
        </p>
        <p>
          <b>24 V에서는 같은 혼합물도 필요한 γ가 0.747입니다.</b> 처음 15 V를 제외하면 2.93입니다. 24 V 입력과
          내부 전극 사이의 24 V는 다릅니다. 구동기 안에서 전압을 올린 장치를 24 V 방전관으로 세지 않습니다.{" "}
          <Link href="/discharge#proof">저전압 판정과 24 V 경로</Link>
        </p>
        <details>
          <summary>표의 숫자에서 막대그래프까지</summary>
          <p>
            미소 거리 ds마다 생긴 이온화는 α ds입니다. 전기장 E를 따라 전자가 지난 전위차 dV = E ds이므로 α ds
            = (α/E) dV로 바꿀 수 있습니다. 논문 표 I에서 ‘100η’ 열의 표본을 100으로 나눴습니다. E/p₀ = 20에서
            순수 네온 0.00885 V⁻¹, 혼합물 0.0258 V⁻¹입니다. 평행판에서 전 구간이 이 조건이면 120 V에 혼합물의
            I는 3.096입니다.
          </p>
          <p>
            망 앞에서는 전기장이 균일하지 않습니다. 경로마다 국소 E/p₀를 찾고 표본 사이만 선형 보간해 전위차와
            곱한 값을 더합니다. p₀는 논문에서 쓰는 환산 압력입니다. 기체의 실제 온도와 장치 압력으로 간주하지
            않습니다. 원 논문의 식 (3)에 등장하는 초기 전압 손실을 여기서는 경로의 앞부분을 빼는 식으로
            시험했습니다.
          </p>
          <p>
            표가 없는 구간과 마지막 금속 경계까지 미해결된 전위차는 0으로 두거나 해당 표본의 가장 큰 효율로
            채웠습니다. 두 경우의 차이가 빗금 길이입니다. 이 범위는 가정에 따른 비교이며 측정 신뢰구간으로
            해석할 수 없습니다. 원문의 표 머리글 단위를 일관되게 사용했습니다. 1976년의 평판 데이터를 다른
            표면과 간격으로 옮길 때는 같은 기체로 독립 교정이 필요합니다.
          </p>
        </details>
      </Section>
      <Section id="check" n="06 / 09" title="전극의 발과 배선까지 넣으면 무엇이 바뀔까">
        <p>
          선택한 음극을 0, 나머지 아홉 개와 금속망을 1로 놓고 점화 직전의 전위를 구했습니다. 외부 상자의 벽을
          가로지르는 전기장은 0으로 뒀습니다. 회로에 연결하지 않은 금속은 ‘부유’ 상태라고 합니다. 이때에는 각
          금속의 순전하가 0이 되는 전위를 따로 풀었습니다.
        </p>
        <p>
          가장 작은 격자는 평면 0.10 mm, 높이 0.05 mm입니다. 숫자 윗면의{" "}
          {reference.total.toLocaleString("ko-KR")}개 점에서 전위가 높아지는 쪽으로 전기력선을 따라갔습니다.
          금속망 근처까지 도달하고 전압의 90% 넘게 추적한 {reference.retained.toLocaleString("ko-KR")}개
          경로가 기준입니다. 실제 전자는 충돌로 흩어집니다. 이 계산에서 여러 경로의 중앙값은 설계
          비교용입니다. 먼저 점화하는 경로나 실측 점화 확률과 구별합니다.
        </p>
        <Reruns />
        <p>
          표는 혼합물, 120 V, p₀ 40 Torr, 초기 손실 0의 이온화 적분입니다. 숫자별 중앙값 열 개 중 최솟값과
          최댓값을 표시했습니다. 격자 숫자는 평면과 높이 간격(mm)입니다. 조건을 바꾼 행은 1번을 기준으로
          봅니다. 8~10번은 영역을 1.5배로 넓혀 전극의 발이 잘리지 않게 했습니다.
        </p>
        <p>
          9번에서 발을 노출하면 8번에 비해 전하를 저장하는 능력인 숫자 8의 정전용량이 약 0.61에서 0.80 pF로
          늘어납니다. 같은 조건의 이온화 적분 중앙값은 훨씬 덜 바뀝니다. 정전용량만 맞춰서는 이온화나 점화를
          예측하기 어렵습니다. 전선을 단 뒤의 응답과 직전 숫자의 기억 효과는{" "}
          <Link href="/discharge#wiring">배선과 잔류 전하</Link>에서 확인할 수 있습니다.
        </p>
        <details>
          <summary>가장 가까운 시험으로 계산 오차 줄이기</summary>
          <p>
            선형 전기장에서는 전극 i에만 1 V를 주었을 때 전극 j에 모이는 전하와 위치를 바꾼 값이 같습니다.
            7번에서 이 차이의 최댓값은 {reference.symmetry.toExponential(2)} pF, 금속 경계 전위의 최대 편차는{" "}
            {reference.residual.toExponential(2)} V입니다. 이는 수치 해의 내부 검산입니다.
          </p>
          <p>
            같은 소재의 평판, 숫자 1개, 열 숫자 순으로 측정합니다. 평판에서는 같은 기체로 간격을 달리해 전자의
            증폭률과 뒤늦게 나오는 2차 신호를 따로 잡습니다. 이어서 같은 숫자를 주변 전극 유무, 노출된 발
            유무에 따라 비교합니다. 실물의 절연판, 표면 전하, 선행 방전과 공간전하가 영향을 주는 시점은{" "}
            <Link href="/discharge#surface">기체와 음극 분리 실험</Link> 및{" "}
            <Link href="/lab">기록 분석기</Link>로 넘깁니다.
          </p>
        </details>
        <div className="actions">
          <Download file="p10-gain.csv">전압·기체별 적분</Download>
          <Download file="p10-capacitance.csv">11 × 11 전기용량</Download>
        </div>
      </Section>
      <Section id="model" n="07 / 09" title="층을 벌려 보는 평면 구조">
        <Assembly kind="p10" />
        <p>
          숫자마다 제 위치의 금속에 불이 들어오는 모습을 비교합니다. 광선 추적은 설계 형상을 바탕으로 유리와
          금속을 통과하거나 반사하는 빛을 계산합니다. 주황색 발광부의 폭과 세기는 시각 설계 변수입니다. 실제
          네온의 밝기와 수명은 시편에서 검증합니다.
        </p>
        <p>
          뒷받침 → 전극판 → 절연 누름대 → 앞쪽 양극 순서입니다. 광선 추적 보기의 테두리가 있는 장면은 분리 전
          구조입니다. 외관용 창, 나사, 받침, 단자 표현 중 실제 가공 도면의 범위는 아래 파일로 한정합니다.
        </p>
      </Section>
      <Section id="cost" n="08 / 09" title="집에서 할 일과 가공사에 맡길 일">
        <p>
          화면 시험은 기존 기기에서 진행합니다. 종이와 투명 필름은 8천 원을 임시 한도로 둡니다. 그다음 목표는
          전원 없이 조립해 볼 금속 모형입니다.{" "}
          <a href="https://etching.co.kr/products.html">국내 사진식각 업체의 품목</a>에는 박판 스텐실과 리드
          프레임이 있습니다. P10은 금속 조각 자체가 제품에 남아야 하므로 버려지는 부분과 보존할 부분을
          명시해야 합니다.
        </p>
        <p>
          <a href="https://etching.co.kr/en/etching.html">국내 업체가 공개한 공정 능력표</a>에서 두께
          0.120~0.250 mm 범위는 최소 간격 0.8T, 원형 구멍 지름 1.2T, 선폭 0.5T, 간격·폭 공차 ±0.050 mm입니다.
          T = 0.20 mm를 넣으면 각각 0.16, 0.24, 0.10 mm입니다. 설계한 망의 살 0.30 mm는 최소 선폭보다 크지만,
          긴 살의 휨과 날카로운 끝까지 가공 가능한지는 도면 검토가 필요합니다.{" "}
          <Link href="/planar/fixture#flat">박판을 자르는 방향과 조립 오차</Link>를 함께 확인하세요.
        </p>
        <p>
          <a href="https://jlcpcb.com/resources/small-stencil">소형 스텐실 요금</a>을 P10의 가격으로 인용할 수
          없습니다. 84 × 100 mm 안에 윤곽이 들어가더라도{" "}
          <a href="https://jlcpcb.com/capabilities/pcb-stencil-manufacturing">규격과 주문 조건</a>, 독립 부품
          보존, 두께, 잔여 연결부 분리 비용이 맞는지 업체가 확인해야 합니다.
        </p>
        <Price />
        <Grid
          heads={["파일", "포함하는 범위"]}
          rows={[
            [
              <Download key="a" file="p10-cut.dxf">
                DXF
              </Download>,
              "전극 운반판과 양극의 닫힌 윤곽 · 단위 mm",
            ],
            [
              <Download key="b" file="p10-carrier.step">
                분리 전 STEP
              </Download>,
              "테두리와 숫자가 연결된 한 부품",
            ],
            [
              <Download key="c" file="p10-jig.step">
                고정구 STEP
              </Download>,
              "받침과 누름대 두 개 · 구멍 위치 확인",
            ],
            [
              <Download key="d" file="p10.step">
                분리 후 STEP
              </Download>,
              "서로 닿지 않는 금속 전극 열한 개",
            ],
            [
              <Download key="f" file="p10-fit.step">
                고정구 포함 전체 STEP
              </Download>,
              "전극 열한 개, 뒤판·누름대와 양옆 받침·덮개를 포함한 검사구",
            ],
            [
              <Download key="g" file="p10-witness.dxf">
                옵션 DXF
              </Download>,
              "원판 말림을 잴 두 시험편 추가 · 기본 도면과 택일",
            ],
            [
              <Download key="e" file="p10-request.txt">
                견적 요청안
              </Download>,
              "가공 보존 영역, 확인 조건과 수량별 견적 항목",
            ],
          ]}
        />
      </Section>
      <Section id="test" n="09 / 09" title="밀봉 전에 그만둘 수 있는 시험">
        <ol>
          <li>
            <b>판독.</b> 자리 이동 때문에 읽기 어렵거나 한 글자가 반복해서 틀리면 금속 가공을 미룹니다.
            등간격과 색을 바꿔 한 번 더 보고 적층형과 비교합니다.
          </li>
          <li>
            <b>조립.</b> 분리 뒤 열한 개 금속의 연결 상태와 각 발의 들뜸, 전극 평탄도, 망을 지나는 시야를
            제작사가 검사합니다. 한 글자라도 분리되지 않으면 그 판은 방전 시험으로 넘기지 않습니다.
          </li>
          <li>
            <b>단일 전극.</b> 전문 기관에서 실제 기체와 음극 소재의 전자 증폭을 검증합니다. 1.5 mm 평판과
            기울인 망 시편을 비교해 추가 손실과 발 주변의 원치 않는 빛을 찾습니다.
          </li>
          <li>
            <b>밀봉과 점화.</b> 기관 검증을 거친 용기 안에서만 누설과 암소 점화를 비교합니다. 실물 목표는
            숫자별 20회 중 오름차순 19번째 값의 최악값 ≤120 V, 동일 조건의 기준 대비 15% 이상 감소, 판독성
            유지입니다. 불발도 기록합니다. 한 번의 저전압 섬광은 통과 기준이 아닙니다.
          </li>
        </ol>
        <p className="call">
          집에서 확인할 수 있는 것은 크기, 미감, 조립 순서와 비용입니다. 가공·진공·기체 밀봉·전압 시험은
          시설에 나누어 의뢰합니다. 밀봉 수율과 총비용이 확인되기 전에는 전극 모형까지만 예산을 판정합니다.
        </p>
        <div className="actions">
          <Link className="btn primary" href="/planar/bench">
            화면에서 판독 시험
          </Link>
          <Link className="btn" href="/action-plan#strike">
            실측 순서
          </Link>
          <Link className="btn" href="/nixie">
            적층 전극 비교
          </Link>
        </div>
      </Section>
    </Paper>
  );
}
