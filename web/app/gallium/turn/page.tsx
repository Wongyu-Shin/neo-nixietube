import Link from "next/link";
import { Download, Figure, Grid, Paper, Section, Icon } from "../../lab/ui";
import Assembly from "../../study/Assembly";
import s from "../../study/study.module.css";
import { base } from "../../lab/ui";
import { LiftFilm, Compare, Explore } from "./Lift";
import data from "../orbit-turn.json";
import { F } from "../memory/model";
export const metadata = { title: "방울은 언제 유리를 떠날까 · 오일 속 합금" };
const nav = [
  ["drop", "한 방울의 두 시계"],
  ["time", "분리 직전의 35 ms"],
  ["gap", "유리를 통해 본 고리"],
  ["compare", "정지 시간과 오일"],
  ["balance", "힘과 단면 계산"],
  ["checks", "계산이 흔들리는 조건"],
  ["lab", "실물과 비교할 장면"],
  ["files", "모형과 데이터"],
];
const A = data.reference;
const extra = ["무한 유체값 1", "8.75", "13.735", "25"];
export default function Turn() {
  return (
    <Paper
      title="방울이 움직여도 유리 곁에 남는 부분"
      index="03  /  LIQUID METAL"
      sections={nav}
      summary="밤새 놓아 둔 오브제를 뒤집었습니다. 은빛 방울의 중심은 금방 내려오는데, 유리 가까운 가장자리는 오히려 위로 당겨집니다. 어느 순간을 방울이 떨어진 시각으로 잡아야 할까요?"
    >
      <Section id="drop" n="01 / 08" title="같은 0.1 mm를 두 번 잽니다">
        <figure className={s.heroPic}>
          <Figure name="turn-detail-5600" alt="검은 덮개 아래 뾰족하게 늘어난 은빛 합금의 끝과 그 반사상" />
          <figcaption>
            5.600초. 바깥 조명이 금속에 반사됩니다. 뾰족한 끝 위의 짧은 선은 유리에서 돌아온 빛입니다. 금속이 유리와
            이어졌는지는 이 방향에서 결정하기 어렵습니다.
          </figcaption>
        </figure>
        <p>
          지름 4 mm의 갈륨·인듐 공정합금(EGaIn) 한 방울을 끈끈한 실리콘 오일에 넣었다고 가정합니다.{" "}
          <Link href="/gallium/park#film">8시간 동안 바닥에 가라앉은 상태</Link>에서 중력이 유리를 향하던 방향을
          순간적으로 뒤집습니다. 이제 유리가 천장입니다. 옆으로 흐르거나 용기가 회전하는 과정은 따로 두고, 면에 수직인
          움직임만 살펴봅니다.
        </p>
        <div className="call">
          <p>
            <b>{F(A.cm100, 3)}초</b>가 지나면 방울 중심은 0.1 mm 이동합니다. 그런데 유리에 가장 가까운 부분까지 0.1 mm
            이상 떨어지는 데에는 <b>{F(A.h100, 3)}초</b>가 걸립니다. 두 시계의 차이는 약 {F(A.h100 - A.cm100)}초입니다.
          </p>
        </div>
        <p>
          첫 번째 시계는 사람이 움직임을 알아채는 장면에, 두 번째는{" "}
          <Link href="/gallium/memory#pair">전하가 서로 가려지는 정도</Link>에 관계됩니다. 여기서 0.1 mm는 둘을 같은
          길이로 비교하기 위해 정한 거리입니다. 대전이 시작되거나 전기 신호가 나타나는 보편적인 문턱은 따로 확인해야
          합니다.
        </p>
        <div className="actions">
          <Link href="#time" className="btn primary">
            분리 장면 보기 <Icon name="arrow" />
          </Link>
          <Link href="#gap" className="btn">
            틈을 1 µm까지 확대
          </Link>
          <Link href="/gallium/attraction" className="btn">
            전하를 더하면
          </Link>
        </div>
      </Section>
      <Section id="time" n="02 / 08" title="금속의 끝이 가늘어지는 순간">
        <LiftFilm />
        <p>
          오일은 끝이 당겨진 자리를 채워야 합니다. 처음에는 방울 바깥쪽과 아래쪽이 먼저 움직이고, 유리 가까이의 가는
          고리에서 흐름이 막힙니다. 고리가 안으로 좁아지면서 금속의 윗부분이 가늘고 길어집니다. 마지막에는 중심축까지
          오일이 들어와 틈이 빠르게 열립니다.
        </p>
        <p>
          반사를 계산할 때 바깥 공기, 유리, 오일의 굴절률은 각각 1, 1.515, 1.403으로 뒀습니다. 금속은{" "}
          <a href="https://doi.org/10.1515/nanoph-2019-0411">갈륨·인듐 합금의 광학 모형</a>에서 얻은 세 파장 응답을
          사용합니다. 아래 자유 회전 화면의 ‘방울 떼기’로 같은 시간 구간을 다른 방향에서 살펴보세요. ‘광선 추적’에서는
          장면 여섯 개를 비교할 수 있습니다.
        </p>
        <Assembly kind="turn" />
        <p>위 유리에서 떨어진 다음은 <Link href="/gallium/transit">바닥까지 오일이 흘러가는 계산</Link>에서 이어집니다. 두 계산이 공유하는 마지막 단면에서 속도가 얼마나 바뀌는지도 확인할 수 있습니다.</p>
        <details>
          <summary>계산한 단면이 어떻게 영상이 되나요?</summary>
          <p>
            반지름과 유리에서 잰 깊이 한 쌍을 한 점으로 기록했습니다. 시간마다 {data.width}점인 단면{" "}
            {data.series.length}개를 중심축 주위로 돌려 입체를 만듭니다. 사이 시각은 이웃한 두 단면의 같은 점을 선형
            보간합니다. 영상은 Blender Cycles에서 오일과 유리의 두 경계, 금속의 흡수와 반사, 주변 조명의 경로를
            계산했습니다. 실시간 화면은 반사 광선 한 줄기를 최대 14번 추적하고, 투과와 내부 반사의 갈림길에서는 일부
            경로를 생략합니다. 미세한 산화막의 얼룩과 긁힘을 추정해서 넣지 않았습니다.
          </p>
        </details>
      </Section>
      <Section id="gap" n="03 / 08" title="틈이 얇아지는 곳은 한 점이 아닙니다">
        <p>
          1 µm는 1 mm의 천분의 일입니다. 처음에 가운데 틈은 {F(A.core, 2)} µm인데, 축에서 {F(A.r, 3)} mm 떨어진
          고리에서는 {F(A.start, 3)} µm에 불과합니다. 옆에서 보이는 거의 평평한 면 아래에 오일 한 주머니가 갇힌
          셈입니다.
        </p>
        <Explore />
        <p>
          가장 얇은 순간은 {F(A.when, 3)}초입니다. 이때 중심은 {F(A.lowMove, 0)} µm나 움직였지만 가장 좁은 틈은{" "}
          {F(A.minimum, 3)} µm입니다. 출발 때보다 {F(100 * (1 - A.minimum / A.start), 1)}% 더 얇습니다. 하중을 뒤집으면
          모든 곳이 동시에 멀어질 것이라는 추측이 어긋납니다.
        </p>
        <Grid
          heads={["모든 지점에서 유지하는 틈", "그 이상으로 열린 시각"]}
          rows={([1, 5, 10, 50, 100] as const).map((h) => [
            h + " µm",
            F(A[("h" + h) as "h1" | "h5" | "h10" | "h50" | "h100"], 4) + "초",
          ])}
        />
        <p>
          같은 두께를 여러 번 오르내리면 마지막으로 위로 통과한 때를 사용합니다. 예를 들어 처음부터 가장 얇은 고리
          하나만 추적하면, 나중에 중심 쪽으로 새로 생긴 더 얇은 곳을 놓치게 됩니다.
        </p>
      </Section>
      <Section id="compare" n="04 / 08" title="더 묽은 오일을 쓰는 대가는 무엇일까">
        <p>
          25°C에서 10,000 cSt인 오일을 기준으로 둡니다. cSt는 액체 점도를 밀도로 나눈 동점도의 단위입니다. 같은 밀도라면
          큰 값일수록 천천히 흐릅니다. 온도와 점도의 관계는{" "}
          <a href="https://www.shinetsusilicone-global.com/catalog/pdf/kf96_e.pdf">신에츠 KF-96 계열 표 1과 표 7</a>과{" "}
          <Link href="/gallium/season">온도 계산</Link>을 따릅니다.
        </p>
        <Compare />
        <p>
          이 비교는 조건당 기본 720칸, 묽은 오일은 1,080칸입니다. 위 영상은 1,440칸으로 더 세밀하게 계산했습니다. 마지막
          몇 자리보다 조건을 바꿀 때 함께 움직이는 두 값을 보세요. 예를 들어 묽은 오일을 쓰면 훨씬 빨리 떨어지면서도
          멈춰 있는 동안 보호막이 더 얇아집니다.
        </p>
        <p>
          따라서 장식을 오래 세워 둘 때에는 오일 종류를 바꾸기 전에 <b>보관 중에 금속이 어디에 닿는지</b>를 정해야
          합니다. 관찰창 이외의 별도 자리에서 멈추게 하면 자국이 시야에 계속 남는 일을 줄일 여지가 있습니다. 그 자리가
          다시 출발하는 힘에 어떤 영향을 주는지도 비교해야 합니다.
        </p>
      </Section>

      <Section id="balance" n="05 / 08" title="방울 무게와 오일이 버티는 힘">
        <figure className={s.paper}>
          <div className="pair">
            <Figure name="turn-face-0" alt="처음 유리에 눌린 둥근 방울" />
            <Figure name="turn-face-1713" alt="중심이 약 0.36 mm 내려가고 위쪽이 좁아진 방울" />
          </div>
          <figcaption>
            왼쪽은 처음, 오른쪽은 1.713초입니다. 위쪽의 은빛 테두리를 따라가 보세요. 이미 아래 절반은 내려왔는데 가장
            가까운 부분은 처음보다 유리 쪽으로 이동했습니다.
          </figcaption>
        </figure>
        <p>
          금속과 오일의 밀도 차이에 금속의 부피와 중력 가속도를 곱하면 1.743 mN입니다. 이것이 부력을 뺀 무게입니다.
          반지름 a = 2 mm, 표면을 줄이려는 힘인 계면장력은 0.52 N/m, 오일의 점도 μ는 9.75 Pa·s로 둡니다. 실제 산화막은
          당기거나 접을 때 다르게 버틸 수 있어 이 계면장력은 비교용 입력입니다.
        </p>
        <ol>
          <li>
            <b>유리 쪽 오일을 계산합니다.</b> 틈의 높이 h와 압력 p를 가느다란 동심 고리마다 기록합니다. 같은 압력 차이에
            오일이 흐르는 양은 h의 세제곱에 비례합니다. 10분의 1로 좁아지면 양은 천분의 1로 줄어듭니다. 두 표면에서
            오일이 표면을 따라 미끄러지지 않는다고 둔 관계입니다.
          </li>
          <li>
            <b>금속 전체의 모양을 구합니다.</b> 안과 밖의 압력 차이가 계면의 휨을 정하는 영·라플라스 식을 풉니다. 바깥쪽
            곡면과 오일막 쪽 곡면을 반지름 {F(2 * data.b, 3)} mm에서 맞추고, 금속 총부피를 일정하게 둡니다. 매 단계에서
            깊이에 따라 부피를 더해 방울 중심을 다시 구합니다.
          </li>
          <li>
            <b>움직이는 속도를 되먹입니다.</b> 방울 바깥의 오일도 운동을 방해합니다. 중심 속도를 추측하고, 그 속도에
            따라 달라지는 저항을 반영해 압력과 모양을 고칩니다. 그 모양으로 다시 구한 속도가 추측한 속도에 맞을 때 다음
            시각으로 넘어갑니다.
          </li>
        </ol>
        <details>
          <summary>바깥 저항과 얇은 막의 저항을 두 번 세지 않기</summary>
          <p>
            무한한 유체에서 단단한 구가 천천히 움직일 때 필요한 힘은 6πμaU입니다. U는 구의 속도입니다. 기준 무게로 이
            식을 나누면 4.743 mm/s가 됩니다. 평평한 벽이 가까이 있으면 같은 속도를 내려면 힘이 더 듭니다.{" "}
            <a href="https://www.sciencedirect.com/science/article/abs/pii/0009250961800353">
              Brenner의 벽과 구에 대한 해
            </a>
            로 그 배수를 계산합니다.
          </p>
          <p>
            단단한 구의 간격을 a로 나눈 값을 δ라고 하고, 반지름 좌표 r도 a 단위로 씁니다. 같은 구에서 이미 오일막 계산이
            맡은 배수는 r = 0부터 b = {F(data.b, 5)}까지 r³ / (δ + 1 − √(1 − r²))³을 적분한 값입니다. 배수의 차이 R만
            외부 저항으로 둡니다. 틈 20 µm에서는 101.896 − 88.161 = 13.735입니다.
          </p>
          <Grid
            heads={["구의 틈 µm", "전체", "막 내부", "차이 R"]}
            rows={data.drag.map((x) => [x.gap, F(x.whole, 3), F(x.local, 3), F(x.extra, 3)])}
          />
          <p>
            실제 계산에는 매번 그 순간의 가장 좁은 틈을 넣습니다. 저항이 중심 운동을 막는 힘을 금속 부피 전체에 고르게
            분배했습니다. 유리를 향하는 방향을 양으로 두면 반전 직후 바깥 힘은 무게의 −1배, 유리에서 멀어지는 속도가 U일
            때 저항은 무게의 R × U / (4.743 mm/s)배입니다. 두 값을 더해 유효 하중을 얻습니다.
          </p>
          <p>
            내부에서는 ∂h/∂t = (1/12μr) ∂[rh³ ∂p/∂r]/∂r로 오일 부피를 보존합니다. 처음은 한 단계, 그다음부터는 앞선 두
            시각의 높이와 중심을 쓰는 후진 차분입니다. 양 끝의 기울기와 압력 조건은{" "}
            <Link href="/gallium/park#shape">정지 계산</Link>에 설명했습니다.
          </p>
        </details>
      </Section>
      <Section id="checks" n="06 / 08" title="5.63초에서 믿을 수 있는 부분">
        <p>
          실제로는 늘어나는 금속 주변을 오일이 돌아 나갑니다. 이 저항을 하나의 수로 줄인 가정이 결과를 얼마나 바꾸는지,
          그 수를 고정해 다시 봤습니다.{" "}
          <b>바깥 흐름에 대한 가정이 격자를 더 잘게 나누는 것보다 훨씬 크게 작용합니다.</b>
        </p>
        <Grid
          heads={["외부 저항 배수", "틈 100 µm", "최저 상대압 kPa"]}
          rows={[
            ["구에서 추정해 매번 갱신", F(A.h100, 3) + "초", F(-A.maxPull / 1000, 1)],
            ...data.cases
              .filter((x) => x.name.startsWith("drag"))
              .map((x, i) => [extra[i] + " 고정", F(x.h100, 3) + "초", F(-x.maxPull / 1000, 1)]),
          ]}
        />
        <p>
          −209 kPa라는 결과는 특히 주의해야 합니다. 예컨대 주변 절대압이 101 kPa라면 압력을 단순히 더했을 때 음수가
          됩니다. 인장 상태의 오일과 기포의 생성 여부를 확인하지 않고 이 경우의 시간을 실제로 가능한 최솟값으로 쓰지
          않습니다. 밀폐 용기의 초기 압력, 작은 기포, 표면 거칠기를 함께 기록해야 합니다.
        </p>
        <details>
          <summary>격자·연결 위치·시간 간격을 바꾼 결과</summary>
          <Grid
            heads={["반지름 구간 수", "연결 반경 mm", "시간 계수", "최소 µm", "100 µm까지 초"]}
            rows={data.cases.slice(0, 9).map((x) => [x.n, F(2 * x.b, 3), x.step, F(x.minimum, 4), F(x.h100, 4)])}
          />
          <p>
            시간 계수는 한 번에 전진할 수 있는 시간의 상한에 비례합니다. 기준 계산은 0.007, 가라앉을 때는 0.012입니다.
            압력 적분에서 계산한 힘과 유효 하중 사이의 오차는 무게의 {A.error.toExponential(2)} 이하입니다. 중심 속도와
            바깥 저항을 맞춘 잔차는 무게의 {A.closure.toExponential(2)} 이하입니다. 표시할 단면을 원뿔대로 다시 쌓아
            계산한 부피의 상대오차는 최대 {F(data.outlineError * 100, 4)}%입니다.
          </p>
          <p>
            움직이는 쪽 곡면은 하중과 부피의 표에서 읽습니다. 저장한 {data.series.length}개 시각에서 곡면 방정식을
            독립적으로 다시 적분했을 때 중심 위치 차이는 최대 {data.checks[1].toExponential(2)} mm입니다. 이 수치는 수치
            오차만 점검합니다.
          </p>
        </details>
        <p>
          <a href="https://www.cambridge.org/core/journals/journal-of-fluid-mechanics/article/abs/deformation-of-a-liquid-drop-moving-normal-to-a-plane-wall/267E82652350A4A039C15EBE90273149">
            벽에 수직으로 움직이는 방울의 안과 밖을 함께 푼 연구
          </a>
          처럼 두 유체의 속도장을 구하면 바깥 저항의 가정을 검토할 수 있습니다.{" "}
          <a href="https://pubmed.ncbi.nlm.nih.gov/16519461/">수은과 평면 사이의 물막을 분석한 연구</a>는 틈의 모양에서
          압력을 검토하는 선례입니다. 오일 속 EGaIn에 필요한 검증은 아래처럼 다릅니다.
        </p>
      </Section>
      <Section id="lab" n="07 / 08" title="첫 실물에서 볼 세 장면">
        <figure className={s.paper}>
          <Figure name="turn-whole-3400" alt="유리 천장에서 떨어지는 합금과 검은색 위아래 받침이 있는 밀봉 셀" />
          <figcaption>
            내부 20 × 14 × 9 mm, 유리 두께 2 mm인 평면 비교용 형상입니다. 3.4초 장면입니다. 위쪽에서 틈을 재려면 불투명
            덮개를 광학계로 교체해야 합니다. 밀봉 부품과 열팽창 여유를 검증하기 전의 설계입니다.
          </figcaption>
        </figure>
        <ol>
          <li>
            <b>아침에 처음 움직일 때.</b> 연구실에서 준비한 밀봉 시편으로 1분·1시간·8시간 정지 조건을 분리하고, 방향과
            시각 기준이 함께 보이는 옆면 영상을 남깁니다. 같은 오일에 단단한 구를 넣은 대조 시편으로 바깥 유동부터
            비교합니다. 실제 반전의 시간과 옆으로 흐른 거리를 기록해야 합니다.
          </li>
          <li>
            <b>유리에 가장 가까울 때.</b> 같은 시계로 <Link href="/gallium/halo">반사광 고리</Link>를 찍습니다. 고리가
            여러 조각으로 끊어지거나 같은 반경에서 밝기가 크게 다르면 축대칭 계산과 직접 비교하지 않습니다. 중심이 0.1
            mm 옮겨 간 시각에 같은 자리가 계속 어두운지도 기록합니다.
          </li>
          <li>
            <b>금속이 떠난 직후.</b> 남은 얼룩을 고정 노출로 재촬영합니다. 오일만 있는 대조군과 비교하고,{" "}
            <Link href="/gallium/current">감지기의 전압 기록</Link>에서 대전과 누설을 나눕니다. 중심의 이동, 금속이
            가까웠던 면적, 분리된 전하량을 각각 남깁니다.
          </li>
        </ol>
        <p>
          오일이 양쪽 사이에 연속으로 남았다면 그 자리는 맨유리와 금속이 직접 닿았다는 증거에서 제외합니다. 이 계산은
          막이 터지거나 산화막이 달라붙기 전까지만 씁니다.{" "}
          <a href="https://www.sigmaaldrich.com/US/en/product/aldrich/495425">합금의 유해성 표시</a>와 파손 시 노출
          때문에 집에서는 금속을 개봉하지 않고 영상·계산 또는 <Link href="/prism/bubble">기포와 외부 광원</Link>으로
          먼저 비교합니다.
        </p>
        <Link href="/gallium/attraction" className="btn primary">
          전하를 좁은 고리에 모으기 <Icon name="arrow" />
        </Link>
      </Section>
      <Section id="files" n="08 / 08" title="원시 단면과 시간표">
        <p>
          연구 묶음의 <code>turn</code>을 실행하면 기준 궤적 {A.count.toLocaleString("ko-KR")}행과 {data.cases.length}개
          비교 조건이 나옵니다. t는 초, gap과 core는 µm, r과 cm은 각각 반경과 방울 중심의 위치이며 둘 다 mm입니다.
          suction은 기준압에서 가장 낮은 압력을 뺀 값으로 단위는 Pa입니다.
        </p>
        <div className="actions">
          {[
            ["trace", "전체 시간표"],
            ["profile", "압력과 틈"],
            ["cases", "조건 비교"],
            ["sphere", "구의 저항"],
          ].map(([key, t]) => (
            <Download file={"metal-turn-" + key + ".csv"} key={key}>
              {t} CSV
            </Download>
          ))}
          <a className="btn" href={base + "/optics/turn.bin"} download>
            단면 좌표
          </a>
          <a className="btn" href={base + "/optics/turn-flow.mp4"} download>
            영상 MP4
          </a>
          <Link href="/viewer?model=turn" className="btn">
            3D와 GLB
          </Link>
          <Download file="research.zip">계산과 렌더링 코드</Download>
        </div>
      </Section>
    </Paper>
  );
}
