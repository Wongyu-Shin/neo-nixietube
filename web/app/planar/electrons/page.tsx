import Link from "next/link";
import { Paper, Section, Grid, Figure, Download } from "../../lab/ui";
import Assembly from "../../study/Assembly";
import s from "../../study/study.module.css";
import { Compare, Energy, Letters, Resolution, Current, Span } from "./Beam";
import data from "../events.json";
import spectrum from "../spectrum.json";
import { pct, rowsName } from "./model";

export const metadata = { title: "24 V에서 네온으로 숫자를 그릴 수 있을까" };
const toc = [
  ["idea", "숫자판을 양극으로"],
  ["voltage", "24 V의 의미"],
  ["shape", "한 줄과 네 줄"],
  ["collisions", "어떤 충돌이 빛날까"],
  ["ten", "숫자 열 개 비교"],
  ["current", "쓸 수 있는 밝기"],
  ["model", "발광 부피를 회전"],
  ["checks", "계산 검증과 원자료"],
  ["handoff", "실물로 넘어갈 조건"],
];
const source =
  "https://github.com/UTA-NURES/PyGasMix/blob/5f056fe099fba1c25ba22d2aa8f88a93992c0231/PyGasMix/Gases/";
const patent = "https://patentimages.storage.googleapis.com/64/7b/37/ee5658952263cf/US4156164.pdf#page=2";

function Geometry() {
  return (
    <div className={s.plot}>
      <svg
        viewBox="0 0 620 296"
        role="img"
        aria-label="옆에서 본 작은 구간. 위 전자원에서 전자가 나오고 네온 원자가 숫자 바로 앞에서 빛을 내며 전자가 아래 숫자로 갑니다."
      >
        <defs>
          <marker
            id="dir"
            viewBox="0 0 10 10"
            refX="8.5"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto"
          >
            <path d="M0 0 10 5 0 10Z" fill="#91cbd9" />
          </marker>
        </defs>
        <rect x="30" y="19" width="557" height="11" rx="3" fill="#304754" />
        {[98, 233, 368, 503].map((x) => (
          <rect key={x} x={x} y="69" width="19" height="14" rx="2" fill="#c8d0cf" />
        ))}
        <text x="30" y="56" fontSize="18">
          위에서 관찰 · 전자를 내보내는 띠 0 V
        </text>
        <text x="34" y="158" fontSize="18">
          1.5 mm
        </text>
        <path d="M107 86V203m-5-116h10m-10 116h10" stroke="#a5aebb" fill="none" />
        <path
          d="M240 84l-8 13 15 9 -7 12 14 11 -6 8 20 6 -7 8 13 13 -17 4 21 7 6 11"
          stroke="#95d6df"
          strokeWidth="2.1"
          fill="none"
          markerEnd="url(#dir)"
        />
        <path
          d="M375 84l-5 11 18 12 -8 10 17-8 6-14 3-11"
          stroke="#95d6df"
          strokeWidth="2"
          fill="none"
          markerEnd="url(#dir)"
        />
        <text x="414" y="131" fontSize="17">
          되돌아감
        </text>
        <circle cx="286" cy="190" r="16" fill="#ff9d4e" opacity=".19" />
        <circle cx="286" cy="190" r="6" fill="#ff994e" />
        <path
          d="M294 183l66-143m-8 10 8-10 1 15M280 185l-66-146m0 14 0-14 9 10"
          stroke="#ed8545"
          strokeWidth="1.6"
          fill="none"
        />
        <text x="350" y="178" fontSize="18" data-emphasis>
          들뜬 원자의 빛
        </text>
        <rect x="26" y="224" width="560" height="12" fill="#353b43" />
        {[124, 272, 448].map((x) => (
          <rect
            key={x}
            x={x}
            y="207"
            width="86"
            height="17"
            rx="2"
            fill={x === 272 ? "#e79553" : "#6b7784"}
          />
        ))}
        <text x="167" y="265" textAnchor="middle" fontSize="17">
          이웃 10 V
        </text>
        <text x="315" y="265" textAnchor="middle" fontSize="17" data-emphasis>
          숫자 24 V
        </text>
        <text x="491" y="265" textAnchor="middle" fontSize="17">
          이웃 10 V
        </text>
      </svg>
      <p className={s.quiet}>
        작동 순서를 옆에서 펼친 개념도입니다. 가느다란 띠의 표면에서 아래로 나온 전자를 셉니다. 띠 자체를
        가열하거나 코팅하는 설계와 지지대는 이 단면에 생략했습니다.
      </p>
    </div>
  );
}

