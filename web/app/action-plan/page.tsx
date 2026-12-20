import Link from "next/link";
import { Download, Figure, Grid, Icon, Paper, Section } from "../lab/ui";
import { budget } from "../lab/model";
import { FilmKit, LabSheet, ReadDeck, TiltPreview } from "./Instruments";
import styles from "./plan.module.css";

export const metadata = { title: "실행 계획" };
const toc = [
  ["start", "첫 실험 고르기"],
  ["film", "숫자 판독 시험"],
  ["motion", "기울기와 잔광"],
  ["quote", "제작 의뢰 준비"],
  ["strike", "점화 전압 비교"],
  ["flash", "섬광의 원인 확인"],
  ["finish", "완성 판정"],
];

function Cameras() {
  return (
    <figure className={styles.cameras}>
      <svg
        className={styles.diagram}
        viewBox="0 0 610 282"
        role="img"
        aria-label="고정 카메라에서 본 중앙 시편과 왼쪽 배경 측정창. 아래 시간축은 반전 후 0.5초 안에 시작한 첫 후보만 세는 예시"
      >
        <defs>
          <linearGradient id="apTube">
            <stop stopColor="#c2d3f1" stopOpacity=".52" />
            <stop offset=".1" stopColor="#c6d6ff" stopOpacity=".08" />
            <stop offset=".6" stopColor="#324060" stopOpacity=".03" />
            <stop offset=".95" stopColor="#aec4fb" stopOpacity=".34" />
            <stop offset="1" stopColor="#607092" stopOpacity=".1" />
          </linearGradient>
          <radialGradient id="apBead" cx=".38" cy=".25" r=".72">
            <stop stopColor="#ffede4" />
            <stop offset=".37" stopColor="#da8e61" />
            <stop offset=".83" stopColor="#582712" />
            <stop offset="1" stopColor="#d58f69" />
          </radialGradient>
        </defs>
        <rect x="2" y="3" width="606" height="148" rx="9" stroke="#414c63" fill="#10141d" />
        <path
          d="M26 32V22H42M567 22H584V32M26 124V134H42M567 134H584V124"
          fill="none"
          stroke="#717b8e"
          strokeWidth="2"
        />
        <g transform="rotate(-27 305 77)">
          <rect x="288" y="12" width="34" height="130" rx="17" fill="url(#apTube)" stroke="#b7c0d7" />
          <circle cx="299" cy="97" r="9" fill="url(#apBead)" />
        </g>
        <rect x="32" y="47" width="121" height="59" fill="#88acff" fillOpacity=".07" stroke="#88acff" />
        <rect x="244.4" y="47" width="121" height="59" fill="#ff9855" fillOpacity=".06" stroke="#ff9855" />
        <g fontSize="15" fontWeight="600">
          <text x="93" y="82" fill="#adc6ff" textAnchor="middle">
            왼쪽 배경
          </text>
          <text x="397" y="82" fill="#ffb17e">
            중앙 시편
          </text>
        </g>
        <path d="M365 77H389" stroke="#ff9855" />
        <text x="19" y="181" fill="#afbacf" fontSize="15">
          반전 전
        </text>
        <rect x="171" y="162" width="225" height="89" rx="4" fill="#ff8e55" fillOpacity=".08" />
        <path d="M20 249H587M171 162V251M396 162V251" fill="none" stroke="#727a88" />
        <path d="M20 212H587" stroke="#ff975b" strokeDasharray="5 5" />
        <path
          d="M22 241l15 -3 17 3 13 -4 18 2 7 -38 5 38 14 -1 16 3 14 -2 15 2 23 -2 24 2 19 -2 15 2 9 -57 6 53 40 3 12 -35 6 34 24 -1 24 1 35 2 14 -3 23 1 16 -38 7 38 31 -1 17 2 34 -2 29 2 22 -2"
          fill="none"
          stroke="#a1bfff"
          strokeWidth="2.3"
        />
        <text x="280" y="181" fill="#ffaf80" fontSize="15">
          1회로 기록
        </text>
        <g fill="#b4bdcd" fontSize="14">
          <text x="171" y="272" textAnchor="middle">
            반전 0 s
          </text>
          <text x="396" y="272" textAnchor="middle">
            +0.5 s
          </text>
          <text x="531" y="204">
            문턱
          </text>
        </g>
      </svg>
      <figcaption>
        판독 연습용 파형입니다. 반전 전에 한 번, 판정 구간에 두 번, 그 뒤에 한 번 문턱을 넘었습니다. 이번
        반전에 연결할 후보는 한 건입니다.
      </figcaption>
    </figure>
  );
}

