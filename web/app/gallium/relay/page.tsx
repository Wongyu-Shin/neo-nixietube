import Link from "next/link";
import { Download, Grid, Paper, Section } from "../../lab/ui";
import s from "../../study/study.module.css";
import { Histories } from "../pulse/Histories";
import { Twins, Recheck } from "./Twins";
import { samples, table, names, find, checked, singleNames } from "./model";
export const metadata = { title: "두 유리 사이에서 생긴 네온 섬광 · 800번씩 다시 시작하기" };
const sections = [
  ["start", "전하를 놓는 방법"],
  ["count", "어느 조건에서 자라나"],
  ["recheck", "시작 단계부터 다시 풀기"],
  ["transfer", "두 면 사이로 흐른 전하"],
  ["thin", "얇은 유리의 대가"],
  ["method", "해상도와 자료"],
];
const f = (x: number, n = 2) => x.toFixed(n).replace("-", "−");
const groups = [
  ["0", "기준 · 40 ns"],
  ["halfstep", "20 ns"],
  ["double", "80 ns"],
  ["packet", "이온 묶음 절반"],
  ["surface", "표면만 반영"],
];
export default function Page() {
  const base = find("pair-0"),
    loser = find("pair-1");
  return (
    <Paper
      index="02 T  /  TWO CHARGED FACES"
      title="방울의 전하는 그대로인데 빛이 날 수 있을까"
      summary="서로 마주 보는 유리에 반대 부호의 전하가 남으면, 두 유리 사이로 전하가 이동할 수 있습니다. 네온에서 전자 하나가 자라는 순간부터 꺼지는 순간까지 계산해 방울만 관찰할 때 놓치는 현상을 찾습니다."
      sections={sections}
    >
      <Section n="01 / 06" id="start" title="먼저 두 유리에 반대 부호가 필요합니다">
        <p>
          한쪽 유리에 −70 pC, 건너편 유리에 +70 pC가 남아 있는 상황을 가정합니다. 1 pC는 전자 약 624만 개의
          전하량입니다. 두 유리를 가로지르는 0.50 g 방울은 이때 전기적으로 중성입니다. 두 자국 사이에는
          전기장이 있어 음의 전하를 띤 전자를 윗면으로 가속합니다. 전자가 네온 원자와 충돌하면 빛을 내거나 새
          전자와 양이온이 생길 수 있습니다.
        </p>
        <p>
          여기에는 큰 전제가 있습니다.{" "}
          <strong>
            같은 유리 두 장을 같은 합금으로 쓸면 서로 다른 부호가 남는다는 실험 근거를 찾지 못했습니다.
          </strong>{" "}
          <Link href="/gallium/sign">표면별 부호 조사</Link>와{" "}
          <Link href="/gallium/oxide">산화막의 이동</Link>을 먼저 살펴보세요. 두 면의 재료가 달라도 전하량과
          극성, 자국이 끊기는 시점을 실제로 확인해야 합니다.
        </p>
        <p>
          유리 간격은 3 mm, 두께는 각각 1 mm입니다. 자국은 각각 4 × 4 mm로 중심은 x = −4.8 mm입니다. 방울
          중심은 x = +2 mm에 고정했습니다. 자국 하나의 평균 밀도 크기는 4.375 µC/m²입니다. 이 값은{" "}
          <Link href="/gallium/bridge">방울의 접촉 면적을 계산</Link>한 뒤 넣은 가정입니다.
        </p>
        <Grid
          heads={["초기 상태", "아래 pC", "위 pC", "방울 pC", "1,000개 도달 / 800"]}
          rows={["pair", "half", "alone", "same"].map((k) => {
            const t = samples.find((v) => v.name === k)!;
            return [names[k], f(-t.q, 0), f(t.q * t.ratio, 0), f(t.q * (1 - t.ratio), 0), String(t.k)];
          })}
        />
        <p>
          네 조건 모두 서로 분리한 양전하의 합은 70 pC입니다. 양면에서 절댓값을 더하면 첫 행은 140 pC, 마지막
          두 행은 70 pC입니다. 따라서 유리에서 같은 양을 만들 때의 성능 비교에는{" "}
          <Link href="/gallium/facing">자국의 절댓값 총량을 맞춘 대조</Link>도 필요합니다. 전하를 나누는
          방식에 따라 처음 저장된 에너지도 달라집니다.
        </p>
      </Section>
      <Section n="02 / 06" id="count" title="한 번의 출발 기회에서 얻는 값">
        <p>
          아래 자국에서 전자를 한 개 내보냅니다. 양이온이 돌아와 전자를 하나 더 꺼낼 확률 γ를 기준 3%로 두고,
          0.5 µs마다 그 순간 기체에 남아 있는 양이온 수를 셉니다. 120 µs 안에 한 번이라도 1,000개 이상인지
          봅니다. 기준 네온 압력은 20 Torr입니다. <Link href="/gallium/pulse">한 면의 계산</Link>과 같은 중간
          판정 기준을 썼습니다.
        </p>
        <Histories samples={samples} labels={names} title="조건마다 전자 한 개씩 800번" />
        <p>
          반대 부호라도 윗면 자국이 2 mm 어긋나면 265회에서 140회로 줄었습니다. γ를 1%로 낮추면 11회입니다. 이
          수치는 처음에 전자가 생길 빈도나 눈에 보일 확률을 알려주지 않습니다. 서로 다른 조건 사이에는 같은
          난수 시작값을 썼습니다. 통계 구간은 각 조건 안의 표본 변동만 나타냅니다.
        </p>
        <p>
          <Download file="metal-relay-seeds.csv">시행별 원자료 CSV</Download>
          {" · "}
          <Download file="metal-relay-frames.csv">각 판의 전하 변화 CSV</Download>
        </p>
      </Section>
      <Section n="03 / 06" id="recheck" title="조금씩 변하는 전기장이 판정을 바꿀까">
        <p>
          위에서는 1,000개가 될 때까지 전기장을 처음 값으로 고정했습니다. 이번에는 출발 번호를 맞추고
          유리·금속·기체의 전하가 바뀔 때마다 0.5 µs 간격으로 전기장을 새로 풀었습니다. {checked.length}가지
          조건을 검산했습니다.
        </p>
        <Recheck />
        <p>
          한 면 −95 pC 조건에서는 처음 전기장을 고정하면 84회, 갱신하면 100회가 도달합니다. 두 번 모두 도달한
          경로는 42개입니다. 갱신할 때만 도달한 58개와 고정할 때만 도달한 42개가 있어 총 100개가 서로 다른
          판정을 받았습니다.
        </p>
        <p>
          기본 양면에서는 두 방법 모두 265회에 도달합니다. 두 번 모두 도달한 출발은 242개뿐입니다. 한쪽에서만
          자란 경로가 각 23개입니다. 같은 난수로 시작해도 입자가 벽을 치는 순서가 달라지면 그 뒤에는 다른
          충돌을 겪습니다. 총횟수가 맞는다는 사실만으로 개별 섬광을 예측할 수는 없습니다.
        </p>
        <details>
          <summary>양면 조건과 한 면 조건의 시작 단계 검산표</summary>
          <Grid
            heads={["조건", "고정", "갱신", "판정 차이", "최대 변화 mV"]}
            rows={checked.map((t) => [
              names[t.name] ?? singleNames[t.name],
              String(t.frozen.k),
              String(t.updated.k),
              String(t.changed),
              f(t.peak * 1e3, 3),
            ])}
          />
          <p>
            <Download file="metal-screen-check.csv">짝지은 전기장 검산표 CSV</Download>
          </p>
        </details>
      </Section>
      <Section n="04 / 06" id="transfer" title="두 유리는 약 15 pC씩 잃고 방울은 0.0034 pC만 바뀌었습니다">
        <p>
          고정 전기장에서 먼저 자란 세 경로를 골라 처음부터 다시 풀었습니다. 양이온이 1,000개를 넘으면 전기장
          갱신 간격을 40 ns까지 줄였습니다. 이용할 수 있는 전하가 줄어들고 기체 속 전하도 전기장을 바꿉니다.
          표본을 고른 방식 때문에 세 경로의 평균을 전체로 확대할 수 없습니다.
        </p>
        <Twins />
        <p>
          세 번째 출발에서 양이온은 {f(base.max_at)} µs에 {base.maximum.toLocaleString("ko-KR")}개까지
          늘었습니다. {f(base.duration)} µs 후 남은 입자가 없어졌습니다. 위아래 유리에 각각 처음 전하의 79%
          정도가 남습니다. 방울에 남은 순전하는 {f(base.liquid, 5)} pC입니다. 양쪽 유리 전하의 합으로 보면
          거의 변하지 않습니다.
        </p>
        <p>
          전기장 에너지는 {f(base.drop_pJ! / 1000, 3)} nJ 줄었고 추정한 직접 가시광은 {f(base.flash_pJ)}{" "}
          pJ입니다. <strong>0.33%</strong>에 해당합니다. 한편 다섯 번째 출발은 전기장을 갱신하자 양이온{" "}
          {loser.maximum}개에서 꺾여 {loser.duration} µs 만에 사라졌습니다. 직접 들뜸은 {loser.direct}
          번입니다.{" "}
          <Link href="/gallium/induction">바깥 전극에서 두 경로를 구별할 수 있는지 살펴보세요.</Link>
        </p>
      </Section>
      <Section n="05 / 06" id="thin" title="유리 두께로 갈라지는 결과">
        <p>
          전하를 양면 각각 45 pC까지 내리고 네온을 14 Torr로 둡니다. 주변의 0 V 경계는 각 유리 바깥에서 5 mm
          떨어져 있습니다. 1 mm 유리에서는 800번 중 도달한 경로가 하나도 없었습니다. 0.25 mm로 줄이면 145번
          도달했습니다. 유리를 줄인 만큼 전기장의 분포와 전위가 달라집니다. 두께와 함께 외부 경계의 절대
          좌표도 달라지므로 얇을수록 좋다고 일반화할 수 없습니다.
        </p>
        <Grid
          heads={["0.25 mm 양면", "바꾼 조건", "도달 / 800"]}
          rows={(
            [
              ["thin14", "기본"],
              ["turn", "방울 중심 x = 0 mm"],
              ["thinshift", "윗면 자국 +2 mm"],
              ["surf", "윗면 전하 없음"],
              ["fine", "격자 간격 축소"],
              ["thin", "20 Torr"],
              ["thin30", "30 Torr"],
            ] as const
          ).map(([k, z]) => {
            const t = samples.find((t) => t.name === k)!;
            return [t.p + " Torr", z, String(t.k)];
          })}
        />
        <p>
          첫 경로의 직접 가시광은 {f(find("thin14-0").flash_pJ)} pJ로 줄었습니다. 얇은 판은 휘거나 파손될
          위험이 있어 차압을 받는 외벽으로 가정하지 않았습니다.{" "}
          <Link href="/gallium/liner">안판을 두면 뒤쪽 공간에서도 전자를 증폭시킬 수 있고</Link>{" "}
          <Link href="/gallium/flex">안판의 휨</Link>이 방울의 접촉을 바꿉니다.
        </p>
      </Section>
      <Section n="06 / 06" id="method" title="결과가 수치 설정에 얼마나 민감한가">
        <p>
          첫 경로를 다시 계산하며 전기장을 푸는 간격과 양이온 묶음의 최대 크기(기본 128개)를 바꿨습니다.
          마지막 행에서는 공간전하가 만드는 전기장을 제거했습니다. 출발 번호를 맞춰도 이후의 충돌 이력이
          바뀌므로 차이는 수치 오차와 표본 변동을 함께 포함합니다.
        </p>
        <Grid
          heads={["변경", "70 pC 최대 이온", "빛 pJ", "45 pC 최대 이온", "빛 pJ"]}
          rows={groups.map(([k, n]) => [
            n,
            ...["pair-", "thin14-"].flatMap((c) => {
              const t = find(c + k);
              return [t.maximum.toLocaleString("ko-KR"), f(t.flash_pJ, 3)];
            }),
          ])}
        />
        <p>
          여기서 빛은 네온의 3p 준위가 직접 들뜨는 횟수로 추정한 가시광입니다. 금속의 산화막이 전자를 내보내는
          정도와 자외선에 의한 추가 전자 방출은 측정되지 않았습니다.{" "}
          <Link href="/gallium/pulse#method">입자·전기장 계산 근거</Link>와{" "}
          <Link href="/gallium/flash">사람 눈까지 가는 빛</Link>을 따로 정리했습니다.
        </p>
        <p>
          {table.length}개 경로의 계산 조건과 전하 보존 오차는 표로 제공합니다. 시간 열은 약 1 µs마다
          기록했습니다.
        </p>
        <p>
          <Download file="metal-relay-ledger.csv">경로별 에너지 CSV</Download>
          {" · "}
          <Download file="metal-relay-clock.csv">입자 수와 전하 CSV</Download>
        </p>
      </Section>
    </Paper>
  );
}
