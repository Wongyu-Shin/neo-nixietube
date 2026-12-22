import Link from "next/link";
import { Download, Grid, Paper, Section } from "../../lab/ui";
import s from "../../study/study.module.css";
import { Gap, Meter, Rear } from "./Assess";
import { row, faces, interval, paths, scan, table, rear } from "./model";
import { Divider, Summary } from "./Divider";
export const metadata = { title: "접촉판을 외장에서 띄우면 · 갈륨과 네온" };
const sections = [
  ["first", "판 하나에 맡긴 세 가지 일"],
  ["stack", "접촉판 뒤 빈틈"],
  ["target", "전하량의 목표 범위"],
  ["rear", "보이지 않는 쪽의 방전"],
  ["divide", "공간을 나눌 때"],
  ["controls", "재료와 폭을 따로 바꾸기"],
  ["test", "실험 순서와 한계"],
];
const f = (n: number, p = 3) => n.toFixed(p);
export default function Page() {
  return (
    <Paper
      index="02 P  /  DIELECTRIC LINERS"
      title="유리 바깥에도 전기장이 있다"
      summary="갈륨이 남길 전하가 작다면, 같은 전하로 더 큰 전위를 만드는 길이 있습니다. 한 장의 얇은 접촉판과 그 뒤의 작은 틈이 도움이 될 때와 오히려 문제가 될 때를 계산했습니다."
      sections={sections}
    >
      <Section n="01 / 07" id="first" title="압력을 버티는 벽과 전하를 받는 표면">
        <p>
          한 장의 유리로 만들면 방울이 미끄러지는 표면, 전기장을 통과시키는 절연체, 바깥 공기의 압력을 받는
          벽이 모두 같습니다. 세 기능에서 요구하는 두께와 재료는 다릅니다.{" "}
          <Link href="/gallium/facing#glass">앞선 계산</Link>에서 얇은 유리가 유리했던 이유를 살리면서 바깥
          벽의 두께를 유지할 수 있을까요.
        </p>
        <p>
          액체가 닿는 안쪽 판을 외장과 분리하고 그 뒤에도 같은 압력의 기체가 있다고 가정했습니다. 방울은 안쪽
          두 판 사이를 오갑니다. 이때 주목할 변수는 같은 전하를 두었을 때 얻는 전압입니다. 판 속의 분극이
          약하고 외장이 멀어지면, 작은 자국 가장자리의 전기장이 유리로 덜 퍼지면서 전위차가 커질 수 있습니다.
        </p>
        <p className={s.warn}>
          아래 치수는 전기장 비교에 쓴 가상 단면입니다. 외장의 강도와 압력차, 간격재의 접착과 누설은 검증하지
          않았습니다.{" "}
          <a href="https://www.safety.duke.edu/laboratory-safety/work-practices-ppe/working-safely-vacuum">
            감압 유리 용기의 파손 위험
          </a>
          이 있어 가정용 제작 도면으로 쓰면 안 됩니다.
        </p>
      </Section>
      <Section n="02 / 07" id="stack" title="빈틈만 바꿔도 같은 전하가 다르게 작용합니다">
        <p>
          아래 유리에 가로세로 4 mm의 음전하 자국을 놓습니다. 방울은 자국의 중심보다 오른쪽으로 6.8 mm 가 있고
          위아래 두 면에 닿습니다. 윗판이 중성이면 방울이 양전하를 전부 가집니다. 윗판에 같은 양의 양전하를
          놓는 대조에서는 방울이 중성입니다. 어느 쪽도 실제 부호가 확인되었다는 뜻은 아닙니다.
        </p>
        <p>
          기체 속에서 전자가 원자를 이온화하면 양이온이 생깁니다. 이온이 표면에 돌아와 새 전자를 내놓을 확률을
          γ라고 둡니다. 전자가 출발하고 이온이 돌아오는 위치까지 고려한{" "}
          <Link href="/gallium/facing#count">다음 세대 배율</Link>이 1보다 크면 초기 전자 집단이 평균적으로 늘
          수 있습니다. 실제 전하는 소모되고 빛은 더 짧게 끝날 수 있습니다.
        </p>
        <Gap />
        <p>
          처음 설정에서 전하가 똑같아도 틈을 넓히면 저장 에너지가 늘어납니다. 같은 9 nJ로 바꾸면 그만큼 전하를
          줄여야 합니다. 어느 쪽이 실제 운동과 가까운지는 방울과 판 사이에서 전하가 오가는 동안 전위가 얼마나
          빨리 올라가는지에 달렸습니다. 이 시뮬레이션은 분리 후의 조건을 비교합니다.
        </p>
      </Section>
      <Section n="03 / 07" id="target" title="유리 한 면에 남아야 할 전하량부터 따져 봅니다">
        <p>
          20 Torr, γ 3%로 고정하고 동일한 네온에서 전하를 단계적으로 바꿨습니다. 1 pC는 1조 분의 1 쿨롱입니다.
          4 × 4 mm에 60 pC가 남으면 평균 3.75 µC/m²입니다. 한 면에서 읽는 감지판 신호와 실제 표면 전하량은
          다릅니다. <Link href="/gallium/reader">감지판의 위치와 보정</Link>도 함께 확인해야 합니다.
        </p>
        <Meter />
        <Grid
          heads={["한 면만 대전 · 20 Torr", "−55 pC", "−60 pC", "−65 pC", "−70 pC"]}
          rows={Object.entries(paths).map(([key, name]) => [
            name,
            ...[55, 60, 65, 70].map((a) => {
              const z = scan(key, 0).find((t) => -t.lower === a);
              return z ? f(0.03 * z.rho) : "—";
            }),
          ])}
        />
        <p>
          낮은 압력이라고 항상 유리하지 않습니다. 전자가 충돌 전에 더 멀리 날면 한 번에 더 큰 에너지를 얻어도,
          벽에 닿기까지 일어나는 충돌 수는 줄어듭니다. 계산 범위 밖의 압력으로 이 표의 경향을 연장하지
          않습니다.
        </p>
      </Section>
      <Section n="04 / 07" id="rear" title="전자가 판 뒤쪽에서 먼저 늘 수 있습니다">
        <p>
          기체를 판 뒤에도 채우면 방전 가능한 공간이 셋이 됩니다. 뒤쪽 표면에는 초기 전하를 주지 않았습니다.
          그래도 얇은 절연판 너머의 자국이 전기장을 만듭니다. 방울 쪽에 발광을 집중하려면 앞쪽만 계산해서는
          판단하기 어렵습니다.
        </p>
        <Rear />
        <Grid
          heads={["0.10 mm 판 · 뒤 2 mm", "아래 뒤 배율", "95% 구간", "위 뒤 배율"]}
          rows={Object.entries({
            base: "기본",
            refine: "구역 세분화",
            wider: "넓은 면적",
            long: "긴 관측 창",
            invert: "양쪽 전하 부호 반전",
          }).map(([k, title]) => {
            const [a, b] = faces("film-s200", 0, 70, k);
            return [title, f(0.03 * a.rho), interval(a), f(0.03 * b.rho)];
          })}
        />
        <p>
          위 검산표는 −70 pC, γ 3%, 20 Torr로 고정했습니다. 마지막 행만 부호를 뒤집었습니다. 전자의 귀환을
          받는 면적과 구역 크기를 바꾸면 1을 넘나듭니다. 이 범위에서는 뒤쪽 발광 가능성을 무시할 수 없습니다.
          세 공간에서 동시에 일어나는 전하 이동과 전기장의 변화를 풀지는 않았습니다.
        </p>
      </Section>
      <Section n="05 / 07" id="divide" title="기체를 전기적으로 가두는 얇은 칸막이">
        <p>
          뒤 공간에만 투명한 절연막을 한 장 더 놓으면 전자가 벽에 부딪히기까지 이동할 수 있는 거리가
          짧아집니다. 총 2 mm 두께 속에서 기체 일부를 막으로 바꾸면 앞 공간의 전기장도 변합니다. 막을 넣을
          때마다 전체 단면의 전위를 다시 풀고 각 칸에서 가장 큰 배율을 찾았습니다.
        </p>
        <Divider />
        <Summary />
      </Section>
      <Section n="06 / 07" id="controls" title="불소수지에서 같은 전하가 생길지는 아직 모릅니다">
        <p>
          비유전율 εᵣ는 재료가 전기장에 반응하는 정도입니다.{" "}
          <a href="https://www.teflon.com/en/products/product-selection-guide">제조사 자료의 FEP와 PFA</a>는 1
          MHz에서 2.1입니다. 이 값을 시간에 무관한 상수로 빌렸습니다. 유리 4.6도 대표 가정입니다. 거칠기와
          젖음, 전하 부호, 새 전자 방출과 전하 누설은 별도로 측정해야 합니다.
        </p>
        <Grid
          heads={["뒤 2 mm · 20 Torr", "면적 mm²", "한 면 배율", "양면 배율"]}
          rows={[
            ["glass-s200", "0.25 mm 유리"],
            ["ref46-s200", "같은 유리 · 격자 0.1 mm"],
            ["poly-s200", "0.25 mm · εᵣ 2.1"],
            ["ref21-s200", "같은 재료 · 격자 0.1 mm"],
            ["width-clean", "폭 3.2 mm 자국"],
            ["width-af", "폭 3.2 mm · 접촉각 변경"],
            ["early-poly", "방울 중심 0 mm"],
            ["later-poly", "방울 중심 4 mm"],
          ].map(([k, n]) => [n, f(row(k).area, 1), f(0.03 * row(k).rho), f(0.03 * row(k, 1).rho)])}
        />
        <p>
          한 면 55 pC와 양면 각 45 pC를 기준으로 폭을 80%로 줄인 두 행에서는 전하도 80%로 낮췄습니다. 단위
          면적당 전하가 그대로여도 폭이 좁아지면 이득을 잃을 수 있습니다. 불소수지 표면에서 가늘고 깨끗한
          자국을 얻는 일이 발광에도 항상 유리하다고 단정할 수 없습니다.
        </p>
        <details>
          <summary>경계와 계산 횟수</summary>
          <p>
            방울 질량 0.5 g, 앞 기체 깊이 3 mm입니다. 아래 기체면과 위 기체면에서 각각 바깥쪽 6 mm 떨어진
            경계와 x = ±17.5 mm, y = ±12.5 mm 부근의 경계를 0 V로 놓았습니다. 판 두께나 틈이 변할 때 외장 뒤의
            나머지 공간이 변합니다. 접촉판 뒤에 붙인 2 mm 외장의 비유전율은 4.6입니다. 뒤쪽 방전의 출발 구역은
            x = −2.8 mm, y = 0을 중심으로 잘랐습니다.
          </p>
          <p>
            앞쪽 {table.length}개 조건에서 전자 {table.reduce((s, t) => s + t.n, 0).toLocaleString("ko-KR")}
            개, 뒤쪽 {rear.length}개 조건에서 전자 {rear.reduce((s, t) => s + t.n, 0).toLocaleString("ko-KR")}
            개로 시작했습니다. 95% 구간은 시작 위치마다 한 번씩 표본을 뽑은 묶음을 512번 재표집했습니다.
            50구역을 넘는 조건의 구간은 생략했습니다. γ와 물성의 오차는 이 구간에 들어 있지 않습니다.
          </p>
        </details>
        <p>
          <Download file="metal-liner.csv">접촉판과 외장 전체 CSV</Download>
          {" · "}
          <Download file="metal-rear-gap.csv">뒤쪽 두 기체층 CSV</Download>
        </p>
      </Section>
      <Section id="test" n="07 / 07" title="조립 전에 가려낼 세 가지">
        <ol>
          <li>
            한 면에 −60 pC가 필요해도 실제 부호가 양이면 전자의 출발점부터 바뀝니다.{" "}
            <Link href="/gallium/sign">부호와 두 면의 대전량</Link>을 먼저 확인합니다. 비유전율 하나로 재료를
            채택하지 않습니다.
          </li>
          <li>
            얇은 판은 방울의 무게와 접촉선의 힘을 받습니다.{" "}
            <Link href="/gallium/bridge#equation">두 판을 미는 힘</Link> 및{" "}
            <Link href="/gallium/flex">판의 처짐과 자국 폭</Link>을 대기압 대체 시험편에서 먼저 확인합니다.
            막과 외장의 압력 평형이 깨지는 경우도 검토 대상입니다.
          </li>
          <li>
            자국이 남는다면 <Link href="/gallium/streak">전하가 이동할 수 있는 금속 경로</Link>와 단순 오염을
            구분합니다. 방전이 시작될 만큼 전하가 남는 조건에서만{" "}
            <Link href="/gallium/relay">두 면에 실제로 남을 전하</Link>와 빛의 지속 시간을 비교합니다.
          </li>
        </ol>
      </Section>
    </Paper>
  );
}
