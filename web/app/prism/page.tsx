import Link from "next/link";
import { Download, Figure, Section, Grid, Paper } from "../lab/ui";
import Assembly from "../study/Assembly";
import s from "../study/study.module.css";
import { Film, Path, Falling, Price, Sensitivity } from "./Optics";
import { critical, liquids, dryEdge, trace } from "./model";
import f from "./flow.json";
import checks from "./check.json";
import runs from "./sensitivity.json";

export const metadata = { title: "두 프리즘 사이를 흐르는 빛" };
const toc = [
  ["object", "오브제의 원리"],
  ["motion", "14초의 유동"],
  ["light", "전반사와 관찰각"],
  ["stack", "배치와 실물 도안"],
  ["home", "가정에서의 시험"],
  ["pin", "걸리는 방울과 자국"],
  ["compare", "기둥과 틈의 영향"],
  ["cost", "구매와 중단 기준"],
];
const pct = (v: number) => (100 * v).toFixed(1) + "%";
function Verification() {
  const min = Math.min(...checks.map((r) => r.overlap));
  const offset = Math.max(...checks.map((r) => Math.abs(r.center025_mm - r.center020_mm)));
  const count = checks.filter((r) => r.regions025 !== r.regions020).length;
  const worst = Math.max(...f.frames.map((r) => Math.abs(r[5] - r[4])));
  return (
    <details>
      <summary>두 해상도에서 정말 같은 모양이 나왔을까</summary>
      <p>
        각 칸에서 액체가 절반 이상을 차지할 때 젖었다고 판정합니다. 옆면으로 닿는 칸을 연결하고, 이 중 액체
        면적이 16 mm²보다 큰 덩어리를 셉니다. 두 계산의 젖은 영역을 0.05 mm 공통 눈금에 표시한 뒤 교집합을
        합집합으로 나누었습니다. 전부 같으면 100%, 전혀 겹치지 않으면 0%입니다.
      </p>
      <Grid
        heads={["격자", "단계", "처음 갈라짐", "마지막 분리 표본", "두 덩어리 이상"]}
        rows={[13, 14].map((i) => {
          const r = runs[i];
          return [
            r.dx + " mm",
            r.steps.toLocaleString("ko-KR"),
            r.first?.toFixed(2) + " s",
            r.last?.toFixed(2) + " s",
            r.splitSamples + " / 169",
          ];
        })}
      />
      <p>
        질량중심의 최대 차이는 {offset.toFixed(3)} mm로 작지만, 윤곽은 최저 {pct(min)}까지 어긋납니다. 큰 영역
        개수도 {count}시점에서 다릅니다. 두 계산에서 갈라짐과 재합류는 나타납니다. 초 단위로 정확한 분리
        시각이 필요하면 실물 영상과 같은 방식으로 비교해야 합니다.
      </p>
      <p>
        원래 유동 계산에서 부피 상대 편차의 최댓값은 {f.drift.toExponential(2)}입니다. 장면을 위해 칸의 계단
        모양을 다듬고 적분 부피가 맞도록 경계를 찾았습니다. 변환 뒤 가장 큰 부피 차이는 {worst.toFixed(3)}{" "}
        µL입니다. 옆에서 본 액체의 가장자리는 높이 방향으로 곧게 세운 근사입니다.
      </p>
    </details>
  );
}
export default function Page() {
  return (
    <Paper
      index="02 P2  /  PASSIVE OPTICS"
      title="흐름을 따라 열리는 빛"
      summary="프리즘 두 개 사이에 투명한 액체를 둡니다. 아래로 움직이는 방울이 빛의 길을 바꾸고, 중앙의 작은 기둥을 돌아 두 갈래로 나뉘었다가 다시 합쳐집니다."
      sections={toc}
    >
      <Section id="object" n="01 / 08" title="어떤 아름다움을 먼저 확인할까">
        <figure className={s.heroPic}>
          <Figure
            name="prism-room"
            alt="나무 책상 위 사각 프리즘 중앙으로 두 갈래의 은빛 무늬가 내려오는 모습"
          />
          <figcaption>
            2 mm 틈을 따라 흐르는 글리세린입니다. 은빛은 뒤에 밝게 비춘 명암 카드가 액체가 있는 구간을 통해
            보이면서 만들어집니다. 실내광에서 종이만 쓰면 더 어둡습니다.
          </figcaption>
        </figure>
        <p>
          실제로 금속이 흘러야만 만족스러운 경우에는 <Link href="/gallium">갈륨 합금 연구</Link>가 우선입니다.
          이 모형은 흐름과 빛의 관계를 집에서 낮은 비용으로 검증합니다. 수은, 액체 금속, 방전관, 펌프가
          들어가지 않습니다. 사용자가 방향을 바꿔 준 만큼만 중력이 일을 합니다.
        </p>
        <div className={s.subtle}>
          <p>
            <b>처음이라면 1개짜리부터.</b> 물 한 방울로 눈높이를 바꿀 때의 반짝임을 봅니다. 프리즘이 맞는지,
            방에서 반사가 어느 정도인지 확인하고 같은 부품을 다음 단계에 다시 사용합니다.
          </p>
          <p>
            <b>두 번째는 느린 흐름.</b> 양쪽에 투명한 벽이 있는 틈을 만들면 액체가 움직이는 영역이 커집니다.
            오래가는 밀폐 오브제로 쓰기 전에는 잔류막과 누설을 검증해야 합니다.
          </p>
        </div>
        <div className="actions">
          <Link className="btn" href="/prism/bubble">
            기포와 종이로 먼저 보기
          </Link>
          <Link className="btn primary" href="/prism/lens">
            물 한 방울로 시작
          </Link>
          <a className="btn" href="#motion">
            유동 보기
          </a>
          <Download file="flow-print.svg">두 장치 실물 도안</Download>
        </div>
      </Section>
      <Section id="motion" n="02 / 08" title="기둥에서 갈라지는 14초">
        <p>
          두 벽 사이의 액체가 차지하는 부피는 320 µL, 즉 0.32 mL입니다. 모형에서는 위쪽 끝에서 아래로 8.5 mm
          떨어진 곳에 원형으로 출발시켰습니다. 프리즘을 수직으로 놓으면 중력은 아래로, 벽과 액체 사이의 점성
          저항은 운동을 방해하는 쪽으로 작용합니다. 표면장력은 길게 늘어진 윤곽을 줄이는 쪽으로 작용합니다.
        </p>
        <Film />
        <p>
          처음은 위쪽의 한 덩어리입니다. 중앙에 도달하면 원기둥 양쪽으로 흐르고 밑에서 다시 만납니다. 9~11초
          사이의 윤곽을 자세히 보세요. 시간은 선택한 유체 물성과 단순화된 경계조건으로 계산한 값입니다.
          실물에서 방울이 완전히 멈춰 있을 가능성도 <a href="#pin">별도로 시험</a>합니다.
        </p>
        <Verification />
        <div className="actions">
          <Download file="prism-flow.csv">169개 장면</Download>
          <Download file="prism-check.csv">두 해상도 대조</Download>
        </div>
      </Section>
      <Section id="light" n="03 / 08" title="마른 곳은 검은 옆면, 젖은 곳은 밝은 뒤쪽">
        <p>
          아크릴 프리즘을 직각삼각형 모양의 투명한 블록으로 생각해 봅니다. 앞면을 똑바로 보면 안쪽 빗면을
          45°로 보게 됩니다. 마른 곳에서는 빛이 공기 틈으로 나가지 못해 옆면으로 꺾입니다. 그곳에 검은 종이를
          둡니다.
        </p>
        <p>
          글리세린이 두 빗면을 모두 적시면 전반사가 풀립니다. 뒷면에 세운 밝은 줄무늬가 그곳에서만 보입니다.
          표면으로부터 빛이 스스로 나오는 과정은 없습니다.{" "}
          <a href="https://openstax.org/books/college-physics/pages/25-4-total-internal-reflection">
            전반사와 임계각
          </a>
          을 이용한 수동 광학 장치입니다.
        </p>
        <Path />
        <p>
          정면 기준 마른 경계 임계각은 {critical(1).toFixed(2)}°, 글리세린은{" "}
          {critical(liquids.glycerol).toFixed(2)}°입니다. 관찰자가 왼쪽으로 약 {Math.abs(dryEdge).toFixed(1)}°
          넘게 가면 마른 면의 전반사가 깨질 수 있습니다. 오른쪽으로 조금 보는 배치에서 시작해 실제 시야를
          찾습니다.
        </p>
        <details>
          <summary>평평한 네 경계를 따라 계산하기</summary>
          <p>
            바깥 관찰각을 a라고 하면 프리즘 안쪽 각은 b = asin(sin a ÷ 1.49)입니다. 빗면에서는 45° + b로
            입사하고, 중간 매질의 굴절률이 n이면 임계각은 asin(n ÷ 1.49)입니다. 두 빗면이 평행하면 액체를 지난
            뒤 처음 진행 방향을 회복합니다. 그러나 위치는 옮겨 갑니다. 정면에서 글리세린으로 통과해도 약{" "}
            {trace(0, "glycerol").span.toFixed(2)} mm 옆의 영역까지 액체가 이어져야 합니다.
          </p>
          <p>
            공기·아크릴·중간층·아크릴·공기 순으로 네 번 만납니다. 두 편광별로 각 경계의 투과율을 곱하고
            마지막에 평균합니다. 옆면 경로에는 가운데 반사 한 번과 바깥 두 경계의 손실이 들어갑니다. 유체
            가장자리, 검은 기둥, 안쪽 다중 반사와 거친 표면은 이 중심 광선 비교에서 뺐습니다.{" "}
            <a href="https://www.cmu.edu/biolphys/smsl/teaching/IntermedOptics/IntOptics_data/lab%20manuals/Lab1%20-%20Fresnel.pdf">
              프레넬 반사율
            </a>
          </p>
          <p>
            장면을 그릴 때는 유체가 실제로 차지하는 영역마다 굴절률 비를 바꿨습니다. 공기와 맞닿은 쪽은 1.49,
            글리세린과 맞닿은 쪽은 1.49 ÷ 1.4746입니다. 물성이 바뀌는 면과 액체 옆벽을 따로 만들었으며 내부
            반사와 시차를 추적했습니다.
          </p>
        </details>
      </Section>
      <Section id="stack" n="04 / 08" title="서로 마주 보는 두 빗면">
        <Assembly kind="prism" />
        <p>
          자유 회전에서는 빗면의 간격과 기둥, 검은 판, 뒤쪽 무늬를 확인합니다. 내부를 관찰하기 위해 액체
          형상을 밝은 색으로 강조했습니다. 실제로 어떤 빛이 보일지는 광선 추적 보기에서 확인하세요.
        </p>
        <Grid
          heads={["부분", "명목 치수", "배치와 역할"]}
          rows={[
            ["직각 아크릴 2개", "직각 두 변과 길이 각 50 mm", "70.71 × 50 mm 빗면을 서로 마주 놓습니다."],
            ["간격재", "68 × 48 mm, 눌린 뒤 목표 2 mm", "빗면 가장자리를 따라 두 벽 간격을 정합니다."],
            ["액체가 지나는 구멍", "40 × 42 mm 팔각형", "양 끝에서 12 mm로 좁아져 액체를 가운데로 모읍니다."],
            ["중앙 기둥", "지름 8 mm · 높이 2 mm", "가운데에서 두 갈래로 나눕니다. 첫 시험에서는 뺍니다."],
            [
              "측면과 뒷면 종이",
              "각 50 × 50 mm",
              "왼쪽은 검은색, 뒤쪽은 줄무늬입니다. 뒤집어 조립했으면 두 카드 위치를 바꿉니다.",
            ],
          ]}
        />
        <p>
          도면은 프리즘 둘과 간격재, 기둥의 상대 위치를 고정합니다. 밀봉 용기나 뒤집을 수 있는 받침의 강도를
          보증하는 도면은 아닙니다. 외관 그림의 고정대와 볼트는 전시용 형상입니다.
        </p>
        <div className="actions">
          <Download file="prism.step">프리즘 STEP</Download>
          <Download file="flow-print.svg">1대1 실물 도안</Download>
        </div>
      </Section>
      <Section id="home" n="05 / 08" title="액체를 쓰기 전에 확인할 두 가지">
        <ol>
          <li>
            <b>크기와 투명도.</b>{" "}
            <a href="https://roroworld.kr/web/upload/NNEditor/20240412/13b94a614f72ec7112d1d3990f084a94.jpg">
              판매처 치수 그림
            </a>
            과 실제 물건의 양 직각 변·길이·빗면을 비교합니다. 한 변만 50 mm인 제품, 연마가 불균일해 비쳐
            보이지 않는 제품, 모서리가 파손된 제품은 제외합니다. 도안에 50 mm 눈금이 실제로 50 mm인지
            확인합니다.
          </li>
          <li>
            <b>검은 면과 밝은 면.</b> 쟁반에 미끄러지지 않는 받침을 놓고 빈 상태로 정렬합니다. 도안 05의 검은
            종이를 옆에, 무늬를 뒤에 두고 관찰합니다. 마른 곳 전체가 어두워지는 시점을 먼저 찾습니다. 두
            빗면이 직접 닿으면 마른 곳도 밝게 새어 나올 수 있습니다.
          </li>
        </ol>
        <figure className={s.heroPic}>
          <Figure name="prism-off" alt="글리세린이 아직 없는 프리즘 모형에서 대각면이 어둡게 보이는 모습" />
          <figcaption>
            물을 넣지 않는 대조 상태입니다. 배경의 선이 통째로 보이면 액체를 넣기 전에 각도를 바꿉니다.
          </figcaption>
        </figure>
        <h3>고정이 안정된 경우에만 소량 비교하기</h3>
        <p>
          시험은 전기 장치가 없는 쟁반 위에서 합니다. 집에서 날카로운 도구로 아크릴을 가공할 필요는 없습니다.
          도안 04대로 절단된 일체형 간격재와 평평하게 받쳐 주는 고정구를 확보하지 못했다면{" "}
          <Link href="/prism/lens">한 개짜리 광학 시험</Link>에 머뭅니다. 금속 클램프로 한 점을 세게 누르면
          판이 깨질 수 있습니다.
        </p>
        <p>
          처음에는 기둥 없이 아래 프리즘 빗면을 수평으로 놓고 간격재 안쪽에 깨끗한 글리세린을 소량 놓습니다.
          바늘 없는 눈금 도구로 양을 기록합니다. 위 프리즘을 고르게 올려 양면에 액체가 닿았을 때 뒷무늬가
          보이는지 먼저 봅니다. 모서리 누출이나 고정 불량이 있으면 수직으로 세우지 않습니다.
        </p>
        <p>
          흔들리지 않게 지지된 모형에서만 낮은 경사부터 천천히 바꾸고 초기 위치와 흐른 길이를 기록합니다. 도안
          03의 기둥을 쓸 때는 중심에서 밀려나지 않는지 확인합니다. 이동하면 그 회차는 제외합니다. 새거나
          흐려지면 즉시 쟁반에서 정리합니다. 시험액은 재사용하거나 먹지 않습니다. 열을 가하거나 가압하지
          않습니다. 시험 후 분리·세척해 말립니다.
        </p>
        <p>
          이 방식은 고정된 배치에서 관찰하는 단기 모형입니다. 낙하, 반복 반전, 어린이 접근과 장기 누출에 대한
          검증이 없는 동안 무인 사용이나 상시 전시를 권하지 않습니다. 실물 검증 전 발광판 대신 밝은 종이와
          간접광만 씁니다.
        </p>
      </Section>
      <Section id="pin" n="06 / 08" title="흐름이 멈추거나 뒤에 줄이 남는다면">
        <p>
          얇은 두 벽 사이의 흐름에서 마찰이 점성으로 결정되면 속도 척도는 ρgb² ÷ (12μ)입니다. b는 틈, μ는
          점도입니다. 글리세린의 대표값을 대입하면 약 2.92 mm/s입니다. 틈을 10% 넓히면 이 값은 21% 늘어납니다.
          동시에 방울이 두 면에 닿을 수 있는지도 다시 확인해야 합니다.
        </p>
        <Falling />
        <details>
          <summary>계산에 포함한 물성과 빠뜨리기 쉬운 자국의 부피</summary>
          <p>
            20°C 부근의{" "}
            <a href="https://www.itwreagents.com/download_file/sds/A2926/gb/sds_A2926_en.pdf">
              글리세린 대표 물성
            </a>
            을 참고해 밀도 1,260 kg/m³, 점도 1.41 Pa·s를 썼습니다.{" "}
            <a href="https://www.phexcom.com/Content/pdf/Glycerin.pdf">표면장력 63.4 mN/m, 굴절률 1.4746</a>을
            기준으로 합니다.{" "}
            <a href="https://ushamsi.people.ysu.edu/PSU/1-Fluid.pdf#page=28">공기 점도 1.81 × 10⁻⁵ Pa·s</a>
            와의 비는 약 0.000013입니다. 판매 제품의 성적서가 아니므로 온도와 물 함량이 다르면 흐름을 다시
            측정합니다.
          </p>
          <p>
            폭 w의 자국이 양쪽 벽에 각각 두께 h로 남으면 지나간 길이 L에서 2whL의 액체를 잃습니다. 기준 폭
            14.27 mm, 길이 25 mm에서 45 µm만 남아도 약 32 µL입니다. “처음에는 좋았는데 다음번부터 짧아졌다”는
            현상을 설명할 수 있는 크기입니다.{" "}
            <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC7116120/">좁은 틈의 얇은 막 연구</a>는 다른 유체
            쌍을 썼습니다. 45 µm는 시험 가정입니다.
          </p>
          <p>
            원형 투영 폭 w = 2√(V/πb)로 놓고 두 벽의 접촉선 저항을 2γw(cos θᵣ−cos θₐ)로 근사했습니다. 기울기가
            커지면 무게의 경사 방향 성분이 늘어납니다. 멈추는 각도와 움직이기 시작하는 각도를 실측해 식의 맞고
            틀림을 확인합니다. 평형의 고정력과 움직일 때의 잔류막은 서로 다른 가설입니다.
          </p>
        </details>
      </Section>
      <Section id="compare" n="07 / 08" title="두 갈래를 결정하는 기둥과 출발점">
        <p>
          <b>먼저 출발점을 맞춥니다.</b> 도안 03과 04의 붉은 십자는 유로 윗단에서 8.5 mm 아래입니다. 붉은
          점선은 320 µL가 간격 2 mm를 채울 때의 이상적인 윤곽입니다. 이 위치에서 좌우 대칭으로 출발하면 7.5초
          뒤 왼쪽에 약 절반이 있습니다. 시작점을 오른쪽으로 4 mm 옮기면 격자 0.40 mm에서{" "}
          {pct(runs[16].midLeft)}, 0.20 mm에서 {pct(runs[31].midLeft)}만 남았습니다. 같은 시점에 측정한 이
          편향은 두 해상도에서 일치합니다. 두 덩어리가 유지된 기간은 크게 달라졌습니다.
        </p>
        <Grid
          heads={["지름과 출발점", "0.40 mm 격자", "0.25 mm 격자", "0.20 mm 격자"]}
          rows={[
            ["6 mm · 중앙", 17, 27, 29],
            ["8 mm · 중앙", 8, 13, 14],
            ["10 mm · 중앙", 18, 28, 30],
            ["8 mm · 오른쪽 4 mm", 16, -1, 31],
          ].map(([name, ...cases]) => [
            name,
            ...cases.map((j) => (+j < 0 ? "미계산" : runs[+j].splitSamples + " / 169")),
          ])}
        />
        <p>
          같은 320 µL와 간격 2 mm, 점도비 0.000013에서 두 번째 덩어리가 16 mm²보다 큰 시점을 셌습니다. 지름 6
          mm 기둥은 거친 격자에서 분리가 보이지 않다가, 더 잘게 나누면 짧게 갈라집니다. 지름 8 mm와 10 mm의
          순위도 격자에 따라 바뀝니다. 첫 시편은 가운데 값인 8 mm로 두고 지름 변경 전에 출발점을 표시합니다.
          분리 시각과 횟수는 영상으로 다시 셉니다.
        </p>
        <Sensitivity />
        <details>
          <summary>흐름을 계산한 순서와 제외한 물리</summary>
          <p>
            틈 방향으로 평균한 다르시 흐름에서는 압력차, 중력, 표면 곡률이 만드는 압력이 유체의 이동을
            결정합니다.{" "}
            <a href="https://doi.org/10.1029/2007WR006158">얇은 틈을 따라 중력으로 움직이는 방울</a>을
            참고했습니다. 각 칸에서 유입과 유출이 맞도록 압력을 구한 다음 액체 비율을 이웃한 칸으로 보냅니다.
          </p>
          <p>
            액체와 공기가 함께 있는 칸에서는 비율에 맞는 직선 경계를 복원해 한 시간 간격에 넘어간 면적만
            계산합니다.{" "}
            <a href="https://www.sciencedirect.com/science/article/pii/S0021999109006974">
              Weymouth와 Yue의 부피 보존법
            </a>
            처럼 두 방향 이송에 같은 중앙 액체 판정을 씁니다. 격자 0.25 mm에서{" "}
            {f.steps.toLocaleString("ko-KR")}번 계산하고 매초 12장으로 추렸습니다.
          </p>
          <p>
            기체 밀도, 두께 방향의 곡률 변화, 접촉각 이력과 얇은 잔류막은 유동 계산에 들어가지 않았습니다.
            실물에서 기둥 없이 시작 각도와 중심 하강을 먼저 재고, 같은 양의 두 번째 통과에서 잔류 막을
            확인하는 이유입니다. 표의 큰 점도비 조건은 계산을 단순화한 대조군입니다. 설계 비교에는 점도비가
            같은 경우를 고릅니다.
          </p>
        </details>
        <Download file="prism-sensitivity.csv">전체 조건과 첫 분리 시점</Download>
      </Section>
      <Section id="cost" n="08 / 08" title="5만 원 안에서 어디까지 확인할 수 있을까">
        <p>
          기본값은 2026년 12월에 확인한{" "}
          <a href="https://roroworld.kr/product/투명-아크릴-프리즘-직각-프리즘-50mm/16961/">
            프리즘 개당 8,400원
          </a>
          과{" "}
          <a href="https://www.serimfood.kr/goods/goods_view.php?goodsNo=1000000350">
            99.5% 이상 글리세린 4,400원
          </a>
          , 각각의 기본 배송비 4,400원과 3,500원입니다. 실리콘 시트는 2 mm 원단 예산입니다.{" "}
          <a href="https://stores.auction.co.kr/inoworkers/List?Category=23280000&CategoryType=General&DisplayType=List&IsFreeShipping=False&MaxPrice=0&MinPrice=0&Page=0&PageIndex=0&PageSize=120&SortType=LowestPrice&isStarDeliveryItem=False">
            다른 판매 목록
          </a>
          에서는 8,900원에 배송비 5,000원도 보입니다. 판매자와 옵션에 따라 달라집니다.
        </p>
        <Price />
        <p>
          기본값으로 여유는 205원입니다. 시트 배송만 5천 원이면 51,750원이 됩니다. 맞춤 재단, 새 고정구, 추가
          배송 중 하나만 있어도 한도를 넘을 수 있습니다. <b>완제품의 비용 기준은 여전히 미통과</b>입니다.
          앞에서 아낀 금액을 중복으로 세지 않도록 프리즘을 한 개씩 따로 주문했다면 두 번째 배송도 합산하세요.
        </p>
        <p>
          선별 기준으로 10회 중 최소 8회는 의도한 위치에서 양쪽에 분명한 통로가 생기고 다시 한 덩어리가 되며,
          같은 길이를 갈 때 마지막에 필요한 기울기와 시간, 남는 면적을 기록합니다. 한 번이라도 새면 해당 고정
          방식은 중단합니다. 금속에 가까운지의 판단은 카드를 바꿔 가며 같은 관찰자에게 따로 받습니다.
        </p>
        <div className="actions">
          <Link className="btn" href="/prism/bubble">
            기포와 종이로 먼저 보기
          </Link>
          <Link className="btn primary" href="/prism/lens">
            저렴한 1개짜리 모형
          </Link>
          <Link className="btn" href="/gallium">
            갈륨 합금의 장벽
          </Link>
          <Link className="btn" href="/action-plan">
            실행 계획
          </Link>
        </div>
      </Section>
    </Paper>
  );
}
