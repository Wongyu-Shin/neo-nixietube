"use client";
import { useState } from "react";
import { Choice, Metrics, Range } from "../../../study/Controls";
import { Grid } from "../../../lab/ui";
import { Trace } from "../../charts";
import { small, z } from "../model";
import { geometry, requirements } from "../decision";
import time from "../head-time.json";
import grid from "../head-grid.json";
import v from "../../orbit/drum.module.css";
import c from "../force.module.css";

const names: Record<string, string> = {
  selected: "300 → 65 · 50 µm 뒤 틈과 통기구",
  constant: "300 → 65 · 간격을 기준으로 이동",
  inverse: "300 → 65 · 간격 제곱의 역수로 이동",
  noport: "300 → 65 · 뒤 틈 50 µm, 통기구 없음",
  old: "300 → 65 · 뒤 틈 70 µm, 통기구 없음",
  start: "150 → 50 · 간격을 기준으로 이동",
  shaped: "150 → 50 · 간격 네제곱의 역수로 이동",
  far: "350 → 50 · 최대 속도 초과",
  close: "350 → 75 · 보강판 변위 감소",
};
export function Travel() {
  const [key, choose] = useState("selected"),
    [i, at] = useState(44),
    [scale, set] = useState("log");
  const pts = time.points.filter((y) => y.key === key);
  const row = time.rows.find((y) => y.key === key)!;
  const m = pts[i],
    tail = scale === "last";
  const first = tail ? Math.round(row.ms / 10) : 0;
  const readings = pts.slice(first);
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>빈 검출기에서 신호가 사라지는 과정</h3>
      <div className={c.controls}>
        <Choice
          name="이동 방식과 간격 (µm)"
          value={key}
          onChange={(k) => {
            choose(k);
            at(44);
          }}
          options={names}
        />
        <Choice
          name="그래프 범위"
          options={{ log: "힘의 크기 · 로그", last: "멈춘 뒤 · 부호 포함", move: "보강판 뒤 틈의 변화" }}
          value={scale}
          onChange={(k) => {
            set(k);
            at(44);
          }}
        />
      </div>
      <Trace
        x={readings.map((p) => p.ms)}
        label="이동을 시작한 뒤"
        unit="ms"
        marker={i - first}
        cursor={(i) => at(i + first)}
        series={[
          {
            name:
              scale === "move"
                ? "보강판 뒤 틈 (µm)"
                : tail
                  ? "막의 변위로 환산한 힘 (mg 상당)"
                  : "힘의 절댓값 (mg 상당)",
            values: readings.map((p) => (scale === "move" ? p.rear : tail ? p.mg : Math.abs(p.mg))),
          },
        ]}
        logarithm={scale === "log"}
        baseline={scale === "log" ? 0.01 : tail ? 0 : undefined}
        floor={scale === "log" ? 0.00001 : undefined}
      />
      <Range
        name="이동 시작 후"
        min={first}
        max={pts.length - 1}
        value={i}
        onChange={at}
        unit="ms"
        format={(i) => String(pts[i].ms)}
      />
      <Metrics
        items={[
          ["시료와 막 평형면 사이", z(m.h), "µm"],
          ["뒤쪽 틈", z(m.rear, 3), "µm"],
          ["빈 상태 힘", small(m.mg, 4), "mg 상당"],
          ["이동 정지", row.ms, "ms"],
          ["0.01 mg 안에 유지", row.settle === null ? "—" : z(row.settle * 1000, 0), "ms"],
          ["최대 이동 속도", z(row.speed, 3), "mm/s"],
        ]}
      />
      <p className={v.note} data-bad={m.ms / 1000 < (row.settle ?? Infinity)}>
        {m.ms < row.ms
          ? "이동 중입니다."
          : m.ms / 1000 < (row.settle ?? Infinity)
            ? "시료가 멈췄지만 막은 아직 돌아오고 있습니다."
            : "빈 상태에 설정한 범위에 들어왔습니다. 실제 기판에서도 다시 확인합니다."}{" "}
        음수는 시료에서 멀어지는 방향입니다. 그래프는 10 ms, 대기 시간은 1 ms 간격으로 평가했습니다.
      </p>
    </div>
  );
}
export function Retain() {
  const [i, at] = useState(53);
  const get = (k: string) => time.points.filter((r) => r.key === k && r.ms >= 400 && r.ms <= 800);
  const empty = get("selected");
  const series = [
    ["retained", "유지"],
    ["leak", "6.5초"],
    ["quick", "1초"],
  ].map(([k, name]) => ({ name, values: get(k).map((v, t) => v.mg - empty[t].mg) }));
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>같은 이력을 가진 빈 동작을 뺀 뒤</h3>
      <Trace
        x={empty.map((x) => x.ms)}
        series={series}
        label="이동 시작 후 · 힘 차이 (mg 상당)"
        marker={i - 40}
        cursor={(x) => at(x + 40)}
        unit="ms"
      />
      <Range
        name="기다린 뒤 읽는 때"
        min={40}
        max={80}
        value={i}
        onChange={at}
        format={(x) => String(x * 10)}
        unit="ms"
      />
      <Metrics items={series.map((r) => [r.name, z(r.values[i - 40], 4), "mg 상당"])} />
      <p className={v.caption}>
        이동 시작 시점의 전하를 같게 두고 1 mm 띠를 넣었습니다. 이 비교는 순간값을 보여 줍니다. 아래의 보수적인 계산은
        먼 거리의 첫 변환을 시작할 때부터 전하가 줄어든다고 봅니다.
      </p>
    </div>
  );
}
export function Corners() {
  const [thick, t] = useState("10"),
    [stress, s] = useState("0.5"),
    [gap, g] = useState("50");
  const r = time.corners.find((x) => x.t === +thick && x.s === +stress && x.gap === +gap)!;
  const group = time.corners.filter((x) => x.t === +thick && x.gap === +gap);
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>같은 도면이라도 뒤쪽 틈과 장력이 다르면</h3>
      <div className={c.controls}>
        <Choice name="실제 막 두께 (µm)" value={thick} onChange={t} options={{ 9: "9", 10: "10", 11: "11" }} />
        <Choice
          name="초기 응력 (MPa)"
          value={stress}
          onChange={s}
          options={{ 0: "0", "0.5": "0.5", 1: "1", 2: "2", 5: "5" }}
        />
        <Choice name="실제 뒤쪽 틈 (µm)" value={gap} onChange={g} options={{ 45: "45", 50: "50", 55: "55" }} />
      </div>
      <Metrics
        items={[
          ["감도", z(r.slope, 2), "fF/mg"],
          ["변위 최댓값", z(r.peak, 3), "µm"],
          ["432 ms의 빈 신호", small(r.at432, 4), "mg 상당"],
        ]}
      />
      <Grid
        heads={["응력 (MPa)", "기다릴 시간", "민감도 (fF/mg)"]}
        rows={group.map((y) => [y.s, z(1000 * y.settle, 0) + " ms", z(y.slope, 2)])}
      />
      <p className={v.note} data-bad={r.peak > 6 || r.settle > 0.432}>
        {r.peak > 6
          ? "움직임이 6 µm 예산을 넘습니다. 이동 계획을 다시 잡습니다."
          : r.settle > 0.432
            ? "432 ms로는 부족합니다."
            : "빈 상태의 432 ms 기준 안에 있습니다."}{" "}
        위 결과는 중앙 12개 통기구의 단순화한 흐름을 사용합니다.
      </p>
    </div>
  );
}

