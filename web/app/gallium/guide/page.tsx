import Link from "next/link";
import { Download, Grid, Paper, Section } from "../../lab/ui";
import s from "../../study/study.module.css";
import { Budget, Route, Loss, Bridge } from "./Panel";
import { table, originals, get, positions, held, check, sources, detail } from "./model";
export const metadata = { title: "방울에서 떨어진 창에 빛을 모으기 · 네온 형광과 도광판" };
const sections = [
  ["problem", "왜 작은 판인가"],
  ["budget", "크기와 위치"],
  ["path", "반사를 따라가기"],
  ["test", "조건을 바꾸면"],
  ["paired", "양면에 닿는 방울"],
  ["review", "남은 실험과 계산 자료"],
];
const f = (x: number, n = 1) => x.toFixed(n);
export default function Page() {
  const n = originals.reduce((s, z) => s + z.rays, 0);
  return (
    <Paper
      index="02 X  /  LIGHT GUIDE"
      title="은빛 방울은 그대로 두고 빛은 모서리로"
      summary="금속이 지나가는 길은 유리로 남겨 두고 윗창 일부에서만 자외선을 녹색 빛으로 바꿉니다. 판 전체에 모은 빛을 가는 통로 하나로 빼면 작은 섬광이 더 잘 보일까요."
      sections={sections}
    >
      <Section n="01 / 06" id="problem" title="윗창의 빛을 어디까지 모을 수 있을까">
        <p>
          아래 유리의 자국과 방울 사이에서 네온이 잠시 켜졌다고 둡니다.{" "}
          <Link href="/gallium/uv">형광을 낼 수 있는 자외선</Link>이 윗창 곳곳으로 퍼집니다. 각 점에서 바로
          흩어지면 가장 밝은 한 곳도 작습니다. 여기서는 녹색 빛으로 바뀐 뒤 판의 위아래에서 반사되며 옆으로
          가는 경로를 셉니다.
        </p>
        <p>
          아이디어는{" "}
          <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8963010/">입자 검출기의 파장 변환 광학 모듈</a>과{" "}
          <a href="https://www.sciencedirect.com/science/article/pii/S0927024813006107">형광 태양광 집광기</a>
          에서 빌렸습니다. 빛의 파장이 바뀌면서 새 방향으로 방출되고 일부는 판 안에서 전반사합니다. 입사한 빛
          전부를 손실 없이 좁히는 장치는 아닙니다.
        </p>
        <p className={s.status}>
          같은 첫 섬광을 새로 표본 추출했을 때 창 전체를 쓰는 판은 60.8개, 12 × 8 mm 판에 8.5 mm 통로를 연결한
          경우는 80.2개 상당입니다. 단위는 어두울 때 같은 가중 에너지를 주는 510 nm 광자 수입니다. 둘 다
          변환과 끝단 추출의 곱을 1로 둔 계산입니다.
        </p>
      </Section>
      <Section n="02 / 06" id="budget" title="가장자리까지 도달하는 양">
        <p>
          도광판은 빛이 내부 반사를 반복하며 통과하도록 만든 투명한 판입니다. 두께 0.50 mm, 굴절률 1.49를
          가정했습니다. 폭 0.70 mm의 출구는 대각선이 0.86 mm입니다. 앞쪽 끝에서 30 cm 떨어져 정면으로 보면
          지름 10분각의 원 안에 들어갑니다. 원래 네온을 보는 방향과 다릅니다.
        </p>
        <Budget />
        <p>
          변환 과정에서 나온 빛 가운데 판 안으로 들어가는 몫과 끝단에서 빠져나오는 몫을 각각 80%로 낮추면 곱은
          64%입니다. 통로를 넣은 기준안에서는 51.3개로 줄어 54개라는 낙관적인 비교선에도 조금 못 미칩니다.{" "}
          <Link href="/gallium/flash#scale">이 비교선은 특정 암순응 시각 실험</Link>에서 왔습니다. 실내
          오브제의 합격 기준으로 쓰기에는 부족합니다.
        </p>
        <details>
          <summary>통로와 판 사이에 손실이 생기는 위치</summary>
          <Grid
            heads={["새 자외선 표본", "입사 대비 출구", "510 nm 환산", "표준 오차"]}
            rows={Object.entries(positions).map(([k, n]) => {
              const a = get(k);
              return [n, f(100 * a.probability, 2) + "%", f(a.pupil), f(a.se, 2)];
            })}
          />
          <p>
            통로를 생략하면 작은 판에서 바로 빼낼 수 있지만 그 위치는 용기 안쪽입니다. 통로를 붙인 모형은 같은
            굴절률로 이음매가 없다고 가정합니다. 통로에 반사 처리를 한 경우는 각 면의 반사율에 98% 하한을
            뒀습니다. 접착층이나 산란면이 있는 실제 재료가 이를 만족할지는 알 수 없습니다.
          </p>
        </details>
      </Section>
      <Section n="03 / 06" id="path" title="한 번의 1% 손실을 수십 번 반복하면">
        <Route />
        <p>
          굴절률 1.49인 판이 양쪽 모두 굴절률 1인 매질과 접하면 수직으로 온 빛의 프레넬 반사율은{" "}
          {f(check.reflection * 100, 2)}%입니다. 반대로 판 안쪽에서 큰 각도로 부딪히면 거의 전부 반사됩니다.
          이렇게 전반사할 수 있는 방향은 판 안의 반구 전체로 고르게 출발할 때 {f(check.trap * 100)}%, 면에
          수직인 방향으로 더 많이 나오는 램버트 분포에서는 {f(check.cone * 100)}%입니다.
        </p>
        <p>
          큰 판의 출구에 도달한 경로는 평균 160 mm를 이동하고 넓은 두 면을 약 71번 만납니다. 이 중 35번을
          형광체가 있는 면으로 잡으면 0.99³⁵는 70%, 0.90³⁵는 2.5%입니다. 반사 횟수마다 감쇠를 적용했으며 재료
          안에서 1 m 이동하면 세기가 처음의 약 37%로 줄어든다고 가정했습니다.
        </p>
        <Grid
          heads={["35 × 25 mm", "510 nm 환산", "표준 오차"]}
          rows={(
            [
              ["reference", "기준"],
              ["long", "허용 옆면 충돌 횟수 증가"],
              ["clear", "옆면에서 반사 없음"],
              ["dark", "안쪽 면에서 반사 없음"],
              ["lambert", "램버트 입사"],
              ["polished", "출구도 매끈한 경계"],
              ["ceiling", "흡수 길이 5 m, 안쪽 99.9%, 옆면 99%"],
            ] as const
          ).map(([k, l]) => {
            const t = originals.find((q) => q.name === k)!;
            return [l, f(t.pupil), f(t.se, 2)];
          })}
        />
        <p>
          기본 출구에서는 통로를 빠져나간 빛 전부를 외부 반공간으로 확산시킬 수 있다고 둡니다. 매끈한 출구는
          일부가 판으로 되돌아갑니다. 그 행도 빠진 양을 같은 확산 분포로 다시 계산한 비교입니다. 표면에서
          실제로 어떤 방향으로 나갈지는 측정 대상입니다.
        </p>
      </Section>
      <Section n="04 / 06" id="test" title="설계에 쓴 표본을 바꿔도 순서가 유지될까">
        <Loss />
        <p>
          큰 판은 더 넓게 받지만 빛이 오래 돌아다닙니다. 반대로 판이 너무 작으면 받을 빛이 줄어듭니다. 첫
          표본에서 고른 12 × 8 mm와 18 × 12 mm의 차이는 새 자외선 표본에서 0.3개보다 작습니다. 이 두 크기
          사이에 우열을 매길 근거가 약합니다.
        </p>
        <Grid
          heads={["출발 조건", "큰 판", "18 × 12 + 통로", "12 × 8 + 통로", "12 × 8 표준 오차"]}
          rows={Object.entries(sources).map(([k, n]) => [
            n,
            ...["full", "lead1", "lead2"].map((q) => f(get(q, k).pupil)),
            f(get("lead2", k).se, 2),
          ])}
        />
        <p>
          첫 세 줄은 서로 다른 충돌 이력에서 출발합니다. 네 번째 줄은 같은 첫 섬광에서 자외선부터 다시
          뽑았습니다. 그 아래는 같은 전자 기록에서 자외선 물리만 바꿨습니다. 몇 개의 큰 섬광을 선별했으므로
          전하량이나 평균 점등 빈도를 추정할 수 없습니다.
        </p>
        <details>
          <summary>녹색 방향만 다시 뽑은 검사</summary>
          <Grid
            heads={["통로 없는 조건", "설계 표본", "추가 표본 1", "추가 표본 2"]}
            rows={(
              [
                ["reference", "기준"],
                ["ceiling", "큰 판 · 낙관 조건"],
                ["cut2", "12 × 8"],
                ["foil2", "12 × 8 · 안쪽 90%"],
                ["best1", "18 × 12 · 낙관 조건"],
              ] as const
            ).map(([k, n]) => [
              n,
              f(originals.find((t) => t.name === k)!.pupil),
              ...held.filter((t) => t.name === k).map((t) => f(t.pupil)),
            ])}
          />
        </details>
      </Section>
      <Section n="05 / 06" id="paired" title="두 유리 사이로 흐르는 경우는 접촉면이 하나 더 생깁니다">
        <p>
          <Link href="/gallium/bridge">은빛 방울이 양쪽 유리에 닿는 구조</Link>에서는 윗창 중앙에 형광체를
          놓을 수 없습니다. 양면 모두 폭 7.2 mm의 가운데 길을 피하고 앞쪽 여백에서 받은 빛만 썼습니다.
        </p>
        <Bridge />
        <p>
          앞쪽에 남은 12 × 8.9 mm를 쓰면 같은 첫 양면 섬광에서 아래 43.7개, 위 30.6개 상당입니다. 서로 다른
          출구입니다. 한 출구에 합치려면 빛이 모이는 각도와 이음매의 손실을 다시 계산해야 합니다. 양면을 반대
          부호로 대전시킬 방법도 <Link href="/gallium/facing">별도 검증</Link>이 필요합니다.
        </p>
      </Section>
      <Section n="06 / 06" id="review" title="실물을 의뢰하기 전에 기각할 수 있는 조건">
        <p>
          첫째, 일반 유리 위에 투명판을 밀착하면 굴절률 1인 경계라는 전제가 깨집니다. 이 설계는 자외선을 받는
          면이 기체와 직접 마주하고 반대편도 공기층처럼 광학적으로 낮은 굴절률로 떨어진 상황입니다. 얇은
          판으로 압력을 버티는 구조를 검증하지 않았습니다.
        </p>
        <p>
          둘째, 이미 계산에 넣은 윗벽의 전기적 조건을 그대로 썼습니다. 형광체·반사층과 판 지지부가 전하를
          흘리거나 전기장을 바꾸면 <Link href="/gallium/pulse#wall">섬광 자체가 작아질 수 있습니다.</Link>{" "}
          출구가 완성돼도 빛이 방울을 따라다니는 대신 모서리 한 점에 모입니다. 흐름의 미학을 판단할 때 중요한
          차이입니다.
        </p>
        <p>
          셋째, 가정에서는 저전압 녹색 광원을 사용한 투명판과 가림판으로 어떤 각도에서 끝면이 보이는지만 먼저
          평가할 수 있습니다. 실제 자외선 변환율·가스 적합성·오염과 기밀은 전문기관에서 다뤄야 합니다.{" "}
          <Link href="/prism/bubble">가정용 광학 오브제</Link>와 필요한 검증 수준이 다릅니다.
        </p>
        <details>
          <summary>계산 표본과 합계 검사</summary>
          <p>
            {originals.length}개 기본 조건에서 {n.toLocaleString("ko-KR")}개 녹색 광선, 통로와 위치를 바꾼{" "}
            {table.length}개 조합, 두 면에 걸친 {detail.length}개 조합을 계산했습니다. 중복해서 뽑은 방향은
            같은 자외선 도착 사건 안에서 먼저 평균했습니다. 표준 오차와 보수적 범위는{" "}
            <Link href="/gallium/uv#check">네 출발 집단을 나누는 방법</Link>을 따릅니다.
          </p>
          <p>
            매질의 흡수는 지수 감쇠, 각도별 반사는 편광 두 방향의 평균을 썼습니다. 한 구간에서 내부 흡수, 넓은
            면, 옆면 순서로 손실을 나눴습니다. 항목별 값은 이 순서에 따라 달라질 수 있습니다. 출구, 손실,
            미결의 합이 판에 들어온 양과 맞는지 검사합니다.
          </p>
        </details>
        <p>
          <Download file="metal-guide.csv">기본 판 CSV</Download>
          {" · "}
          <Download file="metal-guide-repeat.csv">독립 방향 CSV</Download>
          {" · "}
          <Download file="metal-guide-route.csv">통로와 위치 CSV</Download>
          {" · "}
          <Download file="metal-guide-bridge.csv">양면 비교 CSV</Download>
          {" · "}
          <Download file="metal-guide-window.csv">양면 도착량 CSV</Download>
        </p>
        <p>
          <Link href="/gallium">은빛 흐름의 연구 판단으로 돌아가기</Link>
        </p>
      </Section>
    </Paper>
  );
}
