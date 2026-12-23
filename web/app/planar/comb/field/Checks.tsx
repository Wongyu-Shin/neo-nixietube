import Link from "next/link";
import { Grid, Download } from "../../../lab/ui";
import s from "../../../study/study.module.css";
import { pct, fmt, range, projections, radiance, measured } from "../model";
import screen from "../../comb-screen.json";
import verify from "../../comb-gas-verify.json";

const methods = [
  ["bare", "연결부 노출"],
  ["aperture", "창 안쪽에서 차광"],
  ["source", "열선 양끝 방출 억제"],
  ["ground", "저전위 금속판"],
  ["clear", "금속판이 투명하다고 가정"],
];
export function First() {
  return (
    <details>
      <summary>초기 137조건에서 창에 붙이는 가림막과 내부 전극을 비교한 이유</summary>
      <p>
        먼저 폭 12 mm의 칸마다 열선을 몇 가닥 놓을지 바꿨습니다. 네온 압력은 4, 8, 12 Torr로 나눴습니다. 아래는 발광
        영역이 넓고 가로획이 세 개인 8을 8 Torr에서 켠 경우입니다. 세로선은 한 열, 가로선은 한 행을 덮습니다. 열선과
        숫자판의 간격은 1.5 mm입니다.
      </p>
      <Grid
        heads={["방향과 가닥 수", "간격", "모양 일치도", "획 충족률", "획 안 광속 / 방출 전류"]}
        rows={screen.options
          .filter((a) => a.torr === 8)
          .map((a) => [
            (a.vertical ? "세로 " : "가로 ") + a.count,
            a.pitch ? fmt(a.pitch, 1) + " mm" : "한 가닥",
            pct(a.match),
            pct(a.covered),
            fmt(a.core) + " lm/A",
          ])}
      />
      <p>
        한 가닥은 획 안에 보내는 빛의 합이 높아도 빠진 획이 많습니다. 세 가닥을 2.4 mm 간격으로 놓으면 두 지표가 모두
        올랐습니다. 이 상태에서 다섯 숫자를 한 띠로 잇고 12 Torr로 바꿔, 열 숫자 각각을 위아래 −25°, −15°, 정면, +15°,
        +25°에서 봤습니다. 아래 표는 각 열의 가장 나쁜 값입니다.
      </p>
      <Grid
        heads={["대책", "정면 누출", "다섯 방향 누출", "획 충족률", "모양 일치도"]}
        rows={methods.map(([key, name]) => {
          const items = screen.views.filter((v) => v.variant === key);
          return [
            name,
            pct(Math.max(...items.filter((v) => !v.angle).map((v) => v.spill)), 2),
            pct(Math.max(...items.map((v) => v.spill)), 2),
            pct(Math.min(...items.map((v) => v.covered)), 2),
            pct(Math.min(...items.map((v) => v.match)), 2),
          ];
        })}
      />
      <p>
        창의 안쪽 면에서 중심 위아래 15.2 mm만 열어 놓으면 옆에서 볼 때 띠가 다시 드러납니다. 열선 위아래 14.25 mm
        안쪽에서 출발한 전자만 남기면 누출은 줄지만 방출 면적도 줄어듭니다. 금속판은 숫자판에서 0.3 mm 떨어진 자리에
        놓고 중심 위아래 15.3 mm를 열었습니다.
      </p>
      <p>
        마지막 행은 금속판이 전자의 이동에는 똑같이 작용하되 빛을 그대로 통과시킨다는 계산 실험입니다. 빛을 가리는
        작용을 빼도 누출이 거의 같다는 것은, 이 조건에서 금속판이 빛의 발생 위치부터 바꿨다는 뜻입니다.
      </p>
      <p>
        이 {screen.n.toLocaleString("ko-KR")}개 경로는 첫 비탄성 충돌, 표면 도달 또는 180 ns까지 추적했습니다.
        전자끼리의 작용과 표면 간의 일함수 차이를 생략한 초기 선별용 계산입니다. 아래에서는 이를 추가하고 간격과 전압도
        다시 정합니다.
      </p>
      <div className={s.rel}>
        <Download file="p10-comb-screen.csv">초기 배치 137조건</Download>
        <Download file="p10-comb-masks.csv">차광 위치와 방향 250조합</Download>
      </div>
    </details>
  );
}

