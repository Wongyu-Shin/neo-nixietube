import Link from "next/link";
import { Download, Grid, Paper, Section } from "../../lab/ui";
import s from "../../study/study.module.css";
import { Flight, Collector } from "./Flight";
import { labels, paths, stats, hist, lines, reference, samples, mark, places } from "./model";
export const metadata = { title: "네온의 74 nm 자외선을 녹색으로 바꿔 모을 수 있을까" };
const sections = [
  ["source", "보이지 않는 두 파장"],
  ["travel", "어디서 멈추는가"],
  ["face", "변환막의 위치"],
  ["material", "실제로 쓸 물질"],
  ["check", "근사와 표본 오차"],
  ["files", "계산에 쓴 자료"],
];
const f = (v: number, n = 2) => v.toFixed(n);
const num = (v: number) => Math.round(v).toLocaleString("ko-KR");
export default function Page() {
  return (
    <Paper
      index="02 W  /  RESONANCE RADIATION"
      title="주황빛 뒤에 남은 에너지"
      summary="네온은 눈에 보이는 방출선 외에 파장이 74 nm 부근인 진공 자외선도 냅니다. 유리 안쪽에서 이 빛을 녹색으로 바꾼다면 어디에 변환막을 둘 수 있을까요."
      sections={sections}
    >
      <Section n="01 / 06" id="source" title="빛을 내고도 다시 들떠 있는 원자">
        <p>
          <Link href="/gallium/flash">전자 하나에서 자란 섬광</Link>의 직접 방출선 에너지는 13.68 pJ였습니다.
          네온 원자 하나가 이 빛을 낸 뒤에도 처음보다 에너지가 높을 수 있습니다. 그중 1s₂와 1s₄ 두 상태에서
          바닥 상태로 돌아갈 때 나오는 자외선을 셌습니다. 전자가 두 상태를 바로 만드는 경우도 별도로 셌습니다.
        </p>
        <Grid
          heads={["처음 들뜬 경로", "발생 기댓값", "추적 표본", "금속 윤곽 안"]}
          rows={hist
            .filter((z) => z.name === "one0")
            .map((r) => [paths[r.origin], num(r.source), num(r.n), num(r.rejected)])}
        />
        <p>
          합계는 약 9,743만 개, 262.39 pJ입니다. 같은 빛이 여러 번 흡수됐다 나와도 새 출발 수를 더하지
          않았습니다. 이 값은 처음 들뜬 상태마다 자외선 한 알을 만들 기회가 있다고 계산한 에너지입니다. 방울과
          부딪치거나 다른 상태로 옮겨 가면 외벽에서 받을 수 있는 양은 줄어듭니다.
        </p>
        <Grid
          heads={["파셴 표기", "진공 파장", "자연 수명", "선 중심 평균 이동"]}
          rows={lines.map((r) => [
            "1s" + r.code,
            f(r.nm, 5) + " nm",
            f(r.ns, 3) + " ns",
            f(r.core_mm * 1e3, 3) + " µm",
          ])}
        />
        <p>
          20 Torr에서 선의 중심에 해당하는 빛은 1 µm도 가기 전에 같은 종류의 원자에 흡수될 수 있습니다. 다시
          들뜬 원자가 빛을 내고 이 과정이 되풀이됩니다. 중심에서 벗어난 파장을 뽑을 때는 멀리 이동할 수
          있습니다. 빛이 곧장 벽에 닿는다고 두면 위치와 도착 시간이 모두 달라집니다.
        </p>
      </Section>
      <Section n="02 / 06" id="travel" title="흡수와 재방출을 반복해서 따라가기">
        <p>
          첫 경로는 길이 35 mm, 폭 25 mm, 높이 9 mm인 기체 영역입니다. 1s₄가 1s₅로 옮겨 가는 충돌을 자외선의
          손실로 셉니다. 1s₂의 다른 소실률은 정하지 못해 기본값을 0으로 두고, 두 상태에 같은 값을 넣은 경우도
          비교합니다.
        </p>
        <Flight />
        <p>
          첫 경로에서 1s₄에만 1.8 × 10⁻²⁰ m³/s를 적용하면 약 6,278만 개가 금속이 아닌 벽에 닿습니다. 윗창에는
          약 1,861만 개가 도착합니다. 얇은 자외선 변환층이 기체 쪽에 있다고 상정했고 일반 유리 바깥으로 74 nm
          빛이 그대로 나오는 통로는 가정하지 않았습니다.
        </p>
      </Section>
      <Section n="03 / 06" id="face" title="가장 많이 받는 자리는 방울이 지나가는 길입니다">
        <p>
          관찰자와 마주 보는 표면에서 받은 자외선을 525 nm 녹색으로 바꾼다고 가정합니다. 각 표면의 바깥쪽 정면
          30 cm에 관찰자를 따로 놓았습니다.{" "}
          <Link href="/gallium/flash#scale">지름 10분각의 시야와 어두운 곳의 510 nm 환산량</Link>으로
          비교합니다. 서로 다른 면의 결과를 한 사람에게 동시에 도착하는 양으로 합치면 안 됩니다.
        </p>
        <Collector />
        <Grid
          heads={["위치", "원에 도착", "510 nm 환산", "54개를 받으려면"]}
          rows={Object.keys(places).map((k) => {
            const a = mark(k);
            return [places[k], num(a.checked), f(a.rod), f(54 / a.rod) + "개 / 입사 1개"];
          })}
        />
        <p>
          표는 입사 1개당 녹색 광자가 외부 반공간으로 1개씩 나온 경우입니다. 바닥에서 특히 밝은 원은 방울이
          바로 위를 지나는 곳입니다. 이 자리에 형광막을 바르면{" "}
          <Link href="/gallium/sign">접촉 재료와 전하 부호</Link>, 젖음성, 표면 거칠기와 내구성을 다시
          확인해야 합니다. 그래서 양쪽 가장자리만 남긴 경우도 계산했습니다. 이 마스크는 방울이 한가운데를
          지난다는 가정입니다.
        </p>
        <p>
          윗창은 접촉을 피하지만 가장 밝은 한 점에만 모이는 양은 적습니다.{" "}
          <Link href="/gallium/guide">
            <strong>윗창 넓은 면에서 바꾼 녹색 빛을 작은 끝면으로 보냅니다.</strong>
          </Link>
        </p>
      </Section>
      <Section n="04 / 06" id="material" title="녹색 형광체를 쓸 수 있다는 근거는 어디까지인가">
        <p>
          <a href="https://patents.google.com/patent/JPH09190896A/en">1990년대 네온 램프 특허의 시험 기록</a>
          에는 망간을 섞은 규산아연(Zn₂SiO₄:Mn)을 74 nm로 여기했을 때 양자 효율이 1.5라는 보고가 있습니다.
          전원으로 구동하는 100 Torr 네온 램프가 등장합니다. 에너지가 높은 자외선 하나로 더 낮은 에너지의
          광자를 여러 개 만들 수 있으므로 광자 수 비율이 1을 넘는 자체가 에너지 보존을 어기지는 않습니다.
        </p>
        <p>
          이 기록만으로는 약한 한 번의 섬광, 갈륨의 오염, 막 두께와 되반사, 창을 빠져나오는 비율을 알 수
          없습니다. <strong>외부로 1.5개가 나온다고 보장할 근거는 없습니다.</strong> 표면에 도달한 빛 중
          흡수된 비율, 내부에서 생긴 광자 수, 실제로 빠져나오는 비율을 재료별로 따로 확인해야 합니다.
        </p>
        <p>
          <a href="https://www.sciencedirect.com/science/article/abs/pii/S0040609006008194">
            실리콘 위에 증착한 다른 박막 연구
          </a>
          의 525 nm 방출과 12.5 ms 감쇠 시간을 비교용으로 썼습니다. 그 박막이 네온의 두 공명선에서 같은 속도와
          밝기를 낸다는 자료는 아닙니다. 분말 처리나 자외선·저압 시험은 가정용 제작 범위에서 제외합니다.
        </p>
      </Section>
      <Section n="05 / 06" id="check" title="벽에 닿는 위치를 믿을 수 있는 범위">
        <p>
          각 조건은 직접 들뜸과 연쇄 전이, 두 선을 나눈 네 표본군으로 계산했습니다. 방출 선폭·주파수
          변화·위치가 달라지면 바닥, 천장, 방울에 저장되는 비율도 달라집니다. 아래 표는 1s₄에만 1.8을
          적용했습니다. 방울은 정지한 상태입니다.
        </p>
        <Grid
          heads={["조건", "윗창 몫", "금속 몫", "윗창의 원 · 510 nm"]}
          rows={stats
            .filter((s) => s.model === "coolen")
            .map((z) => [
              labels[z.name],
              f((100 * z.lid) / z.total, 1) + "%",
              f((100 * z.liquid) / z.total, 1) + "%",
              f(mark("top", "coolen", z.name).rod),
            ])}
        />
        <details>
          <summary>주파수 폭과 반복 흡수에 쓴 근사</summary>
          <p>
            <a href="https://physics.nist.gov/PhysRefData/Handbook/Tables/neontable3.htm">
              NIST의 파장과 전이율
            </a>
            로 흡수 세기와 자연 선폭을 얻었습니다.{" "}
            <a href="https://www.nist.gov/pml/atomic-spectroscopy-compendium-basic-ideas-notation-data-and-formulas/atomic-spectroscopy-6">
              공명선 넓어짐의 근사식
            </a>
            과 열운동에 의한 도플러 폭을 결합한 보이트 분포를 사용했습니다. 293.15 K에서 524,288개 등확률
            구간을 쓰고 경로마다 지수분포에서 실제 비행 거리를 뽑았습니다.
          </p>
          <p>
            기본 계산은 매번 주파수를 새로 뽑습니다.{" "}
            <a href="https://arxiv.org/abs/physics/0701209">재방출 때 주파수가 부분적으로 유지되는 현상</a>의
            영향을 시험하려고 직전 평균 흡수 길이를 50% 또는 90%의 확률로 유지하는 대조를 만들었습니다. 이
            확률들은 네온의 측정 상수가 아닙니다. 확산 대조에서는 원자의 이동을 직선 변위 하나로 근사합니다.
          </p>
          <p>
            <a href="https://pure.tue.nl/ws/portalfiles/portal/3443946/55253.pdf#page=66">
              Coolen의 4장과 표 4.1
            </a>
            에서 Phelps의 충돌률과 그보다 낮은 비교값을 가져왔습니다. 기체 수밀도 N과 이체 충돌 계수 k에 대해
            t초까지 남는 비율을 exp(−kNt)로 뒀습니다. 삼체 충돌·불순물·바닥 상태의 변화와 자외선이 벽에서 다시
            전자를 방출하는 효과는 제외했습니다. 전자와 전기장의 계산을 이 결과로 되돌려 바꾸지 않았습니다.
          </p>
        </details>
        <details>
          <summary>원통에서의 감쇠 검산과 위치 선택 편향</summary>
          <p>
            반지름 4.5 mm의 무한히 긴 원통 축에서 시작해 경로 24,000개씩 추적했습니다. 늦은 시각의 90~99
            백분위수 차이를 ln(10)으로 나눈 값과 홀스타인의 긴 원통 근사식을 비교했습니다. 실제 각형
            용기에서는 금속 형상과 벽의 위치가 달라집니다.
          </p>
          <Grid
            heads={["상태", "압력 Torr", "원통 근사 µs", "늦은 구간 µs", "차이"]}
            rows={reference.map((z) => [
              "1s" + z.code,
              z.p,
              f(z.approx, 3),
              f(z.late, 3),
              f(100 * (z.late / z.approx - 1), 1) + "%",
            ])}
          />
          <p>
            지도를 약 0.125 mm 칸으로 나눠 표본 절반에서 원의 중심을 골랐습니다. 검산에서는 나머지 표본의 실제
            도착 좌표를 원과 대조했습니다. 표준 오차는 네 표본군의 가중 분산에서 구했습니다. 보수적인 구간은
            각 표본군의 경험적 베른슈타인 부등식을 적용하고 네 군의 오류 확률을 합쳐 한 위치에서 5% 이하를
            목표로 합니다. 서로 다른 면을 고른 뒤 모두에 동시에 적용할 수 있는 구간은 아닙니다.
          </p>
        </details>
      </Section>
      <Section n="06 / 06" id="files" title="받은 수와 잃은 수를 맞춰 보기">
        <p>
          15개 조건, 총 {num(samples)}개 자외선 출발 경로를 사용했습니다. 소실 모형마다 금속·유리·기체·제외한
          지점·미결의 합을 원래 들뜬 수와 대조했습니다. 녹색 광자가 표면 바깥쪽으로 램버트 분포를 따른다고
          놓으면 정면으로 들어오는 비율은 작은 입구에서 (3.5/300)²입니다. 525 nm를 510 nm로 환산하는 계수는 약
          0.8574입니다.
        </p>
        <p>
          <Download file="metal-uv.csv">경로별 에너지 CSV</Download>
          {" · "}
          <Download file="metal-uv-peaks.csv">위치와 독립 검산 CSV</Download>
          {" · "}
          <Download file="metal-uv-delay.csv">지연 시간 CSV</Download>
          {" · "}
          <Download file="metal-uv-cylinder.csv">원통 대조 CSV</Download>
        </p>
        <p>
          <Link href="/gallium/guide">다음은 얇은 판으로 빛을 모을 때의 손실입니다.</Link>
        </p>
      </Section>
    </Paper>
  );
}