export default function Page() {
  return (
    <Paper
      index="01 D  /  ELECTRON TRANSPORT"
      title="24 V에서 숫자가 보이려면"
      summary="같은 금속 숫자판에 전자를 거꾸로 보냅니다. 네온이 빛을 내는 장소를 찾고, 어떤 경우에 8의 가운데만 밝아지는지 전자의 움직임부터 따라갑니다."
      sections={toc}
    >
      <Section id="idea" n="01 / 09" title="전자를 받는 쪽을 숫자로 만든다">
        <figure className={s.heroPic}>
          <Figure
            name="emitter-room"
            alt="두 행의 금속 숫자와 가로로 걸린 띠 사이에서 8 앞의 네온이 빛나는 방 안의 모습"
          />
          <figcaption>
            네온 12 Torr, 전자원과 선택한 숫자의 전위차 24 V. 8 위에서 계산한 3차원 발광 분포를 조명과 함께
            광선 추적했습니다. 비교 장면끼리 노출을 맞췄습니다.
          </figcaption>
        </figure>
        <p>
          <Link href="/planar">평면 닉시관 P10</Link>은 선택한 숫자가 전자를 내보내는 음극입니다. 기체에서
          전자가 늘어나고 양이온이 돌아와 다음 전자를 꺼내야 스스로 빛이 이어집니다. 낮은 전압에서는 이 과정이
          막힙니다.
        </p>
        <p>
          다른 경로를 시험합니다. 앞쪽에서 계속 전자를 공급하고, 열 개의 숫자 중 하나에 높은 전위를 줍니다.
          전자는 그 숫자를 향해 가속합니다. 충분한 에너지를 얻은 뒤 네온과 부딪히면 획에 가까운 곳에서 빛을 낼
          수 있습니다. 숫자판 도안을 재사용하고, 앞에 놓았던 비스듬한 망 자리에 평행한 전자원을 비교합니다.
        </p>
        <p className="call">여기서는 전자 하나의 첫 비탄성 충돌로 시작합니다. 뒤따르는 전자가 앞선 전자에 밀리는 효과, 열선 표면과 회로까지 포함한 <Link href="/planar/comb/field">다음 설계의 전자 수송</Link>과 <Link href="/planar/comb">두 행 표시판</Link>에서 실제로 고정할 형상을 비교할 수 있습니다.</p>
        <Geometry />
        <p>
          <b>이 경로의 분류는 외부 전자 공급식 네온 표시기입니다.</b> 실제 열음극은 가열해서 전자를 꺼내는
          부품입니다. 계산은 전자가 이미 나온 상태에서 시작합니다. 가열 전력, 방출량, 열팽창과 전자원 수명은
          제작 난이도에 추가됩니다. 외부 전자 공급을 끊어도 전극 전압만으로 방전을 유지하는 냉음극 닉시관의
          기록과 분리합니다.
        </p>
        <div className={s.rel}>
          <a href="#shape">한 줄과 네 줄의 차이</a>
          <a href="#ten">숫자 선택</a>
          <a href="#current">전류 계산기</a>
          <a href="#model">3D 관찰</a>
          <a href="#handoff">실물 시험</a>
        </div>
      </Section>
      <Section id="voltage" n="02 / 09" title="빛을 낼 에너지와 다음 전자를 낼 에너지">
        <p>
          전자 하나가 전위차 1 V를 지나며 얻는 에너지를 1 전자볼트(eV)라고 합니다. 전자 하나가 24 V의 차이를
          전부 지나면 충돌로 잃기 전까지 최대 24 eV를 더 얻습니다. 실제로는 도착 전에 여러 번 부딪히고, 출발할
          때 가진 에너지도 조금 있습니다.
        </p>
        <Grid
          heads={["순수 네온의 변화", "필요 에너지", "뒤따르는 일"]}
          rows={[
            [
              "3s 상태가 됨",
              "약 16.62 eV부터",
              "에너지를 저장하거나 자외선 등을 냅니다. 아래의 직접 가시광 계산에 넣지 않습니다.",
            ],
            ["3p 상태가 됨", "18.382~18.966 eV", "3s로 내려오면서 여러 파장의 빛을 낼 수 있습니다."],
            ["첫 이온화", "21.565 eV 부근", "전자 한 개가 더 생깁니다. 이온의 귀환과 별개입니다."],
          ]}
        />
        <p>
          들뜸은 원자가 전자를 잃지 않고 더 높은 에너지 상태로 가는 현상입니다.{" "}
          <a href="https://physics.nist.gov/PhysRefData/Handbook/Tables/neontable1.htm">
            NIST의 이온화 에너지
          </a>
          보다 낮은 전압에서도 빛이 검출될 수 있습니다. 어느 전압에서 얼마나 보일지는 경로와 충돌 확률이
          결정합니다.{" "}
          <a href="https://mail.ipb.ac.rs/~sasha/papers/Dujko_12_epjd_FH_in_Neon.pdf">
            네온 프랑크–헤르츠 실험의 수송 해석
          </a>
          은 약 18 V 간격이 보이는 현상을 특정 한 준위의 우세로 해석하는 오류도 짚습니다.
        </p>
        <details>
          <summary>1979년 열음극 특허에는 어느 전압이 적혀 있을까</summary>
          <p>
            <a href="https://patents.google.com/patent/US4156164A/en">미국 특허 US4156164A의 그림 5 설명</a>
            에는 약 1 Torr의 네온과 아르곤 0.5%에서 24 V 부근의 발광과 그보다 높은 양극 전압의 필요가 모두
            등장합니다. <a href={patent}>첫 도면의 표 I</a>의 다른 예는 아르곤 0.7%, 8 Torr, 선택 시간 1/13,
            양극 +38 V입니다. 음의 바이어스도 등장하므로 전극 사이 최대 전위차를 정하려면 공통 기준과 파형을
            알아야 합니다.
          </p>
          <p>
            여기서는 순수 네온을 놓았습니다. 특허의 작은 방전 구멍과 별도 제어망도 없습니다.{" "}
            <a href="https://patents.google.com/patent/US6509693">형광 표시관 필라멘트의 선행 사례</a>에는 수
            µm에서 수십 µm의 가는 심선과 전자 방출층이 나옵니다. 여기서 쓰는 0.20 mm 띠는 위치와 가림을
            계산하기 위한 가상 전자원입니다. 같은 전류를 내는 실물 부품을 확보했다는 뜻은 아닙니다.
          </p>
        </details>
      </Section>
      <Section id="shape" n="03 / 09" title="가장 밝은 한 줄이 8을 지워 버리는 이유">
        <p>
          각 행의 높이 14.4 mm 안에 폭과 두께 0.20 mm인 가로 띠를 같은 간격으로 배치합니다. 한 줄이면 8의
          가운데를 가로지릅니다. 네 줄이면 중심에서 위아래로 1.8 mm와 5.4 mm입니다. 각 장면에 보내는 전자의
          총수는 같습니다.
        </p>
        <Compare />
        <p>
          한 줄은 광량이 가운데에 몰립니다. 네 줄에서 전압을 20 V로 낮추면 획 가까이까지 와야 들뜰 수 있어
          얇고 어둡습니다. 30 V로 올리면 중간에도 에너지를 얻어 윤곽 밖에서 먼저 빛날 수 있습니다. 선택 기준에
          총광량과 모양을 함께 넣은 이유입니다.
        </p>
      </Section>
      <Section id="collisions" n="04 / 09" title="같은 에너지를 받아도 눈에는 다르게 보인다">
        <p>
          전자와 네온 원자가 부딪힐 가능성을 면적 단위로 나타낸 값이 충돌 단면적입니다. 에너지별로 단면적이
          달라집니다. 탄성 충돌은 주로 전자의 방향을 바꾸고, 비탄성 충돌은 원자를 들뜨게 하거나 이온화하는 데
          에너지를 씁니다.
        </p>
        <p>
          충돌 전의 전자가 에너지를 모두 얻더라도, 이 계산의 최고 전압 30 V와 초기 에너지 1 eV 이하에서는
          16.62 eV를 두 번 쓸 수 없습니다. 그래서 첫 비탄성 충돌에서 멈춥니다. 이미 들뜬 원자와 다시
          충돌하거나 높은 준위에서 여러 단계를 거쳐 빛나는 경로는 별도 실험 대상입니다.
        </p>
        <Energy />
        <p>
          3p에는 에너지가 약간씩 다른 상태 열 개가 있습니다. 분광학의 전통적인 파셴 표기 2p₁₀~2p₁을 함께
          적었습니다. 이 표기에서 2p₁₀은 3p 중 가장 낮은 준위입니다. 원자가 아래 상태로 내려가는 길이 여러
          개면 각 길의 자연 방출률 A를 그 출발점에서 나가는 A의 합으로 나눠 확률을 정합니다.
        </p>
        <details>
          <summary>들뜸 횟수에서 광속을 얻는 단위 계산</summary>
          <p>
            전자가 한 초에 1 C만큼 흘러가는 전류가 1 A입니다. 전자 수로 바꿀 때 나누는 기본전하와 광자
            에너지를 eV에서 J로 바꿀 때 곱하는 기본전하가 상쇄됩니다. 입사 전자 한 개당 어떤 빛의 광자가 평균
            q개 나오면 파장별 광속은 전류 1 A당 683 × q × 광자 에너지(eV) × V(λ) lm입니다.
          </p>
          <p>
            V(λ)는 밝은 환경에 적응한 사람 눈의 파장별 감도입니다. 붉은색의 긴 파장은 같은 광자 수로도 어둡게
            보입니다. 자연 방출만 있는 경우를 기준으로 삼았습니다. 기체의 충돌 소광, 창의 흡수, 다른 준위에서
            내려오는 빛과 어두운 곳에서 달라지는 감각을 모두 반영한 실측 휘도는 따로 기록해야 합니다.
          </p>
          <Grid
            heads={["준위", "들뜸 eV", "주요 파장 nm", "수명 ns", "한 번당 lm/A"]}
            rows={spectrum.levels.map((v, i) => [
              "2p" + (10 - i),
              v.ev.toFixed(4),
              v.best.toFixed(2),
              v.ns.toFixed(2),
              v.lm_A.toFixed(2),
            ])}
          />
          <p>
            주요 파장은 해당 준위의 분기 확률이 가장 큰 선입니다. 수명은 선택한 3p→3s 전이의 A 합의
            역수입니다. 마지막 열은 모든 입사 전자가 그 준위를 한 번씩 들뜨게 한다고 놓은 값입니다.{" "}
            <a href="https://www.nist.gov/pml/atomic-spectra-database">NIST ASD</a>의 중성 네온과{" "}
            <a href="https://doi.org/10.25039/CIE.DS.dktna2s3">CIE 시감도 자료</a>를 이용했습니다.
          </p>
        </details>
      </Section>
      <Section id="ten" n="05 / 09" title="같은 네 줄에서 열 개의 숫자가 모두 읽힐까">
        <p>
          0.10 mm 간격으로 정면 지도를 만들고, 전자원에 가린 점을 지웁니다. 획 전체 면적에 고르게 빛을 나눈
          경우를 기준으로 두고, 각 지점이 그 평균의 20%를 넘기는지 확인합니다. 얼룩이 있거나 불이 빠진 구간을
          찾기 위한 선별 규칙입니다.
        </p>
        <Letters />
        <Grid
          heads={["형태", "열 숫자 중 가장 낮은 획 통과율", "가장 낮은 일치도"]}
          rows={[0, 3, 4, 6].map((rows) => {
            const tests = data.labels.filter((a) => a.rows === rows);
            return [
              rowsName(rows),
              pct(Math.min(...tests.map((a) => a.covered)), 2),
              pct(Math.min(...tests.map((a) => a.match)), 2),
            ];
          })}
        />
        <p>
          획 통과율 95%, 일치도 90%를 임시 기준으로 두면 가로선 후보 중 가장 줄 수가 적은 것은 네 줄입니다.
          여섯 줄과 기존 망은 모양에서 앞섭니다. 구동 전력이나 가공비가 선 개수에 비례한다고 확정할 수는
          없습니다. 특히 망 전체를 고르게 가열하는 부담은 따로 평가해야 합니다.
        </p>
        <details>
          <summary>지도와 모양 일치도의 정의</summary>
          <p>
            정면의 빛을 12 × 14.4 mm 화면에 투영했습니다. 격자별 밝기를 읽을 때는 표준편차 0.25 mm인 가우스
            분포로 주변에 나눕니다. 실제 카메라의 초점 번짐이나 사람의 시력 측정값은 아닙니다. 화면에 표시할
            때만 약한 부분을 보기 쉽도록 로그 눈금을 씁니다.
          </p>
          <p>
            획에 고르게 분배한 기준 지도를 a, 계산 지도를 b라 합니다. 같은 방식으로 두 지도를 부드럽게 합니다.
            기준은 전체 면적으로, 계산값은 전자원에 가려지지 않은 광속 전체로 나눠 정규화합니다. 화면 밖으로
            나간 빛은 다시 채우지 않습니다. 일치도는 각 칸에서 √(a × b)를 구해 모두 더한 뒤 제곱한 값입니다.
            두 지도가 같고 화면 밖 손실이 없으면 1입니다. 지나치게 어두운 글자도 분포만 같으면 높은 점수를
            얻습니다.
          </p>
        </details>
      </Section>
      <Section id="current" n="06 / 09" title="전류를 늘려 해결할 수 있을까">
        <p>
          한 칸에 전자를 몰아 보내려면 방출 위치를 선택하는 장치가 필요합니다. 긴 띠를 통째로 쓰면 부품 수를
          줄일 수 있지만, 선택하지 않은 숫자 앞에서도 전자가 나옵니다. 한 칸, 한 행, 전체에서 출발시킨 결과를
          같은 총전류로 비교합니다.
        </p>
        <Span />
        <p>
          광속은 모든 방향으로 나간 빛의 합입니다. 획 위에서 나온 광속을 모든 방향에 똑같이 나눠 보려면 4π로
          나눕니다. 이 값을 정면의 금속 획 면적으로 나눈 것이 여기서 비교하는 휘도입니다. 정면에서 가린 경로는
          이미 제외했습니다. 창 손실과 주변 반사는 이 수치에 들어가지 않습니다.
        </p>
        <Current />
        <details>
          <summary>숫자 앞에 전자가 쌓이면 달라지는 전압</summary>
          <p>
            전자도 전기장을 만듭니다. 기체 안에 머무는 전하를 공간전하라 합니다. 앞에서 정한 전위에 전자를
            하나씩 보내는 계산은 그 영향이 작을 때 유효합니다. 첫 비탄성 충돌 또는 경계 도달까지 걸린 시간에
            전류를 곱하면 그 단계에 머문 평균 전하를 추정할 수 있습니다.
          </p>
          <p>
            간격 d인 평행판에서 전하를 가로로 균일하게 편 한 층이 높이 z에 있으면, 중앙 전위 변화의 크기는
            전하량을 면적과 진공 유전율로 나눈 뒤 min(z, d−z)/2를 곱한 값입니다. 각 전자의 짧은 비행 구간마다
            중간 높이로 계산하고 시간을 곱해 누적합니다. 전하 위치가 모두 중앙이면 가중치는 d/4입니다.
          </p>
          <p>
            가로로 고르게 펴는 가정은 전자원 주변의 집중을 희석합니다. 첫 충돌 후 남은 전자와 더 오래 머무는
            양이온도 전위를 바꿉니다. 위 값은 첫 구간 전자의 영향 크기를 가늠하는 비교입니다. 실물에서는 같은
            전압에서 방출 전류를 두 배로 바꿨을 때 광속과 파장 분포가 얼마나 변하는지 재야 합니다.
          </p>
        </details>
      </Section>

      <Section id="model" n="07 / 09" title="전극과 빛을 옆에서 보면">
        <Assembly kind="emitter" />
        <p>
          숫자를 바꾼 뒤 근접 보기와 측면을 선택해 보세요. 불이 난 곳은 금속 표면에서 앞쪽으로 퍼집니다. 층을
          떼면 원래 전기장이 성립하지 않아 빛을 숨깁니다. 글자 모양과 앞쪽 가로선의 입체 가림은 남겨 둡니다.
        </p>
        <details>
          <summary>계산 점을 발광 부피로 바꾸는 방법</summary>
          <p>
            숫자 8의 각 장면은 225만 개의 출발 전자, 나머지 숫자는 각각 67만 5천 개에서 직접 3p로 간 위치를
            모았습니다. 4줄 24 V의 8에서는 23,846회입니다. 0.1 mm 정육면체마다 준위별 방출 확률과 광자
            에너지를 곱한 뒤 <a href="https://doi.org/10.25039/CIE.DS.xvudnb9b">CIE 1931 표준 관찰자</a>의 세
            자극값으로 합산했습니다.
          </p>
          <p>
            위치를 매끄럽게 잇는 분포의 표준편차는 면 방향 0.135 mm, 깊이 방향 0.08 mm입니다. 이 폭은 통계
            잡음을 줄이는 선택입니다. Cycles는 세 자극값을 선형 RGB로 변환한 120 × 144 × 15칸을 사용합니다.
            화면 밖의 음수 색 성분은 잘라냈습니다. 유리와 금속에서 반사·굴절하는 광선에 부피 발광을 더합니다.
            노출과 렌즈 번짐은 비교용으로 정했고, 수치 표는 그 효과를 적용하기 전 결과입니다.
          </p>
          <p>
            자유 회전에서는 60 × 72 × 15칸 밝기와 숫자별 평균 색을 씁니다. 한 시선에 36개 표본을 적분하고
            금속의 가림을 처리합니다. 창의 다중 반사까지 포함한 모습은 광선 추적에서 볼 수 있습니다. 저장하는
            GLB에는 금속과 창이 들어가며, 빛은{" "}
            <a
              href={
                process.env.NEXT_PUBLIC_BASE_PATH
                  ? process.env.NEXT_PUBLIC_BASE_PATH + "/optics/emitter.bin"
                  : "/optics/emitter.bin"
              }
              download
            >
              부피 파일
            </a>
            을 웹에서 따로 읽어 겹칩니다.
          </p>
        </details>
      </Section>
      <Section id="checks" n="08 / 09" title="어디까지 숫자를 믿을 수 있을까">
        <p>
          계산 격자 크기, 격자를 나누는 방향, 탄성 충돌 때 방향을 정하는 방식을 바꿔 다시 쐈습니다. 네 줄에서
          가로 격자를 절반으로 줄이면 획 위 광속은 약 15% 커집니다. 같은 표본을 반복했을 때 생기는 흔들림보다
          큰 차이입니다. 출력의 소수점보다 조건을 바꿔도 유지되는 순위를 봅니다.
        </p>
        <Resolution />
        <details>
          <summary>전위, 충돌, 단면적을 재계산하는 순서</summary>
          <ol>
            <li>
              가로 72, 세로 40 mm 영역에서 숫자의 윗면과 띠 아랫면 사이가 1.5 mm가 되도록 둡니다. 도체에는
              각각 정해진 전위를 주고 바깥 상자에서 수직 전기장을 0으로 둡니다. 접속 발을 가린{" "}
              <Link href="/planar#check">P10 정전기 계산</Link>과 같은 방법으로 전위를 풉니다. 전자의 이동은
              두 면 사이에서만 셉니다. 빈틈으로 빠져나간 뒤 돌아오는 전자는 제외합니다.
            </li>
            <li>
              띠의 아래 표면 격자점에 균일한 확률을 줍니다. 초기 속도는 표면 법선과 가까울수록 자주 나오게
              정합니다. 열에너지 kT = 0.09 eV로 둔 유출 입자의 에너지 분포는 E exp(−E/kT)에 비례하며 1
              eV까지만 사용합니다. 전자원의 실제 방출량은 이 분포로 결정되지 않습니다.
            </li>
            <li>
              직육면체 칸마다 사면체 여섯 개를 만들어 각 내부의 전위를 선형 보간합니다. 그러면 한 조각에서는
              가속도가 일정해 다음 면까지 포물선으로 이동할 수 있습니다. 네온 원자는 처음에 정지한 것으로
              두고, 질량에 따른 반동을 계산했습니다.
            </li>
            <li>
              충돌 빈도는 원자 수밀도 × 단면적 × 속력입니다. 293.15 K의 이상기체 밀도를 씁니다. 가능한 최대
              빈도로 다음 후보 시각을 뽑은 뒤 실제 빈도에 비례해 채택합니다. 남는 경우에는 그대로 진행합니다.
              탄성 산란은 운동량 전달 단면적이 맞도록 평균 방향을 설정한 헤니에이–그린스타인 분포와, 운동량
              전달 단면적만 쓰는 등방 근사를 비교합니다.
            </li>
            <li>
              원자료는 <a href={source + "Setup_npy.py"}>PyGasMix의 네온 수치표</a>와{" "}
              <a href={source + "NEON.pyx"}>준위별 연장식</a>입니다. 45개 들뜸과 첫 이온화를 0.001 eV마다
              계산했습니다. 2p₇에 19.68, 18.70, 19.80 eV 순으로 나타나는 한 점을 제외했습니다. 그 점을 19.70
              eV라고 가정한 경우와의 차이는 탄성 충돌을 끈 평판 18조건에서 광속의 최대{" "}
              {pct(Math.max(...data.summary.correction.map((r) => Math.abs(r[4]))), 3)}입니다.{" "}
              <a href="https://www.sciencedirect.com/science/article/abs/pii/S0010465520301533">
                PyBoltz 검증 논문
              </a>
              의 결과가 여기서 작성한 별도 코드의 검증까지 대신하지는 않습니다.
            </li>
          </ol>
        </details>
        <details>
          <summary>직선 경로에서 독립 계산과 맞춰 보기</summary>
          <p>
            초기 속도와 탄성 충돌을 0으로 두고 평판을 쓰면, 각 에너지 구간의 전자가 지나는 거리는 일정합니다.
            그 구간에 들어온 전자의 비율에 1−exp(−수밀도 × 단면적 합 × 거리)를 곱합니다. 여기에 3p 단면적이
            차지하는 몫을 곱해 더한 값이 비교 기준입니다.
          </p>
          <Grid
            heads={["압력", "전압", "구간 적분", "표본 50만", "차이 ÷ 표준오차"]}
            rows={data.checks.map((v) => [
              v.p + " Torr",
              v.v + " V",
              pct(v.expected3p, 4),
              pct(v.first3p / v.n, 4),
              v.z.toFixed(3),
            ])}
          />
          <p>
            전체 {data.summary.trials}조건, 전자 {data.summary.samples.toLocaleString("ko-KR")}개에서 경로 중
            확인한 에너지 수지 오차의 최댓값은 {data.summary.maxError.toExponential(2)} eV입니다.{" "}
            {data.summary.timeout.toLocaleString("ko-KR")}개는 정한 시간 안에 끝나지 않았고 발광 통계에서
            0으로 남겼습니다. 시간 제한과 격자, 계수, 난수 초기값은 원자료에 있습니다.
          </p>
        </details>
        <div className="actions">
          <Download file="p10-events.csv">334조건과 충돌 수</Download>
          <Download file="p10-lines.csv">30개 전이와 확률</Download>
          <Download file="research.zip">계산 코드</Download>
        </div>
      </Section>
      <Section id="handoff" n="09 / 09" title="가장 먼저 실패할 조건부터 시험한다">
        <ol>
          <li>
            <b>집에서 도안 검토.</b> <Link href="/planar/bench">실제 크기 판독 시험</Link>에서 자리 이동이
            괜찮은지 확인합니다. <Link href="/planar/fixture">무전원 고정구</Link>는 원래의 비스듬한 망을
            씁니다. 가로선 네 줄을 쓰는 계산과 구분합니다.
          </li>
          <li>
            <b>기관에서 한 칸.</b> 네온용 시험 셀과 방출량을 독립적으로 측정할 수 있는 전자원이 있는 곳을
            찾습니다. 밀봉 제작비를 쓰기 전에 평판과 숫자 8 한 칸을 같은 광학계로 비교합니다. 20·24·30 V와
            전자원이 꺼진 조건을 섞고 시야 안의 어두운 기준점도 함께 기록합니다.
          </li>
          <li>
            <b>빛의 출처.</b> 전자원 자체의 열복사와 유리 반사를 분리합니다. 차단 전후에 585.25, 640.22,
            703.24 nm 근방의 네온 선과 숫자 모양이 함께 변하는지 확인합니다. 같은 시간에 양극·전자원·가열선
            양끝의 전위를 재고, 전극 두 점 사이의 순간 차가 한 번이라도 목표를 넘으면 24 V 시험에서
            제외합니다.
          </li>
          <li>
            <b>비용을 쓰는 순서.</b> 한 칸에서 전자당 광량과 소요 전력이 충분할 때만 다섯 칸, 두 행으로
            넓힙니다. 두 행에서 전자 소모가 크면 먼저 한 행씩 선택하는 방식과 별도 제어망의 추가 비용을
            비교합니다. 열음극과 밀봉을 포함한 견적은 아직 미정입니다.{" "}
            <Link href="/action-plan">가정용 작업과 기관 의뢰 분리</Link>
          </li>
        </ol>
        <p>
          최종 기록에는 두 전압을 나눠 씁니다. 전자원 공급 중 처음 네온 선이 나타나는 전압과, 외부 전자만
          차단하고 같은 전극 전압을 유지할 때 방전이 이어지는 전압입니다. 두 번째 시험은{" "}
          <Link href="/discharge#proof">냉음극 시험의 비교 조건</Link>을 따릅니다.
        </p>
      </Section>
    </Paper>
  );
}