const validation = [
  ["cross", "기준", 3.8, "0.125"],
  ["new", "난수 변경", 3.8, "0.125"],
  ["fine", "세밀한 격자", 3.8, "0.100"],
  ["trim", "전압 변경", 3.6, "0.125"],
  ["trimfine", "전압과 격자", 3.6, "0.100"],
] as const;
const sample = (name: string) => (name === "cross" ? projections : verify.angles.filter((i) => i.study === name));
function compared(name: string, ref: string) {
  const base = sample(ref);
  return sample(name).map((p) => p.cd / base.find((q) => q.d === p.d && q.ax === p.ax && q.ay === p.ay)!.cd - 1);
}
function span(name: string, ref: string) {
  const v = compared(name, ref);
  return pct(Math.min(...v), 2) + "~" + pct(Math.max(...v), 2);
}
export function Confidence() {
  return (
    <>
      <h3>전자 출발 순서와 격자 크기를 바꾼 뒤에도 읽을 수 있을까</h3>
      <p>
        같은 조건에서도 입자를 뽑을 때 쓰는 난수가 달라지면 빛이 조금 달라집니다. 같은 전압으로 한 번 더 계산하고, 격자
        간격을 줄였습니다. 전압에 여유가 있는지 확인하려고 가림판과 뒷판, 투명 전극을 묶은 G 단자와 쉬는 행도 3.8 V에서
        3.6 V로 내렸습니다.
      </p>
      <p>
        각 줄에서 열 숫자를 가로와 세로 각각 −25°, 0°, +25°의 조합으로 보았습니다. 전자 계산 열 번으로 얻은 아홉
        방향씩의 투영입니다. 대각선 각도는 각 축의 기울기를 따로 적용합니다. 모두{" "}
        <Link href="/planar/comb#ten">같은 판정 기준</Link>을 적용합니다.
      </p>
      <Grid
        heads={[
          "조건",
          "G와 쉬는 행",
          "격자 기준",
          "통과",
          "최소 일치도",
          "최소 획 충족률",
          "최저 충족률의 숫자와 방향",
          "최대 누출",
          "획 휘도 cd/m²",
        ]}
        rows={validation.map(([tag, label, bias, h]) => {
          const items = sample(tag);
          const low = items.reduce((f, x) => (x.covered < f.covered ? x : f));
          return [
            label,
            bias + " V",
            h + " mm",
            items.filter(measured).length + " / " + items.length,
            pct(Math.min(...items.map((v) => v.match)), 2),
            pct(low.covered, 2),
            low.d + " · " + low.ax + "°, " + low.ay + "°",
            pct(Math.max(...items.map((v) => v.spill)), 3),
            range(
              items.map((v) => radiance(v.cd)),
              3,
            ),
          ];
        })}
      />
      <p>
        위 기준을 모두 통과해도 난수만 바꾼 계산에서 가장 약한 숫자 7은 95% 문턱에서 0.30%p도 떨어져 있지 않습니다.
        눈으로 읽은 시험이나 실물의 합격률과 구분합니다. 같은 숫자의 같은 시점끼리 일대일로 비교한 휘도 변화는 난수만
        바꾸면 {span("new", "cross")}, 격자도 줄이면 {span("fine", "cross")}입니다.
      </p>
      <p>
        바뀐 격자는 금속 획 가장자리와 선 가까이의 전기장을 다르게 표현합니다. 0.100 mm 쪽에서 전체적으로 더 밝아져 절대
        휘도는 더 살펴야 합니다. 3.6 V로 내렸을 때도 0.125 mm에서 {span("trim", "cross")}, 0.100 mm에서{" "}
        {span("trimfine", "fine")} 밝아졌습니다. 각 줄의 난수도 달라 두 효과의 크기를 정확히 분리하지는 못합니다.
      </p>
      <p>
        추가 단자 없이 해 볼 수 있는 다음 시험은 3.8 V와 3.6 V를 같은 시편에서 번갈아 거는 것입니다. 7의 위쪽 가로획과
        4의 가로세로가 만나는 곳을 먼저 기록합니다. 반사가 가장 적은 정면에서만 전압을 고르면 다른 방향의 끊김을
        놓칩니다.
      </p>
      <div className={s.rel}>
        <Download file="p10-comb-angles-verify.csv">다시 본 360개 시점</Download>
        <Download file="p10-comb-cases-verify.csv">추가 40조건</Download>
        <Download file="p10-comb-history-verify.csv">전기장 계산 480회</Download>
      </div>
    </>
  );
}