export default function ActionPlan() {
  return (
    <Paper
      index="FIELD GUIDE  /  01 — 07"
      title="첫 시편부터 실물 검증까지"
      summary="집에서 숫자를 읽어 보고, 기울기에 따라 빛이 사라지는 시간을 정합니다. 그다음에는 어떤 실물 시험에 비용을 들일지 결정합니다. 두 실험은 따로 시작해도 됩니다."
      sections={toc}
    >
      <Section id="start" n="01 / 07" title="오늘 확인할 질문을 고르세요">
        <div className={styles.routes}>
          <a className="btn" href="#film">
            <Figure name="r4c-8-8" alt="R4C 전극 사이에서 보이는 숫자 8" />
            <span>
              <small>01　NIXIE</small>
              <b>뒤쪽 숫자도 읽힐까?</b>화면 판독 → 필름 → 관 양단 전압 <Icon name="arrow" />
            </span>
          </a>
          <a className="btn" href="#motion">
            <Figure name="baro-8-8" alt="구리와 관벽 사이의 발광 분포 가설" />
            <span>
              <small>02　BAROMETRIC</small>
              <b>언제 빛이 보여야 할까?</b>기울기 → 촬영 → 기체 발광 <Icon name="arrow" />
            </span>
          </a>
        </div>
        <p>
          두 경우 모두 브라우저에서 0원으로 시작합니다. 숫자를 가리는 위치와 잔광이 시작되는 순간을 먼저
          확인하세요. 화면에서 답이 나오지 않으면 도안을 고치거나 움직임을 바꿔 곧바로 다시 시험할 수
          있습니다.
        </p>
        <Grid
          heads={["준비할 것", "비용 기준", "남겨야 할 결과"]}
          rows={[
            ["화면과 자", "기기 보유 시 0원", "망별 답안 파일 또는 기울기별 예상 반응"],
            ["필름과 종이", "부자재 8,000원 가정", "50 mm 눈금 사진, 층 순서와 오독 기록"],
            [
              "USB 보드까지",
              "예비비 포함 " + budget(true, true, 8000, 2700, 15).toLocaleString("ko-KR") + "원",
              "반전과 정지 영상, 20회씩의 결과",
            ],
            ["전문 시험", "항목별 별도 견적", "시편 이력, 측정 조건, 원본 영상과 파형"],
          ]}
        />
        <p>
          첫 지출 한도는 <b>5만 원</b>을 제안합니다. PC, USB-A 포트와 스마트폰을 보유한 경우입니다. 보드
          27,500원, 데이터 케이블 2,750원, 배송 2,700원, 앞의 부자재를 한 번만 더하고 예비비 15%를 넣었습니다.
          인쇄 대행과 변환 어댑터까지 넣어 한도를 넘으면 화면과 필름부터 진행하세요.{" "}
          <Link href="/lab#cost">가격 출처와 비용 다시 계산하기</Link>
        </p>
        <p className="call">
          집에서는 종이와 필름, 절연 케이스에 넣은 USB 보드까지만 다룹니다. 실제 기체 방전에는 전압과 감압
          유리의 파손 위험이 있습니다. 유리 가공부터 전기 시험과 회수까지 시설에 맡기고 처음에는 기록만
          받습니다.
        </p>
      </Section>
      <Section id="film" n="02 / 07" title="닉시관 · 맨 뒤의 8이 얼마나 가려질까">
        <p>
          관 안에는 숫자 모양의 금속판 열 장이 있습니다. 선택한 숫자의 주변 기체만 빛나도 앞에 있는 금속은
          그대로 남습니다. 전자를 받는 망 두 장의 가로살을 줄이면 뒤의 획이 더 보일까요? 망을 바꿔 같은 숫자를
          확인해 보세요.
        </p>
        <ReadDeck />
        <h3>같은 질문을 실물 크기에서 반복합니다</h3>
        <ol>
          <li>
            <b>인쇄 축척부터 확인합니다.</b> 먼저 A4 일반지에 ‘실제 크기 100%’로 찍습니다. 자로 잰 50 mm
            기준선이 0.5 mm 이상 차이 나면 페이지 맞춤을 끄세요. 통과하면 프린터에 맞는 투명 필름에 인쇄하거나
            출력소에 맡깁니다.
          </li>
          <li>
            <b>앞뒤를 고정합니다.</b> 01번을 눈 쪽에 두고 양옆 십자선을 맞춰 12번까지 겹칩니다. 03번과 11번은
            둘 다 A로 시작합니다. 가장자리만 종이 집게로 고정하고 흰 바탕 앞에 세웁니다. 이어 두 망만 C로 갈아
            끼웁니다.
          </li>
          <li>
            <b>정답을 미리 보여 주지 않습니다.</b> 교체용 주황 숫자 도안도 같은 축척으로 출력합니다. 보조자만
            순서표를 봅니다. 시편을 가린 상태에서 해당 숫자의 검은 필름 한 장을 같은 번호의 주황 필름으로 바꾼
            뒤 공개합니다. 중앙에 가로 16 mm, 세로 14 mm 창을 낸 불투명한 종이로 번호와 아래쪽 연결부를
            가립니다. ‘없음’에서는 전부 검은 필름을 씁니다. 숫자마다 2회, 전부 검은 상태 20회를 섞어 정면 50
            cm에서 읽습니다. 한 조건을 마칠 때까지 답을 알려 주지 않습니다.
          </li>
          <li>
            <b>앞쪽 판을 한 장씩 빼 봅니다.</b> 8을 자꾸 3으로 읽으면 왼쪽 고리를 막는 판의 번호를 찾습니다.
            정면에서 통과한 뒤에만 층 중심 간격을 1.5 mm로 유지할 수 있는 간격재를 써서 좌우 15°를 따로
            시험합니다. 필름끼리 붙인 시험은 정면만 비교합니다.
          </li>
        </ol>
        <div className="actions">
          <Download file="r4-ac.svg">실물 크기 도안 A·C</Download>
          <FilmKit />
          <Link className="btn" href="/nixie#r4">
            R4 전극층 확인 <Icon name="cube" />
          </Link>
        </div>
        <p>
          <b>정답 18/20 이상, 빈 화면 오인 1/20 이하</b>를 각 조건의 1차 기준으로 제안합니다. 하나만 통과하면
          해당 망을 남기고, 둘 다 실패하면 같은 획을 덮는 숫자부터 옮깁니다. 둘 다 통과하면 가로살이 많은 A를
          기준으로 남깁니다. C는 지지점 사이가 길어지므로 휨 시험이 필요합니다. 관찰자마다 A와 C의 순서를
          번갈아 바꾸세요.
        </p>
        <p className="hint">
          화면, 필름, 실제 관은 각기 다른 시험입니다. 유리 굴절을 포함한 계산에서 가장 나쁜 시야는 −16.875°의
          숫자 1이었습니다. 가리지 않은 면적이 A에서 17.5%, C에서 20.2%였어도 사람이 읽을 확률은 직접 측정해야
          합니다. <Link href="/viewer?model=nixie">기준관을 3D로 돌려 보기</Link>에서는 별도의 원형 선재
          구조와 유리 반사를 관찰할 수 있습니다.
        </p>
      </Section>
      <Section id="motion" n="03 / 07" title="무수은 조명 · 움직임과 빛의 시점을 맞추기">
        <p>
          먼저 기울기를 읽는 작은 컴퓨터 micro:bit V2로 움직임을 연습합니다. 보드는 한쪽 방향을 기억한 뒤
          반대편으로 충분히 넘어갈 때만 LED를 켭니다. 최대 각도를 18°와 25°로 바꾸고 시간 막대를 움직여
          보세요. 가속도계가 읽는 가로축 값이 −340 mg보다 작았다가 +340 mg보다 커지거나, 그 반대일 때 한 번
          켜집니다. 여기서{" "}
          <a href="https://microbit-micropython.readthedocs.io/en/v2-docs/accelerometer.html">mg</a>는 중력
          가속도의 천분의 일입니다. 천천히 기울이면 약 20°에 해당합니다.
        </p>
        <TiltPreview />
        <h3>PC와 보드를 연결하는 순서</h3>
        <ol>
          <li>
            <b>프로그램을 옮깁니다.</b> 아래 파이썬 파일을{" "}
            <a href="https://python.microbit.org/v/3">공식 편집기</a>에서 엽니다. USB 데이터 케이블로 PC에
            연결하고 ‘Send to micro:bit’를 누릅니다. 브라우저에서 직접 전송이 안 되면 실행 파일인 HEX를
            내려받아
            <a href="https://microbit.org/get-started/user-guide/transfer-code-to-the-microbit/">
              {" "}
              MICROBIT 드라이브에 복사합니다
            </a>
            . 드라이브가 없으면 충전 전용 케이블인지 확인합니다. 쓰기가 끝나면 분리합니다.
          </li>
          <li>
            <b>거치대는 종이로 만듭니다.</b> 실물 크기로 출력해 실선을 자르고 점선을 접습니다. 밑면 70 mm,
            옆면 두 개가 각 50 mm인 삼각기둥을 붙입니다. 통풍되는 절연 케이스에 보드를 넣고 옆면에 고정합니다.
            보드의 좌우가 밑면의 긴 모서리와 평행해야 합니다.
          </li>
          <li>
            <b>전원은 PC의 일반 USB 데이터 포트만 씁니다.</b> 충전 전용 포트와 보조 배터리를 피하고 외부 핀은
            비워 두세요. 전원을 연결한 뒤에는 기판에 손대지 않습니다. 선을 느슨하게 두고 받침을 천천히 한쪽
            25°로, 이어 반대쪽 25°로 움직입니다. 처음에는 소등, 반대쪽에서 약 0.9초 동안 빛이 줄어드는 것이
            예상 동작입니다. B로 숫자 모드에 들어가 A를 눌러 표시가 바뀌는지 확인한 뒤 B로 돌아옵니다.
          </li>
          <li>
            <b>같은 길이의 영상을 비교합니다.</b> 스마트폰을 고정해 중앙에 LED, 왼쪽에 배경을 담고 초점과
            노출을 고정합니다. 처음 3초는 정지합니다. 이후 잔광이 끝날 때까지 기다리며 좌우를 20회 반전합니다.
            같은 길이의 정지 구간도 20개 찍습니다. 각 반전과 첫 점등의 시각을 기록합니다.
          </li>
        </ol>
        <div className="actions">
          <Download file="afterglow.py">보드 프로그램</Download>
          <Download file="bench.svg">거치대·각도 눈금</Download>
          <Link className="btn" href="/lab#photo">
            영상 분석기 <Icon name="arrow" />
          </Link>
        </div>
        <p>
          반전 20회 중 18회 이상 한 번씩만 켜지고 정지 20구간에서 1회 이하로 켜지면 촬영 조건을 유지합니다.
          숫자는 보이는데 반전에 반응하지 않으면 좌우축과 각도를 확인합니다. 정지 중에 켜지면 받침 흔들림과
          케이블 당김을 점검합니다. 이상 발열이나 냄새가 나면 전원을 끄고 시험을 중단합니다.
        </p>
        <p className="hint">
          빛의 에너지는 USB가 공급합니다. 기울기 시연은 동작과 촬영 조건을 정하는 단계입니다.{" "}
          <a href="https://microbit.org/get-started/user-guide/electrical-product-guidance/">
            제조사 전기 안전 지침
          </a>
          과 <Link href="/lab#bench">설치 방법</Link>을 확인하세요.
        </p>
      </Section>
      <Section id="quote" n="04 / 07" title="발주 전에 실패 비용부터 나누기">
        <p>
          시편은 같은 조건으로 만든 시험용 물건입니다. 한 개를 20번 켰을 때는 그 한 개의 반복성을, 따로 만든
          세 개를 비교할 때는 제작 편차를 볼 수 있습니다. 먼저 제작 가능 여부와 최소 시험의 가격을 묻고,
          결과가 좋을 때만 다음 묶음을 검토합니다.
        </p>
        <Grid
          heads={["요청 순서", "받아야 할 자료", "빠져 있으면"]}
          rows={[
            [
              "공정 검토",
              "수은 무첨가·교차 오염 방지 이력, 재료 성분, 누설 측정 한계와 차폐·회수 방법",
              "제작 보류. 가정 반입 제외",
            ],
            [
              "최소 시험",
              "닉시관은 단일 숫자 한 개, 조명은 입자 충격을 견디는 고정 시험대 검토",
              "누설·균열·흑화가 생기면 공정 검토로 복귀",
            ],
            [
              "비교 견적",
              "닉시관은 2종 × 3개, 조명은 3종 × 3개. 준비비와 단가, 시험·차폐·세금·운송비",
              "항목이 빠지면 총액 판정 보류",
            ],
            [
              "후속 시험",
              "24 h·100 h 열화, 분광, 불량 재제작과 회수 비용을 분리",
              "기본 시험이 실패하면 집행하지 않음",
            ],
          ]}
        />
        <p>
          전극 STEP 파일은 금속 부품의 3차원 형상입니다. 지지대, 용접, 유리 관통부와 밀봉을 설계할 수 있는지
          업체가 먼저 확인해야 합니다. 충전 가스의 순도·조성, 절대압과 온도, 조립 공차와 누설 시험 결과는
          시편마다 요청합니다. 받은 견적은 가정용 5만 원과 별도 예산으로 판단하세요.
        </p>
        <div className="actions">
          <Download file="request.txt">제작·시험 문의서</Download>
          <Link className="btn" href="/nixie#r1">
            전극 도면 고르기 <Icon name="arrow" />
          </Link>
        </div>
      </Section>
      <Section id="strike" n="05 / 07" title="전문 시험 A · 가장 켜기 힘든 숫자를 찾습니다">
        <p>
          점화 전압은 꺼진 관에서 방전이 처음 시작될 때 양단에 걸린 전압입니다. 유지 전압은 그 뒤 빛이
          안정됐을 때 잽니다. USB 입력과 관 양단 사이에 전압을 높이는 회로가 있으면 양쪽 수치가 다릅니다.{" "}
          <Link href="/discharge">기체가 빛을 내는 과정</Link>에서 구분을 확인하세요.
        </p>
        <div className={styles.comparison}>
          <figure>
            <Figure name="insert-8-49" alt="R1 전극 앞면에 놓인 양극 망 한 장" />
            <figcaption>R1 · 망이 맨 앞에 한 장</figcaption>
          </figure>
          <figure>
            <Figure name="split-8-49" alt="R2 숫자 사이에 자리한 두 양극 망" />
            <figcaption>R2 · 망이 두 곳으로 분리</figcaption>
          </figure>
        </div>
        <ol>
          <li>
            <b>공정부터 시험합니다.</b> 단일 숫자 시편이 새지 않고 순수 네온에서 점화되는지 확인합니다. 방전이
            한 점에 몰리거나 검게 변하면 다층 제작을 멈춥니다.
          </li>
          <li>
            <b>망 배치만 비교합니다.</b> R1은 맨 앞에 한 장, R2는 두 번째와 아홉 번째 숫자 뒤에 각각 한 장을
            둡니다. 숫자 순서·전극 표면·가스·압력은 맞춥니다. R4는 숫자와 망 모양도 바뀌어서 이 전압 비교에서
            뺍니다.
          </li>
          <li>
            <b>검사 조건을 고정합니다.</b> 시험실이 암실 대기 시간, 전압 상승률, 전류 제한, 점화로 인정할
            신호와 대기 한도를 먼저 기록합니다. 관 6개에서 숫자 10개를 20번씩 확인합니다. R2는 같은 전위에 둔
            두 망의 전류를 별도로 읽습니다. 한 망에만 전류가 흐르면 분할 효과를 재검토합니다.
          </li>
          <li>
            <b>실패를 지우지 않습니다.</b> 미점화와 다른 숫자의 동시 점등은 각각 실패로 기록합니다. 전부
            정상일 때만 각 관의 숫자별 전압 20개를 작은 순서로 놓고 19번째 값을 취합니다. 이 값이 표본의
            95백분위입니다. 구조마다 30개 값 중 가장 큰 값을 비교합니다.
          </li>
        </ol>
        <LabSheet kind="strike" />
        <p>
          예를 들어 R1의 최악값이 160 V라면 15% 낮춘 문턱은 136 V입니다. R2가 132 V이면 상대 목표를 넘었지만
          120 V에는 아직 12 V가 남습니다. 판독률이 떨어지거나 특정 숫자만 어두워지면 전압이 낮아도 채택하지
          않습니다.
        </p>
        <p>
          <b>다음 변경은 한 번에 한 가지입니다.</b> 구조가 유망하면 같은 구조에서 순수 네온과 조성이 확인된
          네온·아르곤 혼합 기체를 비교합니다. 점화 지연이 큰 경우에는 같은 관의 암실 대기와 외부 광원 조건을
          분리해 봅니다. <Link href="/nixie#trial">후속 비교와 기각 조건</Link>
        </p>
      </Section>
      <Section id="flash" n="06 / 07" title="전문 시험 B · 빛이 관 안에서 났는지 확인합니다">
        <p>
          기체만 넣은 빈 셀이 움직일 때도 카메라에 반짝임이 잡힐 수 있습니다. 빈 셀은 배경 반사를, 같은 지름의
          유리 구슬은 입자 움직임만으로 생길 수 있는 효과를 확인합니다. 세 번째 조건이 지름 2.8 mm의 매끈한
          구리 한 알입니다. 셀마다 구슬을 바꿔 넣지 않고 조건별로 독립 밀봉한 세 개씩을 씁니다.
        </p>
        <Link href="/viewer?model=baro">3D 관찰실에서 유리와 구슬 위치 확인하기 →</Link>
        <Cameras />
        <ol>
          <li>
            <b>실험실에서 운동을 맞춥니다.</b> 이중 파편 차폐와 고정 시험대를 확인합니다. 셀에는 전원을
            연결하지 않고 외부 코일도 쓰지 않습니다. 같은 노출에서 30초 정지 영상을 먼저 얻습니다. 시험대 반전
            시각과 각도, 구슬 속도·충돌 횟수도 기록합니다. 같은 지름이어도 구리와 유리의 질량은 다릅니다.
          </li>
          <li>
            <b>반전마다 최대 한 번 셉니다.</b> <Link href="/lab#photo">영상 분석기</Link>에서 셀 시험을
            고릅니다. 중앙 밝기에서 옆 배경 밝기를 뺀 값이 평소 평균보다 5표준편차 이상 커지는지 봅니다.
            분석기는 작은 잡음에 대비해 최소 차이를 2로 두며 문턱을 초과한 구간의 시작을 찾습니다. 반전 뒤
            0.5초 안에 시작한 경우만 기록합니다. 시편별 영상 CSV와 반전 시각 20개를
            <Link href="/barometric#compare"> 반전별 판독기</Link>에서 대조한 뒤 아래 시험표로 옮깁니다.
          </li>
          <li>
            <b>반사와 포화를 먼저 거릅니다.</b> 자동 노출이 바뀌거나 가장 밝은 부분이 하얗게 뭉개지면
            재촬영합니다. 빈 셀도 반짝이면 외부 반사와 카메라 조건부터 확인합니다. 유리에서도 자주 보이면 입자
            공통 효과로 따로 추적합니다. 균열·분진·금속막·이상음이 생기면 즉시 중단합니다.
          </li>
        </ol>
        <LabSheet kind="flash" />
        <p>
          구리 셀 세 개가 각각 20회 중 16회 이상, 빈 셀과 유리 셀 여섯 개가 각각 1회 이하일 때만 구리 효과의
          후보로 남깁니다. 두 방향에서 발광 위치를 맞추고 분광기로 빛을 파장별로 나눠 충전 기체의 고유한 선과
          대조합니다. 외벽의 방전과 반사를 배제한 뒤 1 m에서 운동 시점을 모르는 세 명 중 두 명이 반복해서
          감지하는지 확인합니다.
        </p>
        <details>
          <summary>섬광이 너무 짧거나 충격이 문제가 되면</summary>
          <p>
            지름 2.8 mm 구리 한 알이 30 mm 내려올 때 중력이 제공하는 에너지는 약 30 μJ입니다. 0.5초 동안 평균
            0.1 lm을 내려면 가장 유리한 파장의 빛으로도 약 73 μJ가 필요합니다. 한 번의 낙하만으로 목표에 닿지
            못하므로 짧게 반응하는 장식물로 평가하거나 에너지 공급 방식을 바꿉니다.
          </p>
          <p>
            충격 문제에는 <Link href="/barometric#charge">관 밖에서 전하를 만드는 방식</Link>을 따로
            시험합니다. 시험실에서 모의 부하와 무수은 성분을 확인한 표시등부터 거쳐 밀봉 셀로 넘어갑니다. 지속
            시간이 짧으면 <Link href="/barometric#energy">시계의 탈진기</Link>로 외부 추의 낙하를 여러
            구간으로 나눕니다. 처음 높이가 같은 자유 회전과 비교해 섬광 횟수와 총 광량을 모두 기록합니다.
          </p>
          <p>
            실내에서 잔광이 더 오래 보여야 한다면{" "}
            <Link href="/barometric#relay">섬광을 감지해 LED를 켜는 방식</Link>도 비교할 수 있습니다. 중앙의
            실제 기체광과 둘레의 USB 조명을 각각 차단해 어느 쪽에서 얼마만큼의 빛이 나오는지 분리해서
            기록합니다.
          </p>
        </details>
      </Section>
      <Section id="finish" n="07 / 07" title="어디까지 성공했는지 남겨 두세요">
        <Grid
          heads={["말할 수 있는 결과", "필요한 증거", "다음 확인"]}
          rows={[
            [
              "집에서 판독·동작 확인",
              "필름 판독과 USB 반전 각각 18/20 이상, 대조 오인 1/20 이하",
              "날짜·관찰자가 달라도 같은지 반복",
            ],
            [
              "관 양단 점화 개선",
              "미점화·오점등 없이 R2의 최악값 15% 이상 감소, 판독률 유지",
              "120 V 이하 목표와 승압 없는 24 V 직접 점화를 각각 기록",
            ],
            [
              "기체 섬광 확인",
              "시편별 횟수, 두 방향 위치, 기체 분광선 일치, 외부 방전 배제",
              "1 m 관찰과 보정된 광량 측정",
            ],
            [
              "장식등 시제품 후보",
              "반전 뒤 0.5초 평균 광속 0.1 lm 목표와 눈으로 보이는 시간을 함께 확인",
              "장기 마모·누설·파손·감전 및 소비자 안전 검토",
            ],
          ]}
        />
        <p>
          광속은 사람이 볼 수 있는 빛의 총량을 눈의 파장별 감도에 맞춰 나타낸 값이며 단위는 lm입니다. 카메라
          영상의 픽셀 값은 이 단위로 바로 바꿀 수 없습니다. 측정실에 보정된 광속의 시간 기록을 요청합니다.
        </p>
        <p>
          닉시관은 최초, 24시간, 100시간 뒤 같은 전류에서 사진과 점화·유지 전압을 비교합니다. 판독률 저하,
          국소 발광, 흑화나 누설이 생기면 원인을 해결하기 전까지 실사용을 보류합니다. 조명은 시험실이 검토한
          하중 범위에서 최초, 100회, 1,000회 작동 뒤 각각 20회 다시 비교합니다. 관벽 상태와 발광 지연도
          기록합니다. 이 선별 시험으로 제품 수명이나 가정용 안전 적합성은 확정할 수 없습니다.
        </p>
        <p>
          원본은 <b>날짜 / 구조 / 시편 번호 / 회차</b> 순서로 보관하세요. 같은 폴더에 사용한 도면 버전,
          기체·노출·측정기 설정, 실패 기록, 원본 영상과 파형을 둡니다. 도면이나 시험 조건이 바뀌면 별도
          묶음으로 시작합니다.
        </p>
        <div className="actions">
          <Link className="btn primary" href="/lab#log">
            가정 시험 기록하기 <Icon name="arrow" />
          </Link>
          <Link className="btn" href="/library#files">
            도면과 연구 자료
          </Link>
        </div>
      </Section>
    </Paper>
  );
}
