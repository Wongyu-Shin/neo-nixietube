"use client";
import { useState } from "react";
import s from "../loupe/loupe.module.css";
import { Choice, Range, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { Plot, f, Switch, warm, cool, purple } from "./Chart";
import fields from "./fields.json";
import checks from "./trials.json";
import study from "./paths.json";
const states = fields.state,
  ms = states.map((v) => +v.ms.toFixed(2));
const paths: Record<string, { a: number; b: number; pickup: number }> = study.cases;
const trans: Record<string, { cos: number; amp: number; t: number[][] }> = checks.data;
export function Motion() {
  const [i, t] = useState(13),
    [key, select] = useState("ions");
  const p = states[i],
    depth = fields.depth.filter((v) => v.ms === p.ms),
    z = depth.map((v) => v.z);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>금속판에서 멀어지는 유리</b>
        <span>평균 +10 µC/m² · 10 mm/s</span>
      </div>
      <Range
        name="분리 뒤 시각"
        min={0}
        max={ms.length - 1}
        value={i}
        onChange={t}
        format={(j) => String(ms[j])}
        unit="ms"
      />
      <Plot
        title="액정 두께 전체에서 평균한 기울기 변화"
        lines={[
          ["왼쪽", warm, states.map((v) => v.theta)],
          ["오른쪽", cool, states.map((v) => v.other)],
        ]}
        x={ms}
        unit="°"
        digits={3}
        index={i}
        domain={["0", "48 ms"]}
        band={[6, 14]}
      />
      <Metrics
        items={[
          ["금속까지 틈", +p.gap.toFixed(2), "µm"],
          ["가로 전기장", f(p.Ex, 1), "kV/m"],
          ["세로 전기장", f(p.Ez, 1), "kV/m"],
        ]}
      />
      <p className={s.note}>
        왼쪽 전극 틈의 한가운데, 액정 두께의 절반 지점에서 읽은 전기장입니다. 초록색 구간 동안 빛을 모읍니다. 아래에서
        같은 위치의 깊이별 상태를 확인하세요.
      </p>
      <Switch
        name="깊이별 수치"
        value={key}
        change={select}
        options={{ ions: "이온 농도", orientation: "분자 각도", potential: "전위", field: "세로 전기장" }}
      />
      {key === "ions" ? (
        <Plot
          x={z}
          title="처음 농도를 1로 둔 비율"
          lines={[
            ["양이온", warm, depth.map((v) => v.plus)],
            ["음이온", cool, depth.map((v) => v.minus)],
          ]}
          domain={["빗살 쪽 0", "유리 쪽 10 µm"]}
          unit="배"
          markers
          digits={2}
        />
      ) : (
        <Plot
          title="아래에서 위로"
          domain={["빗살 쪽 0", "유리 쪽 10 µm"]}
          x={z}
          unit={key === "orientation" ? "°" : key === "potential" ? "V" : "kV/m"}
          lines={[
            [
              key === "orientation" ? "각도" : key === "potential" ? "전위" : "전기장",
              purple,
              depth.map((v) => (key === "orientation" ? v.angle : key === "potential" ? v.potential : v.normal)),
            ],
          ]}
          digits={key === "field" ? 1 : 2}
          markers
        />
      )}
      <Metrics
        items={[
          ["왼쪽 열 순이온 전하", f(p.total, 2), "µC/m²"],
          ["A 순간 신호", f(p.A, 2), "%p"],
          ["B 순간 신호", f(p.B, 2), "%p"],
        ]}
      />
      <p className={s.note}>
        이온 전하는 왼쪽 틈 중앙의 세로 열 하나만 적분한 값입니다. 양·음 이온이 옆으로도 이동해 한 열의 합이 바뀝니다.
        전체 영역에서는 두 종류 각각의 총량이 보존됩니다.{" "}
        {ms[i] === 0 && "판이 닿아 있는 순간의 광학 신호는 기준값입니다. 전반사로 판독할 틈은 아직 없습니다."}
      </p>
    </div>
  );
}
const option = { "0": "접지", "50": "50 µm", "250": "250 µm", "1000": "1 mm", "-1": "고립" };
const rising = { "1": "1 mm/s", "10": "10 mm/s", "100": "100 mm/s", "-1": "즉시 6 mm" };
export function Return() {
  const [k, change] = useState("0"),
    [v, speed] = useState("10");
  const d = paths["lift/" + k + "/" + v];
  const row = trans["lift/" + v + "/" + k];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>유리의 전하는 그대로 두고 금속 조건만 바꾸기</b>
        <span>균일 +10 µC/m²</span>
      </div>
      <div className={s.two}>
        <Choice name="금속과 주변의 결합 길이 L" value={k} options={option} onChange={change} />
        <Choice name="금속의 분리 속도" value={v} options={rising} onChange={speed} />
      </div>
      <Metrics
        items={[
          ["A · 반사", f(d.a, 3), "%p"],
          ["B · 반사", f(d.b, 3), "%p"],
          ["한 번만 통과", f(row.cos, 3), "%p"],
        ]}
      />
      <Plot
        title="시간 변화만 따로 보는 투과 비교 계산"
        x={row.t.map((r) => r[0])}
        lines={[
          ["선택 조건", cool, row.t.map((r) => r[1])],
          ["같은 속도와 접지", warm, trans["lift/" + v + "/0"].t.map((r) => r[1])],
        ]}
        unit="%p"
        domain={["0", "40 ms"]}
        band={[6, 14]}
      />
      <p className={s.note}>
        A와 B는 155 µm 유리의 반사값입니다. 아래 시계열은 투명한 상대 전극과 100 µm 유리를 가정하고 빛을 한 번만
        통과시킨 별도 대조입니다.{" "}
        {k === "-1"
          ? "이상적인 고립 평판에서는 평균 성분이 사라집니다. 부분 무늬는 남을 수 있습니다."
          : "같은 양을 남겨도 상대 금속이 뒤늦게 떨어지면 신호가 바뀝니다."}
      </p>
    </div>
  );
}
export function Depth() {
  const [a, pick] = useState("155"),
    [j, index] = useState(5);
  const vs = fields.transfer.filter((v) => v.t === Number(a)),
    w = vs.map((v) => v.w);
  const [ions, set] = useState("1");
  const q = [-10, 0, 1, 3, 10, 20, 30, 50];
  const curve = (n: string) => q.map((t) => trans["ions/" + n + "/" + t].cos);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>전하 무늬와 유리 두께의 관계</b>
        <span>단일 통과 · 초기 변화율</span>
      </div>
      <Switch
        name="시료 두께"
        value={a}
        change={pick}
        options={Object.fromEntries([100, 155, 170, 300, 500, 700].map((v) => [v, v + " µm"]))}
      />
      <Range name="무늬 한 주기" min={0} max={w.length - 1} value={j} onChange={index} format={(n) => w[n] + " mm"} />
      <Plot
        title="균일한 입력에 대한 초기 변화율의 비"
        unit="%"
        lines={[
          ["선택한 유리", warm, vs.map((v) => 100 * v.amp)],
          ["100 µm", cool, fields.transfer.filter((v) => v.t === 100).map((v) => 100 * v.amp)],
        ]}
        x={w.map((v) => Math.log10(v))}
        index={j}
        domain={["0.20", "10 mm · 로그 간격"]}
        markers
        range={[0, 100]}
      />
      <p className={s.note}>
        두께 {a} µm에서 {w[j]} mm 무늬는 처음 변화율이 균일한 전하의 {f(vs[j].amp * 100, 2)}%입니다. 전하가 이동하기
        직전의 단일 통과 계산입니다. 시간 적분, 두 번 통과하는 효과와 두 줄의 차를 취하는 단계는 다음 계산에 들어갑니다.
      </p>
      <hr />
      <Choice
        name="액정 속 이온 농도"
        value={ions}
        onChange={set}
        options={Object.fromEntries([0, 0.1, 0.3, 1, 3, 10].map((v) => [v, v + "배"]))}
      />
      <Plot
        title="균일한 전하를 바꿨을 때 단일 통과 밝기 차이"
        lines={[
          ["선택한 농도", warm, curve(ions)],
          ["기준 농도", cool, curve("1")],
        ]}
        unit="%p"
        x={q}
        domain={["−10", "+50 µC/m²"]}
        markers
      />
      <p className={s.note}>
        아래 그래프는 100 µm 유리로 고정하고 6~14 ms 노출을 적용합니다. 농도가 낮으면 밝기가 전하량을 따라 계속 늘지
        않을 수 있습니다. 점 사이의 선은 눈금 안내용입니다.
      </p>
    </div>
  );
}
export function Changes() {
  const [mode, select] = useState("bias");
  const lists: Record<string, string[][]> = {
    bias: [
      ["test/no", "0 V"],
      ["test/low", "1 V"],
      ["test/high", "3 V"],
      ["wide", "5 V"],
      ["test/flip", "−5 V"],
    ],
    time: [
      ["test/earlier", "5 ms 전"],
      ["wide", "동시"],
      ["test/late", "2 ms 뒤"],
      ["test/delay", "8 ms 뒤"],
    ],
    low: [
      ["test/none", "0배"],
      ["test/slow", "0.1배"],
      ["wide", "기준"],
      ["test/fast", "10배"],
      ["test/nonlinear", "0배 · +30"],
      ["test/reverse", "0배 · +50"],
    ],
    spread: [
      ["compare/0", "100 / 400"],
      ["compare/1", "100 / 200"],
      ["compare/2", "100 / 132"],
      ["compare/3", "155 / 200"],
      ["compare/4", "260 / 200"],
    ],
    flex: [
      ["touch/0/-10/0", "−10 · 0"],
      ["touch/0/0/0", "0 · 0"],
      ["touch/0/10/0", "+10 · 0"],
      ["touch/1/10/0", "+10 · 1"],
      ["touch/10/10/0", "+10 · 10"],
    ],
  };
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>측정기가 표면에 주는 영향</b>
        <span>반사 · 6~14 ms</span>
      </div>
      <Switch
        name="바꿀 조건"
        value={mode}
        change={select}
        options={{ bias: "양쪽 전압 차", time: "전극 시작", low: "이온 농도", spread: "유리와 전극", flex: "휨 분극" }}
      />
      <Grid
        heads={[
          mode === "spread" ? "유리 / 주기" : mode === "flex" ? "휨 / 전하" : "조건",
          "A (%p)",
          "B (%p)",
          "유도량",
        ]}
        rows={lists[mode].map(([key, label]) => {
          const v = paths[key];
          return [label, f(v.a, 3), f(v.b, 3), f(v.pickup, 4)];
        })}
      />
      <p className={s.note}>
        유도량은 전극을 켠 직후 접촉 중인 금속에 유도할 수 있는 국소 전하의 최대 절댓값(µC/m²)입니다.{" "}
        {mode === "spread"
          ? "치수 단위는 µm입니다. 두께나 전극 간격을 바꾸면 같은 각도에서 빛이 지나가는 위치도 달라집니다."
          : mode === "flex"
            ? "휨 분극 계수는 pC/m, 오른쪽 전하는 µC/m²입니다. 전하가 0인 줄부터 비교하세요."
            : mode === "low"
              ? "기본 입력은 +10 µC/m²입니다. 끝의 두 줄은 각각 +30과 +50으로 키운 경우입니다."
              : "기본 입력은 +10 µC/m²입니다."}
      </p>
    </div>
  );
}
