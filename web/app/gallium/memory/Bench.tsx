"use client";
import { useState } from "react";
import { Grid } from "../../lab/ui";
import { Choice, Metrics, Range } from "../../study/Controls";
import {
  options,
  F,
  time,
  charts,
  electrodes,
  reading,
  memory,
  sample,
  names,
  stress,
  ringArea,
} from "./model";
import v from "../orbit/drum.module.css";

const colors = ["#ffc284", "#78e5de", "#baafff", "#8199b0"];
const channels = ["A", "B", "C", "G"];
const width = 446;
export function Curves({
  curves,
  labels,
  index,
  tags,
  unit,
}: {
  curves: number[][];
  labels: string[];
  index: number;
  tags: string[];
  unit: string;
}) {
  const all = curves.flat(),
    max = Math.max(1e-6, ...all, 0),
    min = Math.min(0, ...all);
  const w = all.length ? curves[0].length : 1;
  const X = (i: number) => 74 + ((width - 95) * i) / (w - 1),
    Y = (a: number) => 22 + (146 * (max - a)) / (max - min);
  const value = (v: number) => F(v, Math.max(max, -min) < 2 ? 3 : Math.max(max, -min) < 45 ? 2 : 0);
  return (
    <>
      <div className={v.legend}>
        {labels.map((x, i) => (
          <span key={x}>
            <i style={{ background: colors[i] }} />
            {x} ({unit})
          </span>
        ))}
      </div>
      <div className={v.chart}>
        <svg
          viewBox="0 0 446 219"
          className={v.diagram}
          role="img"
          aria-label={labels.join(", ") + " 그래프. 세로선이 선택한 위치"}
        >
          {[...new Set([max, 0, min])].map((n) => (
            <g key={n}>
              <path d={"M74 " + Y(n) + "H426"} stroke="#46535e" />
              <text x="67" y={Y(n) + 4} textAnchor="end">
                {value(n)}
              </text>
            </g>
          ))}
          <path d={"M" + X(index) + " 13V173"} stroke="#e0effe" strokeDasharray="2 4" />
          {curves.map((arr, i) => (
            <g key={i}>
              <polyline
                strokeWidth="2"
                fill="none"
                stroke={colors[i]}
                points={arr.map((a, k) => X(k) + "," + Y(a)).join(" ")}
              />
              {arr.map((a, k) => (
                <circle
                  key={k}
                  cx={X(k)}
                  cy={Y(a)}
                  r={k === index ? 5.4 : 2}
                  stroke={k === index ? "white" : colors[i]}
                  fill={colors[i]}
                />
              ))}
            </g>
          ))}
          {[0, Math.floor((w - 1) / 2), w - 1].map((i, k) => (
            <text textAnchor={k === 0 ? "start" : k === 1 ? "middle" : "end"} key={i} x={X(i)} y="198">
              {tags[i]}
            </text>
          ))}
        </svg>
      </div>
    </>
  );
}
const tag = (mode: number, x: number) => (mode === 0 ? time(x) : x + " mm");
const presets = [12, 9, 3];
export function Pair() {
  const [mode, set] = useState(0),
    [step, at] = useState(12),
    [amount, put] = useState(40),
    [metal, load] = useState(0),
    [patch, select] = useState(true);
  const { r, flat, diff, net } = reading(mode, step, metal, amount, patch);
  const line = charts[mode].map((_, i) => reading(mode, i, metal, amount, patch).diff);
  const peak = Math.max(...diff.map(Math.abs), 0.0001);
  return (
    <div className={v.lab}>
      <h3>전하 한 쌍이 어느 전극에 보일까</h3>
      <div className="picks">
        {["바닥에서 기다림", "구형 방울의 위치", "바닥 유리의 두께"].map((x, i) => (
          <button
            key={x}
            aria-pressed={mode === i}
            onClick={() => {
              set(i);
              at(presets[i]);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <div className={v.pair}>
        <Range
          min={0}
          max={charts[mode].length - 1}
          value={step}
          name={["기다린 시간", "방울 높이", "바닥 두께"][mode]}
          format={(x) => tag(mode, sample(mode, x).x)}
          onChange={at}
        />
        <Choice
          name="유리에 남긴 위치"
          options={{ ring: "폭 77 µm인 고리", disk: "반지름 1 mm 원" }}
          value={patch ? "ring" : "disk"}
          onChange={(x) => select(x === "ring")}
        />
        <Range
          min={-40}
          max={40}
          step={1}
          value={amount}
          name="방울로 옮겼다고 가정한 양"
          onChange={put}
          unit="pC"
        />
        <Range
          min={-2}
          max={2}
          step={0.05}
          value={metal}
          name="방울이 미리 가진 전하"
          onChange={load}
          unit="pC"
        />
      </div>
      <Metrics
        items={[
          ["방울", F(metal + amount), "pC"],
          ["아래 유리", F(-amount), "pC"],
          ["고리 B의 유도 전하", F(net[1], 3), "fC"],
        ]}
      />
      <svg
        className={v.diagram}
        viewBox="0 0 460 168"
        role="img"
        aria-label="왼쪽은 세 원형 전극을 아래에서 본 모습이고 오른쪽은 전하 한 쌍만으로 각 전극에 유도된 양"
      >
        <circle cx="87" cy="84" r="80" fill="#8294a9" />
        {[4.95, 2.85, 1.25].map((a, i) => (
          <g key={i}>
            <circle cx="87" cy="84" r={a * 14 + 1.4} fill="#10161b" />
            <circle cx="87" cy="84" r={a * 14} fill={colors[2 - i]} />
          </g>
        ))}
        {["A", "B", "C"].map((x, i) => (
          <text
            key={x}
            x={87 + [0, 29, 55][i]}
            y="89"
            textAnchor="middle"
            style={{ fill: "#181d23", fontWeight: 700 }}
          >
            {x}
          </text>
        ))}
        <path d="M295 10V162" stroke="#4f5e69" />
        {diff.map((a, k) => (
          <g key={k} transform={"translate(0 " + (23 + 40 * k) + ")"}>
            <text x="178" y="5">
              {channels[k]}
            </text>
            <rect
              x={295 + Math.min(0, (a / peak) * 97)}
              width={Math.abs((a / peak) * 97)}
              height="11"
              y="-5.5"
              rx="3"
              fill={colors[k]}
            />
            <text className={v.tiny} x="458" y="5" textAnchor="end">
              {F(a, Math.abs(a) >= 1000 ? 0 : 2)}
            </text>
          </g>
        ))}
      </svg>
      <p className={v.caption}>
        왼쪽은 중심부만 확대한 밑면입니다. G는 다른 전극을 둘러싼 도체 전체입니다. 오른쪽 막대는 반대 부호의
        한 쌍만 넣었을 때의 양(fC)입니다. 왼쪽이 음, 오른쪽이 양입니다.
      </p>
      <Curves
        curves={[0, 1, 2].map((i) => line.map((a) => a[i]))}
        labels={electrodes}
        unit="fC"
        index={step}
        tags={charts[mode].map((p) => tag(mode, p.x))}
      />
      <p className={v.caption}>
        {mode === 0
          ? "시간은 계산한 14개 시점을 등간격으로 놓았습니다. 같은 전하를 각 모양에 새로 대입합니다."
          : mode === 1
            ? "바닥의 전하 분포를 고정하고 매 위치에 반지름 2 mm인 구를 놓습니다. 실제로 바닥을 떠나는 운동은 별도로 확인해야 합니다."
            : "위판과 원통 벽의 두께는 2 mm로 고정합니다. 방울은 8시간 뒤의 모양입니다."}
      </p>
      <Grid
        heads={["전극", "기존 전하 (fC)", "가정한 쌍 (fC)", "합 (fC)"]}
        rows={channels.map((c, k) => [c, F(flat[k], 3), F(diff[k], 3), F(net[k], 3)])}
      />
      <p className={v.note}>
        전극 전체의 합은 {F(-1000 * metal, 1)} fC입니다. 전하를 한쪽에서 다른 쪽으로 옮기기만 하면 합은
        그대로입니다. 조건에 따라 A와 B에 나타나는 부호가 달라질 수 있습니다.
      </p>
      <p className={v.caption}>
        이 상태의 방울 전위는 {F(metal * r.potential[0] + amount * r.potential[patch ? 1 : 2], 4)} V입니다.
        유리 바로 앞 평행판으로 단순화한 전기 압력의 크기는 {F(stress(amount, patch ? ringArea : Math.PI), 2)}{" "}
        Pa입니다. 전하가 모양을 얼마나 바꿀지 확인하는 데 쓰는 크기 비교입니다.
      </p>
    </div>
  );
}

export function Decay() {
  const [fixed, freeze] = useState(true),
    [o, oil] = useState(0),
    [g, glass] = useState(0),
    [p, lead] = useState(1),
    [m, init] = useState(1),
    [i, choose] = useState(5);
  const series = memory(fixed, o, g, p, m);
  const x = series[i],
    rows = [
      ["전극 표면의 변화", x.charge],
      ["유리로 흐른 양", x.passed],
      ["계측기에서 온 합", x.net],
    ] as const;
  const S = Math.max(1e-8, Math.abs(x.charge), Math.abs(x.passed), Math.abs(x.net));
  return (
    <div className={v.lab}>
      <h3>전선에 남는 적분값</h3>
      <div className="picks">
        {["둘 다 빠름", "오일만 빠름", "유리만 빠름", "모양만 변화"].map((a, k) => (
          <button
            key={a}
            onClick={() => {
              oil([0, 0, 1, 3][k]);
              glass([0, 1, 0, 3][k]);
              freeze(k !== 3);
              choose(k === 3 ? 12 : 5);
              init(1);
              lead(1);
            }}
          >
            {a}
          </button>
        ))}
      </div>
      <div className={v.pair}>
        <Choice
          name="방울 모양"
          options={{ still: "8시간 모양에 고정", moving: "처음부터 가라앉음" }}
          value={fixed ? "still" : "moving"}
          onChange={(x) => freeze(x === "still")}
        />
        <Choice
          name="연결한 전극"
          options={options(electrodes)}
          value={String(p)}
          onChange={(x) => lead(+x)}
        />
        <Choice
          name="오일의 완화 시간"
          options={options(names)}
          value={String(o)}
          onChange={(x) => oil(+x)}
        />
        <Choice
          name="유리의 완화 시간"
          options={options(names)}
          value={String(g)}
          onChange={(x) => glass(+x)}
        />
        <Range name="시작할 때의 방울 전하" value={m} min={-3} max={3} step={0.1} unit="pC" onChange={init} />
        <Range
          name="전선 연결 뒤 시간"
          min={0}
          max={series.length - 1}
          value={i}
          format={(k) => time(series[k].t)}
          onChange={choose}
        />
      </div>
      <Metrics
        items={[
          ["방울 잔량", F(x.m, 4), "pC"],
          ["유리 안쪽 전하", F(x.wall, 4), "pC"],
          ["둘을 더한 값", F(x.total, 4), "pC"],
        ]}
      />
      <svg
        viewBox="0 0 444 161"
        role="img"
        className={v.diagram}
        aria-label="전극 위의 변화와 유리를 통과한 전하가 더해져 계측기의 값이 되는 과정"
      >
        <path d="M253 8V145 M8 98H438" stroke="#53636f" strokeDasharray="3 3" />
        {rows.map(([label, x], k) => (
          <g key={k} transform={"translate(0 " + (29 + 45 * k) + ")"}>
            <text className={v.name} x="9" y="3">
              {label}
            </text>
            <rect
              x={253 + Math.min(0, (103 * x) / S)}
              width={Math.abs((103 * x) / S)}
              y="-7"
              height="13"
              rx="3"
              fill={colors[k]}
            />
            <text textAnchor="end" x="439" y="3">
              {F(x, 2)}
            </text>
          </g>
        ))}
      </svg>
      <p className={v.note}>
        선택한 {channels[p]} 전선으로 {F(x.net, 4)} fC가 이동했습니다.{" "}
        {fixed && o === g
          ? "여기서는 두 항이 매 순간 서로 사라집니다."
          : !fixed && o === 3 && g === 3
            ? "어디로도 새지 않아도 금속의 형상이 변하면 값이 달라집니다."
            : "각 항은 부호까지 더합니다. 유리와 오일의 조건을 서로 바꾸면 어느 방향으로 달라지는지 비교해 보세요."}
      </p>
      <Curves
        curves={[series.map((a) => a.charge), series.map((a) => a.passed), series.map((a) => a.net)]}
        labels={rows.map(([s]) => s)}
        index={i}
        tags={series.map((a) => time(a.t))}
        unit="fC"
      />
      <p className={v.caption}>
        가로축은 선택 가능한 시점 14개를 순서대로 놓았습니다. 전극에 연결하기 전에 생긴 신호는 들어가지
        않습니다.{" "}
        {fixed
          ? "방울은 처음부터 8시간 모양에 고정한 가상 대조입니다."
          : "모양이 바뀌는 시각을 구간의 처음이나 끝으로 바꿨을 때, 세 가지 시작 분포와 네 전극을 통틀어 생긴 최대 차이는 " +
            F(x.sensitivity, 4) +
            " fC입니다."}
      </p>
      <details>
        <summary>전하 기록 모두 보기</summary>
        <Grid
          heads={["시간", "금속 (pC)", "경계 (pC)", "전선 (fC)"]}
          rows={series.map((q) => [time(q.t), F(q.m, 5), F(q.wall, 5), F(q.net, 4)])}
        />
      </details>
    </div>
  );
}