export const powerName = (x: number) => (x === 0 ? "h" : x === 1 ? "1/h" : x < 0 ? "혼합 " + -x : "1/h^" + x);
export function Rank() {
  const [kind, switcher] = useState("1"),
    [err, set] = useState(0.03),
    [blank, pick] = useState("0.0001"),
    [pct, change] = useState(2),
    [offset, shift] = useState("50"),
    [extra, late] = useState(0);
  const group = grid[+kind];
  const rows = group.best
    .map((r) => {
      const ratio = geometry(r.near, r.far, +offset).ceiling;
      return { ...r, ratio, ...requirements(r.N, r.F, ratio, r.delay + extra / 1000, err, +blank, pct / 100) };
    })
    .sort((a, b) => (a.worst ?? Infinity) - (b.worst ?? Infinity) || a.delay - b.delay);
  const place = rows.findIndex((x) => x.near === 65 && x.far === 300),
    use = rows[place];
  const delay = use.delay + extra / 1000;
  const fmt = (a: number | null) => (a === null ? "불충분" : z(a, 4) + " s");
  const table = rows.slice(0, 5);
  if (!table.includes(use)) table.push(use);
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>전하가 얼마나 오래 남아야 할까</h3>
      <div className={c.controls}>
        <Choice
          name="검출기 뒷면"
          value={kind}
          onChange={switcher}
          options={{ 0: "70 µm · 통기구 없음", 1: "50 µm · 통기구 12개" }}
        />
        <Choice
          name="초기 전기력 상한 (mg 상당)"
          value={blank}
          onChange={pick}
          options={{ 0: "0", "0.0001": "0.0001", "0.001": "0.001", "0.01": "0.01" }}
        />
        <Range
          name="힘 차이의 오차 한계"
          min={0.005}
          step={0.005}
          max={0.1}
          unit="mg 상당"
          value={err}
          onChange={set}
        />
        <Range name="각 거리의 감도 오차" min={0} step={0.5} max={8} unit="%" value={pct} onChange={change} />
        <Choice
          name="반경 방향 오차 (µm)"
          value={offset}
          onChange={shift}
          options={{ 0: "0", 25: "25", 50: "50", 75: "75", 100: "100", 150: "150", 200: "200" }}
        />
        <Range name="추가 대기와 읽기" value={extra} min={0} max={1000} step={10} unit="ms" onChange={late} />
      </div>
      <p className={v.caption}>
        300 → 65 µm를 계속 표시합니다. 각 거리 쌍에서 기본 검사를 통과한 가장 빠른 경로를 택합니다. 표는 불리한
        오차에서도 필요한 전하 시정수가 짧은 순입니다.
      </p>
      <Metrics
        items={[
          ["처음부터 끝까지", z(delay * 1000, 0), "ms"],
          ["중심값으로 판정", fmt(use.center)],
          ["오차 양끝을 고려", fmt(use.worst)],
        ]}
      />
      <Grid
        heads={["먼 곳 → 가까운 곳 (µm)", "이동 규칙", "시작부터 끝 (ms)", "중심값", "불리한 오차"]}
        rows={table.map((x) => [
          x.far + " → " + x.near,
          powerName(x.power),
          z(x.delay * 1000 + extra, 0),
          fmt(x.center),
          fmt(x.worst),
        ])}
      />
      <p className={v.note} data-bad={use.worst === null}>
        300 → 65 µm에서 근거리 힘은 적어도 {z(use.adverse, 4)} mg 상당을 넘어야 합니다.{" "}
        {use.worst === null
          ? "띠가 전혀 약해지지 않아도 불리한 오차에서는 판정을 장담할 수 없습니다."
          : "전하가 줄기 전 계산값은 " + z(use.N, 4) + " mg 상당입니다."}{" "}
        이 순위는 동일한 오차를 가정합니다. 실제 기판 감도에 맞춰 오차를 바꾸세요.
      </p>
    </div>
  );
}
