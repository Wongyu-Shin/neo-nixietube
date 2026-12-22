import Link from "next/link";
import { Download, Grid, Paper, Section } from "../../lab/ui";
import s from "../../study/study.module.css";
import { Foil, Wetted } from "./Foil";
import { find, rows, diameter } from "./model";
import { rows as flat } from "../liner-flex.json";
import { check } from "../liner-plate.json";
export const metadata = { title: "필름이 휘면 방울이 닿는 폭은 · 판과 액체의 평형" };
const sections = [
  ["bend", "얇은 판과 방울의 무게"],
  ["model", "판 두 장 휘어 보기"],
  ["line", "접촉선과 면적"],
  ["compare", "세 계산의 차이"],
  ["test", "검증과 실제 오차"],
];
const f = (v: number, n = 2) => v.toFixed(n).replace("-", "−");
export default function Page() {
  return (
    <Paper
      index="02 Q  /  FLEXIBLE WINDOWS"
      title="방울 하나가 판을 얼마나 휠까"
      sections={sections}
      summary="압력이 같은 두 공간 사이에도 방울의 무게와 접촉선의 힘이 작용합니다. 얇은 필름이 휘고 방울이 모양을 바꾸며 접촉 폭이 달라지는 과정을 풀었습니다."
    >
      <Section id="bend" n="01 / 05" title="배율을 높이려 얇게 만든 판에 생긴 문제">
        <p>
          <Link href="/gallium/liner">판 뒤에 빈틈을 두는 계산</Link>에서는 판이 평행하고 단단하다고
          가정했습니다. 얇은 필름으로 만들면 방울이 지나갈 때마다 틈이 바뀝니다. 0.5 g 방울의 무게는 4.90
          mN입니다. 면적이 작은 곳에 이 힘이 모이면 그곳의 휨이 주변보다 커집니다.
        </p>
        <p>
          예를 들어 가로 35 mm, 세로 25 mm, 두께 0.10 mm인 판 두 장을 3 mm 떨어뜨려 놓습니다. 테두리의 위치는
          고정하고 회전은 허용합니다. 방울만 있을 때 느슨한 아랫판의 <strong>선형</strong> 처짐은 0.86 mm로
          나옵니다. 판 두께를 훌쩍 넘겨 이 근사를 벗어납니다. 필름이 늘어나며 버티는 힘과 자중을 넣고 방울
          모양까지 갱신하면 아랫판이 약 0.20 mm 내려갑니다.
        </p>
        <p className={s.warn}>
          안쪽 접촉판의 처짐을 가늠하는 계산입니다. 외장은 별도로 압력을 지탱해야 합니다. 가정에서 감압하거나
          액체금속을 취급하는 실험은 포함하지 않습니다.
        </p>
      </Section>
      <Section id="model" n="02 / 05" title="처짐이 커지면 필름이 팽팽해집니다">
        <p>
          장력은 필름을 미리 당겨 둔 힘을 폭으로 나눈 값입니다. 20 N/m라면 25 mm 변을 따라 합계 0.5 N의
          힘입니다. 앞 공간과 뒤 공간의 압력 차이 2 Pa도 판 전체에 걸쳐 작용하면 1.75 mN입니다. 기체가
          통하더라도 압력이 평형에 도달하는 동안 판이 흔들릴 수 있습니다. 아래는 해당 압력 차이가 유지될 때의
          정적 응답입니다.
        </p>
        <Foil />
        <p>
          처짐을 줄이려면 장력을 올리거나 판을 두껍게 할 수 있습니다. 전자는 고정부의 변형과 시간에 따라
          장력이 풀리는 문제를, 후자는 <Link href="/gallium/liner#target">전기적 배율의 손실</Link>을 확인해야
          합니다. 간격을 정할 때는 격막 자체의 휨과 평탄도 오차도 필요합니다.
        </p>
      </Section>
      <Section id="line" n="03 / 05" title="두 판에 똑같은 폭의 자국을 남길 수 있을까">
        <p>
          방울은 길을 따라가며 원형 접촉면의 지름에 가까운 폭을 훑습니다. 가운데에 4 × 4 mm 자국을 가정하려면
          적어도 4 mm 폭을 지나야 합니다. 위아래의 접촉선은 서로 높이가 달라 압력도 다릅니다. 필름이 얼마나
          휘었는지에 따라 두 선의 지름도 바뀝니다.
        </p>
        <Wetted />
        <p>
          <a href="https://engineering.purdue.edu/oxidemems/conferences/mems2010/pdf/papers/MP61.pdf#page=4">
            Liu·Sen·Kim의 저산소 질소 중 갈린스탄 접촉각
          </a>
          을 바탕으로 한 민감도 분석입니다. 중간각은 전진각과 후퇴각의 평균입니다. 산화막이 당기거나 접촉선이
          멈춘 경우, 두 판에서 서로 다른 재료를 쓴 경우의 실제 운동은 별개입니다.
        </p>
      </Section>
      <Section id="compare" n="04 / 05" title="단순한 판 계산이 빗나가는 정도">
        <p>
          아래 표는 같은 필름 자중과 방울에 대해 중심에서 두 판의 간격이 얼마나 늘어나는지 비교합니다. 첫 열은
          휨과 초기 장력만 고려합니다. 다음 열에서는 늘어난 면의 탄성도 포함합니다. 마지막 열에서는 접촉선의
          위치와 기울기, 눌리는 면적까지 반복해서 갱신합니다. 기준은 초기 3 mm입니다.
        </p>
        <Grid
          heads={["0.1 mm · 초기 장력", "선형 µm", "늘어남 포함 µm", "방울 재계산 µm"]}
          rows={[0, 5, 20, 50].map((T) => {
            const t = flat.find(
              (a) =>
                a.label === "clean" &&
                a.n === 23 &&
                a.h === 0.1 &&
                a.T === T &&
                a.dp === 0 &&
                a.x === 2 &&
                a.g === 3 &&
                a.sag &&
                a.E === 480e6 &&
                a.nu === 0.45 &&
                !a.quad,
            )!;
            return [
              T + " N/m",
              f(t.lower.flat + t.upper.flat, 1),
              f(t.gap_um, 1),
              f((find(0.1, T).z.center_gap_mm - 3) * 1000, 1),
            ];
          })}
        />
        <details>
          <summary>막의 힘과 방울의 압력을 이어 주는 방법</summary>
          <p>
            <a href="https://www.teflon.com/en/-/media/files/teflon/teflon-fep-film-properties-bulletin.pdf?rev=d2270463995548c1a469d15955828540#page=2">
              FEP 필름 자료의 탄성계수 480 MPa
            </a>
            와 <a href="https://www.teflon.com/en/products/product-selection-guide">비중 2.15</a>를 썼습니다.
            푸아송비는 0.45로 가정했습니다. 한 방향으로 당겼을 때 폭이 줄어드는 비율을 정하는 값입니다. 두
            면의 비대칭과 크리프, 즉 오래 힘을 받는 동안 남는 변형은 반영하지 않았습니다.
          </p>
          <p>
            첫 계산은{" "}
            <a href="https://repository.tudelft.nl/file/File_59ff86f0-111a-4ab6-bf7c-a08f5a75edc8#page=149">
              단순 지지 판의 이중 사인 급수
            </a>
            를 씁니다. 방울이 누르는 원판의 압력과 그 가장자리를 따라 반대로 당기는 표면장력을 따로
            적분합니다. 다음 계산은{" "}
            <a href="https://dcn.nat.fau.eu/wp-content/uploads/Master-dVeldmanTUe-2015.pdf#page=78">
              푀플·폰 카르만 판 이론
            </a>
            에서 두 방향의 면내 변위와 수직 처짐을 모두 바꾸며 총 위치에너지가 작아지는 모양을 찾습니다.
            기울기 제곱의 절반이 늘어남에 기여합니다.
          </p>
          <p>
            마지막 계산은 접촉선을 따라 처짐과 기울기의 평균을 구합니다. 새 접촉선 높이와 기울기로{" "}
            <Link href="/gallium/bridge#equation">방울의 압력과 곡률</Link>을 다시 구하고 판이 휘어 늘어난
            부피를 빼서 전체 방울 부피를 보존합니다. 접촉면의 수압 변화는 면적 평균으로 적용합니다. 원형
            접촉선 가정과 비대칭으로 휘는 직사각형 판 사이의 차이는 둘레 높이 편차로 기록했습니다. 접선 방향
            힘과 핀 고정, 점탄성, 전기력은 생략했습니다.
          </p>
        </details>
      </Section>
      <Section id="test" n="05 / 05" title="계산이 수렴해도 표면이 달라지면 결과가 바뀝니다">
        <Grid
          heads={["방향별 모드", "아래 중심 µm", "윗면 접촉 지름 mm", "아래 둘레 높이차 µm"]}
          rows={[15, 23, 31, 39].map((n) => {
            const t = find(0.1, 0, 0, "clean", n).z;
            return [n, f(t.lower.center, 3), f(diameter(t.top), 4), f(t.lower.uneven_um, 3)];
          })}
        />
        <p>
          모드를 늘려 더 짧은 길이의 휨을 표현했습니다. 방울이 창 중앙에서 8 mm 옆으로 옮겨지면 아래 접촉선의
          가장 높은 곳과 낮은 곳의 차이가 {f(find(0.1, 0, 0, "clean", 23, 3, 8).z.lower.uneven_um, 1)} µm에
          이릅니다. 중심의 원형 근사를 가장자리까지 그대로 연장하기 어렵습니다.
        </p>
        <p>
          {rows.length}개 조합에서 위아래 합력과 방울 무게의 불일치는 최대{" "}
          {Math.max(...rows.map((z) => Math.abs(z.balance))).toExponential(2)} mN입니다. 균일 압력을 받는 단순
          지지 정사각형 판의 중앙 처짐을 무차원화한 값은 {check.at(-1)!.coefficient.toFixed(8)}입니다. 이
          검산으로 실제 필름의 탄성이나 장력을 알 수는 없습니다.
        </p>
        <p>
          먼저 대기압에서 금속 없이 같은 막을 수평으로 지지하고, 질량이 확인된 0.5 g 추와 넓은 받침으로 하중
          전후의 처짐과 장력 변화를 봅니다. 표면장력과 접촉선은 이 방법으로 재현되지 않습니다. 장력 추정이
          불안정하면 막을 사용한 방전 계산은 보류합니다.
        </p>
        <p>
          <Download file="metal-liner-plate.csv">선형 응답 CSV</Download>
          {" · "}
          <Download file="metal-liner-convergence.csv">정사각형 검산 CSV</Download>
          {" · "}
          <Download file="metal-liner-flex.csv">늘어남과 자중 CSV</Download>
          {" · "}
          <Download file="metal-liner-contact.csv">접촉선과 필름 CSV</Download>
        </p>
      </Section>
    </Paper>
  );
}
