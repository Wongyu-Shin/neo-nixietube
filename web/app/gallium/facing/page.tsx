import Link from "next/link";
import { Download, Figure, Grid, Paper, Section } from "../../lab/ui";
import s from "../../study/study.module.css";
import { Gas, Polarity, Families, Pane } from "./Fields";
import { entry, fixed, group, table, interval, type Row } from "./model";

export const metadata = { title: "방울이 중성일 때 남는 전기 · 두 유리 사이의 네온" };
const sections = [
  ["neutral", "중성인 방울도 가능할까"],
  ["distribution", "전하는 어디에 남나"],
  ["resource", "세 가지 공정한 비교"],
  ["count", "다음 전자가 나오는 자리"],
  ["pressure", "기체 압력과 어긋남"],
  ["glass", "판을 얇게 하면"],
  ["audit", "재현과 오차"],
  ["test", "이 가설을 접을 조건"],
];
const count = table.reduce((z, d) => z + d.n, 0);
const val = (t: Row) => fixed(t.rho * 0.03, 3);
const paired = group("amount").at(-1)!;
const matching = (tag: string, r: number) => group(tag).find((t) => t.ratio === r)!;
export default function Page() {
  return (
    <Paper
      index="02 O  /  OPPOSED SURFACES"
      title="방울의 전하가 0이라면"
      summary="금속이 한 면에서 전자를 받아 다른 면에 놓을 수 있다면, 방울의 순전하는 거의 없어도 지나간 길의 위아래에는 전기장이 남습니다. 이 조건을 실제로 만들 가치가 있는지 계산했습니다."
      sections={sections}
    >
      <Section id="neutral" n="01 / 08" title="두 유리가 서로 다른 부호를 띠는 가정">
        <figure className={s.heroPic}>
          <Figure name="bridge-bare-3" alt="가림판을 들어낸 두 장의 관찰창과 오른쪽으로 이동한 방울" />
          <figcaption>
            방울이 오른쪽으로 물러나고 두 유리에 전하가 남은 순간을 비교합니다. 실제로 전하가 남았는지는 이
            모습만으로 확인할 수 없습니다.
          </figcaption>
        </figure>
        <p>
          한쪽 유리만 쓸 때는 전기장이 방울 쪽으로 휘어집니다. 위아래 네모가 서로 반대 부호라면 두 영역
          사이에서 바로 전자를 가속할 수 있습니다.{" "}
          <b>전극을 따로 연결하지 않은 금속의 순전하가 0이어도 가능합니다.</b> 순전하는 양전하와 음전하를
          부호까지 더한 값입니다. 금속 안에서 한쪽으로 전자가 몰릴 수 있습니다.
        </p>
        <p>
          윗면과 아랫면이 모두 음전하를 띠거나 한쪽에만 전하가 남는 경우도 포함했습니다.{" "}
          <Link href="/gallium/sign#sign">
            산소가 적은 기체에서 여섯 고분자 표면이 모두 같은 부호였던 연구
          </Link>
          가 있습니다. 갈륨 합금과 맞닿은 어떤 유리와 어떤 수지를 짝지어야 반대 부호가 생긴다는 실측 조합은
          아직 확보하지 못했습니다.
        </p>
      </Section>
      <Section id="distribution" n="02 / 08" title="유리 두 장과 금속의 전하를 합하면 0">
        <p>
          <Link href="/gallium/bridge#shape">0.50 g 방울이 양쪽에 닿는 단면</Link>과 두 유리판 사이 3 mm
          간격을 사용했습니다. 방울의 중심은 x = 2 mm, 전하가 남는 두 네모의 중심은 −4.8 mm입니다. 4 × 4 mm의
          같은 면적에 남은 전하를 지정했습니다. 70 pC는 이 면적에서 평균 4.375 µC/m²입니다. pC는 피코쿨롬,
          전자 약 624만 개에 해당하는 전하량입니다.
        </p>
        <p>
          기체에서 전자가 네온과 부딪히면 새 전자와 양이온이 생길 수 있습니다. 양이온이 유리에 돌아오면서 새
          전자를 꺼내는 확률을 γ로 둡니다. 한 세대가 다음 세대의 전자를 평균적으로 몇 배로 늘리는지 보는
          수치가 아래 배율입니다. 1을 넘으면 커질 여지가 생깁니다. 언제 시작하고 얼마나 빛날지는 이 값만으로
          정해지지 않습니다.
        </p>
        <Polarity />
      </Section>
      <Section id="resource" n="03 / 08" title="비용을 무엇으로 세느냐에 따라 결론이 바뀝니다">
        <p>
          전하를 나누는 데 드는 비용은 아직 모릅니다. 한 번 분리한 전하, 두 유리에 각각 남겨야 할 전하, 저장한
          에너지를 번갈아 같게 맞춥니다. 표는 γ를 3%로 가정했을 때입니다. 실측 방출 확률이 아닙니다.
        </p>
        <Grid
          heads={["같게 맞춘 것", "아래에만 · 배율", "양면 반대 · 배율", "양면 각각의 크기"]}
          rows={[
            ["amount", "계 전체 70 pC"],
            ["gross70", "두 유리 절댓값 합 70 pC"],
            ["gross95", "두 유리 절댓값 합 95 pC"],
            ["energy45", "에너지 4.88 nJ"],
            ["energy60", "에너지 8.68 nJ"],
            ["energy75", "에너지 13.56 nJ"],
          ].map(([k, v]) => [
            v,
            val(matching(k, 0)),
            val(matching(k, 1)),
            fixed(-matching(k, 1).lower) + " pC",
          ])}
        />
        <p>
          아래 −70, 위 0, 금속 +70이면 양전하 합은 70 pC입니다. 아래 −70, 위 +70, 금속 0이어도 같습니다. 반면
          양쪽 접촉면에서 각각 70 pC를 교환해야 한다면 유리에 남기는 절댓값 합은 140 pC입니다. 한 방울이
          마찰로 남기는 양의 합이 70 pC로 제한된다면 양쪽에 35 pC씩만 쓸 수 있습니다.{" "}
          <b>두 면을 쓰는 이득은 한 면의 전하를 단순히 반으로 나눠서 얻을 수 없습니다.</b>
        </p>
        <p>
          ±70 pC에서 배율은 {val(paired)}, 한 면에서 {val(matching("amount", 0))}입니다. 전기장이 가진
          에너지도 각각 {fixed(paired.energy / 1000)} nJ와 {fixed(matching("amount", 0).energy / 1000)} nJ로
          다릅니다. 같은 전기 에너지는 같은 경사·이동거리·마찰 손실을 의미하지 않습니다.
        </p>
      </Section>
      <Section id="count" n="04 / 08" title="전자 하나가 여러 세대를 이어 가는 조건">
        <p>
          벽에 돌아온 양이온이 어디에 닿는지도 중요합니다. 코앞에서 다시 방출된 전자가 먼 모서리의 전자보다
          많이 늘어날 수 있습니다. 각 면을 진행 방향 다섯 칸, 양옆으로 세 쌍으로 나눴습니다. 위아래 모두 서른
          구역 사이에서 양전하가 얼마나 돌아오는지를 표로 만듭니다.
        </p>
        <Families />
        <details>
          <summary>장기 배율과 6세대 생존 계산이 다른 이유</summary>
          <p>
            출발 구역 i에서 발생해 구역 j로 돌아오는 양전하 단위 수의 평균을 Kᵢⱼ로 둡니다. 한 세대의 평균 전자
            수를 담은 행벡터에 γK를 곱하면 다음 평균이 됩니다. 많은 세대를 반복할 때 가장 빠르게 자랄 수 있는
            분포의 배율은 γ와 K의 최대 고유값 크기 ρ의 곱입니다. γ가 두 면에서 같다는 가정입니다.
          </p>
          <p>
            6세대 도달률은 평균 행렬로 계산하지 않습니다. 시작 전자 한 개가 낳은 양전하들의 도착지가 서로
            연관되므로 한꺼번에 보존합니다. 각 도착지에서 다음 전자를 내지 못하거나 다음 세대까지 실패할
            확률을 곱하고, 시작 구역을 고정해 여러 표본에서 평균합니다. 각 양전하 단위가 독립적으로 최대 한
            전자를 꺼낸다고 둔 근사입니다.
          </p>
        </details>
      </Section>
      <Section id="pressure" n="05 / 08" title="압력과 위치를 바꿔도 유지될까">
        <Gas />
        <p>
          두 네모가 쌍을 이루려면 움직이는 동안 전하가 남는 위치도 맞아야 합니다. 위쪽 자국만 2 mm 이동시키면
          두 영역이 절반만 겹칩니다. 방울이 있는 오른쪽과 반대 방향의 결과도 다릅니다.
        </p>
        <Grid
          heads={["±70 pC · 20 Torr", "두 면 평균 차이 V", "배율", "표본 95% 구간"]}
          rows={[
            ["base", "나란히 정렬"],
            ["shift1", "위만 오른쪽 1 mm"],
            ["shift2", "위만 오른쪽 2 mm"],
            ["shiftBack", "위만 왼쪽 2 mm"],
            ["start", "방울 중심 0 mm"],
            ["more", "방울 중심 4 mm"],
            ["small", "판 사이 2.4 mm"],
            ["large", "판 사이 3.2 mm"],
          ].map(([k, title]) => {
            const t = k === "base" ? paired : entry("shape", k);
            return [title, fixed(t.vertical, 1), val(t), interval(t)];
          })}
        />
      </Section>
      <Section id="glass" n="06 / 08" title="압력을 받는 벽과 전하가 남는 판을 구별합니다">
        <p>
          유리는 기체보다 전기장에 쉽게 분극됩니다. 유리 뒤의 공간까지 포함해 계의 전기용량이 커지면 같은
          전하로 만들 수 있는 전압이 내려갑니다. 전하를 띤 네모가 작을수록 가장자리를 통해 유리와 그 뒤로
          퍼지는 전기장의 영향도 큽니다. 이 계산은 유리 뒤 5 mm에 전위를 0으로 고정한 경계를 두고 판의 두께를
          바꿨습니다.
        </p>
        <Pane />
        <p>
          위아래 부호가 반대여야만 얻는 효과인지 확인하려면 위에서 ‘아래만 −70 pC’를 고르세요. 1 mm에서{" "}
          {val(entry("oneglass", "pane1000", 70, 0))}인 배율이 0.25 mm에서{" "}
          {val(entry("oneglass", "pane250", 70, 0))}까지 오릅니다. 다만 더 얇은 유리가 같은 전하를 오래
          보존하는지는 확인해야 합니다.
        </p>
        <p>
          두께 0.25 mm는 전기적 민감도를 확인할 가정입니다.{" "}
          <a href="https://www.safety.duke.edu/laboratory-safety/work-practices-ppe/working-safely-vacuum">
            저압 유리 용기의 파손 위험
          </a>{" "}
          때문에 이 수치를 외장 두께로 선택하면 안 됩니다. 압력을 버티는 외장과 안쪽 접촉판을 별개로 두고 앞뒤
          압력을 같게 하는 방안은 전기장과 기계적 안정성을 따로 검토해야 합니다.
        </p>
      </Section>
      <Section id="audit" n="07 / 08" title="전기장과 전자를 더 잘게 나눠 본 결과">
        <Grid
          heads={["같은 ±70 pC 조건", "시작 전자 수", "배율", "표본 95% 구간"]}
          rows={(
            [
              ["기본 간격 0.2 mm", paired],
              ["0.125 mm", entry("shape", "fine")],
              ["0.1 mm", entry("shape", "finer")],
              ["바깥 경계 확장", entry("shape", "wide")],
              ["귀환 구역 100개", entry("groups")],
              ["긴 비행 800 ns", entry("extended")],
            ] as [string, Row][]
          ).map(([k, r]) => [k, r.n.toLocaleString("ko-KR"), val(r), interval(r)])}
        />
        <p>
          표본 구간은 모든 시작점에서 하나씩 추출한 묶음을 512번 재표집해 얻었습니다. 백 구역 대조에는 구간을
          계산하지 않았습니다. 같은 전하에서 30개를 100개로 바꿔 배율이 달라지는 만큼, 구간이 좁아도 공간을
          나누는 방식의 오차가 남습니다. 절대 임계치에 가까운 60 pC는 특히 주의합니다.
        </p>
        <details>
          <summary>수치 가정과 검산 범위</summary>
          <p>
            두 유리 안쪽의 정사각형에 지정한 전하를 고르게 분배하고, 금속 표면 전위가 일정하면서 전하 합이
            맞도록 3차원 푸아송 방정식을 풉니다. 대칭축 양쪽 0.1 mm에서 시작하는 기본 격자의 외곽은 x = ±17.5,
            y = ±12.5 mm입니다. 외부 경계는 기준 전위 0입니다. 아래와 위에 1 pC를 따로 올려 두 응답을 선형
            결합합니다. 전하와 전위로 구한 에너지와 격자 전체 전기장 에너지 차이는 최대{" "}
            {Math.max(...table.map((r) => Math.abs(r.balance))).toExponential(2)} pJ입니다.
          </p>
          <p>
            네온 충돌과 표면 방출의 운동에너지는 <Link href="/gallium/avalanche#model">전자 궤적 계산</Link>을
            따릅니다. 양이온은 전기장 방향을 따라 이동시켜 돌아오는 곳만 봅니다. 단면의 금속 점유율 0.995를
            경계로 씁니다. 위와 아래 지정한 네모에서만 새 전자를 낼 수 있습니다. 기체 속 전하에 의한 차폐,
            전하의 소진, 빛에 의해 벽에서 방출되는 전자는 이 단계에 포함하지 않았습니다.
          </p>
        </details>
        <p>
          {table.length}개 조건, 시작 전자 {count.toLocaleString("ko-KR")}개입니다. 원자료에서 lower와 upper는
          각 면의 pC, energy는 pJ, frac은 두 유리 사이에 든 에너지 비율, rho는 γ를 곱하기 전 배율입니다.
        </p>
        <p>
          <Download file="metal-facing.csv">양면 비교 전체 CSV</Download>
        </p>
      </Section>
      <Section id="test" n="08 / 08" title="자연 대전을 주장하려면 무엇이 더 필요한가">
        <ol>
          <li>
            양쪽 유리는 같은 생산분으로 시작합니다.{" "}
            <Link href="/gallium/oxide#measure">방울이 지나간 면적</Link>과 멈춘 위치부터 확인합니다. 다음으로
            한쪽 재료를 바꿉니다. 양쪽에 전하가 반대로 남지 않는다면 양면을 쓰는 가설의 우선순위를 내립니다.
          </li>
          <li>
            외부 감지판의 전위에 따라 배율이 달라지므로 판을 붙인 채 잰 신호를 관찰창에서 그대로 쓸 수
            없습니다. <Link href="/gallium/sign#pair">위아래를 따로 보는 방식</Link>을 실제 간격과 두 계면에
            맞춰 다시 교정하고, 방울 자체의 전하와 함께 읽습니다.
          </li>
          <li>
            부호와 면적, 누설 시간을 확인하고도 전하가 부족하면 현 조건에서의 무전원 발광은 보류합니다. 계가
            중성이라는 측정 하나만으로 탈락시키거나 채택하지 않습니다.
          </li>
        </ol>
      </Section>
    </Paper>
  );
}
