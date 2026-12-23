"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, short, f, inks } from "../charts";
import { pct } from "../charts";
import u from "../bounce/bounce.module.css";
import {
  defaults,
  designs,
  estimate,
  layouts,
  paths,
  readers,
  sample,
  sensor,
  series,
  threshold,
  types,
  voltage,
  type Input,
} from "./model";
const view = ["all", "side", "pair", "back", "high", "remote"];
const shortNames: Record<string, string> = { all: "바닥 전극", pair: "옆 두 띠", back: "먼 기판" };
const choice = (vs: number[], unit = "") => Object.fromEntries(vs.map((q) => [String(q), q + " " + unit]));
export function Placement() {
  const [name, set] = useState("pair"),
    [q, charge] = useState(40);
  const base = designs.find((v) => v.name === "bare")!;
  const row = designs.find((v) => v.name === name)!,
    v = voltage(row, q);
  const bands =
    name === "bare" || name === "base" || name === "remote"
      ? []
      : name === "all" || name === "side"
        ? [
            [4, 7.7],
            [8, 13.7],
            [14, 23.7],
          ]
        : [
            [name === "low" ? 3.4 : name === "high" ? 7 : 4, 13.85],
            [14.15, 23.7],
          ];
  const disk = ["all", "base", "disk"].includes(name),
    ring = ["all", "base", "ring", "outer"].includes(name);
  const gap = name === "remote" ? 9 : 3,
    X = (r: number) => 158 + 11 * r,
    Y = (z: number) => 176 - 11 * z;
  const line = (a: number, b: number, z: number, c: string, w = 3) => (
    <path d={"M" + X(a) + " " + Y(z) + "H" + X(b)} strokeWidth={w} stroke={c} />
  );
  return (
    <div className={s.plot}>
      <div className="picks">
        {view.map((t) => (
          <button aria-pressed={name === t} key={t} onClick={() => set(t)}>
            {layouts[t]}
          </button>
        ))}
      </div>
      <div className={u.pair}>
        <svg
          role="img"
          viewBox="0 0 316 318"
          className={u.sketch}
          aria-label="바닥에서 2 mm에 멈춘 구형 방울 주변의 유리 단면과 선택한 외부 전극 위치"
        >
          <path
            d={"M" + X(-5 - gap) + " 20V" + Y(-1 - gap) + "H" + X(5 + gap) + "V20"}
            fill="#151e2a"
            stroke="#7d93aa"
            strokeWidth="1.6"
          />
          <rect x={X(-5)} y={Y(0)} width={110} height={11} fill="#82e0fb38" stroke="#94d7ed" />
          {[-1, 1].map((t) => (
            <g key={t}>
              <rect
                x={X(t < 0 ? -5 : 4)}
                y={Y(14.8)}
                width="11"
                height={11 * 14.8}
                fill="#82e0fb38"
                stroke="#94d7ed"
              />
              <rect
                x={X(t < 0 ? -4 : 2.5)}
                y={Y(-1)}
                width={16.5}
                height={11 * gap}
                stroke="#7296ad"
                fill="#80eaff20"
              />
              {bands.map(([a, b]) => (
                <path
                  key={a}
                  d={"M" + X(5 * t) + " " + Y(a) + "V" + Y(Math.min(b, 14.8))}
                  stroke={inks[0]}
                  strokeWidth={3.7}
                />
              ))}
              {ring && line(t * (name === "outer" ? 3.9 : 2.2), t * 4.85, -1, "#e0c6a3")}
              {name === "back" && line(t * 2.5, t * 4.65, -4, inks[1])}
            </g>
          ))}
          {disk && line(-1.9, 1.9, -1, "#e0c6a3")}
          {name === "back" && line(-2.3, 2.3, -4, inks[2])}
          {line(-1.56, 1.56, 0, inks[1], 2.6)}
          <circle cx="158" cy={Y(2)} r={0.98 * 11} fill="#c5d8e5" />
          <text x="158" y={Y(2) + 4} textAnchor="middle" style={{ fill: "#121721" }}>
            {q > 0 ? "+" : q < 0 ? "−" : "0"}
          </text>
          <text x="158" y={Y(10)} textAnchor="middle" className={u.body}>
            {bands.length ? bands.length + "개 띠" : "관"}{" "}
          </text>
          <text x="158" y={Y(7.5)} textAnchor="middle">
            {q} pC
          </text>
          <path
            d={"M" + X(1.25) + " 154H" + X(3.35) + "V176"}
            fill="none"
            stroke="#a4c1cc"
            strokeDasharray="2 3"
          />
          <text x="141" y="131">
            2 mm
          </text>
          <text x="158" y={Y(-1 - gap) + 21} textAnchor="middle" className={u.body}>
            {name === "back" ? "R  ·  Q  ·  G" : gap + " mm 뒤 차폐판"}
          </text>
        </svg>
        <div>
          <Choice name="전극 배치" value={name} options={layouts} onChange={set} />
          <Range
            name="분리 직후 방울 전하"
            value={q}
            min={-60}
            max={60}
            step={0.5}
            onChange={charge}
            unit="pC"
          />
          <Metrics
            items={[
              ["축 전위차", f(v.U, 1), "V"],
              ["옆면 신호", bands.length ? f(v.induced, 2) : "없음", bands.length ? "pC" : ""],
              ["저장 에너지", short(v.work), "nJ"],
            ]}
          />
        </div>
      </div>
      <div className={p.result} aria-live="polite">
        <strong>기준 대비 축 전위차 계수</strong>
        <output>{pct(row.axis / base.axis, 2)}</output>
        <span>
          {name === "back"
            ? "원판 R의 신호 " + f(v.center, 3) + " pC · 고리 Q의 신호 " + f(v.annulus, 3) + " pC"
            : name === "thin"
              ? "24 mm 위의 투명 차폐 띠를 뗐습니다."
              : gap === 9
                ? "차폐 전체를 멀리 옮기며 받침도 길어집니다."
                : "회색 바깥 선은 같은 전위에 묶은 차폐입니다."}
        </span>
      </div>
      <p className="hint">
        중심 단면의 아래쪽 14.8 mm입니다. 주황색은 옆면 센서, 연한 갈색은 가까운 기준 전극입니다. 가는 선의
        두께를 키웠습니다. 하늘색 자국은 방울과 크기가 같고 부호가 반대인 전하를 띱니다. 자국은 가득 찬 원으로
        가정합니다.
      </p>
    </div>
  );
}

export function Sweep() {
  const [i, pick] = useState(sample.indexOf(2)),
    [k, kind] = useState("axis"),
    [shorter, zoom] = useState(true);
  const fields: Record<string, string> = {
    axis: "축 전위차 · V/pC",
    gain: "옆면 전달 비율 · pC/pC",
    pre: "접촉 전 금속 감도 · pC/pC",
    energy: "저장 에너지 · 1 pC당 pJ",
  };
  const x = shorter ? sample.filter((d) => d <= 4) : sample;
  const at = Math.min(i, x.length - 1);
  const key = k as "gain" | "pre" | "axis" | "energy";
  const list = series.map((rows, n) => ({
    name: shortNames[paths[n]],
    values: rows.slice(0, x.length).map((v) => v[key]),
  }));
  return (
    <div className={s.plot}>
      <div className="picks">
        <button
          aria-pressed={shorter}
          onClick={() => {
            zoom(true);
            pick(sample.indexOf(2));
          }}
        >
          바닥 부근
        </button>
        <button aria-pressed={!shorter} onClick={() => zoom(false)}>
          낙하 전 구간
        </button>
      </div>
      <Choice name="높이에 따라 비교할 양" value={k} options={fields} onChange={kind} />
      <Trace
        x={x}
        series={list}
        marker={at}
        cursor={pick}
        label={fields[k] + "와 방울의 중심 높이"}
        unit="mm"
      />
      <Range
        name="방울 중심의 높이"
        value={at}
        min={0}
        max={x.length - 1}
        format={(n) => short(x[n])}
        onChange={pick}
        unit="mm"
      />
      <Metrics items={list.map((v) => [v.name, f(v.values[at], 5)])} />
      <p className="hint">
        높이 한 곳을 눌러 수치를 읽을 수 있습니다. 두 띠와 먼 기판은 곡선이 거의 겹칩니다. 저장 에너지는 전하
        크기의 제곱에 비례합니다. 접촉 전 금속 감도는 바닥에 반대 전하가 없을 때의 값입니다.
      </p>
    </div>
  );
}

export function Threshold() {
  const [v, set] = useState(defaults),
    [name, pick] = useState("pair");
  const adjust = (k: keyof Input) => (n: number) => set((w) => ({ ...w, [k]: n }));
  const all = [...new Set(readers.map((t) => t.name))];
  const m = threshold(name, v),
    r = m.answer,
    zero = r ? threshold(name, { ...v, signal: 0 }).answer!.nullBound : null;
  return (
    <div className={s.plot}>
      <div className="picks">
        <button
          onClick={() => {
            set(defaults);
            pick("pair");
          }}
        >
          기준 조건
        </button>
        <button onClick={() => set({ ...defaults, old: 0, pre: 0, x: 0 })}>이전 자국 없이 정렬</button>
        <button onClick={() => set({ ...defaults, old: 10, opposite: 0.5 })}>큰 자국과 반대 부호</button>
      </div>
      <div className={p.two}>
        <Choice
          name="전하를 읽을 전극 배치"
          options={Object.fromEntries(all.map((t) => [t, layouts[t]]))}
          value={name}
          onChange={pick}
        />
        <Choice
          name="비교할 중심 높이"
          options={choice([1.5, 2, 2.5], "mm")}
          value={String(v.d)}
          onChange={(a) => adjust("d")(+a)}
        />
        <Choice
          name="옆으로 벗어나는 거리 한도"
          value={String(v.x)}
          options={choice([0, 0.5, 1], "mm")}
          onChange={(a) => adjust("x")(+a)}
        />
        <Range
          name="접촉 전 이동 신호 크기"
          value={v.pre}
          unit="pC"
          min={0}
          max={1}
          step={0.01}
          onChange={adjust("pre")}
        />
        <Range
          name="이전 자국의 전하 절댓값 합"
          value={v.old}
          unit="pC"
          min={0}
          max={10}
          step={0.1}
          onChange={adjust("old")}
        />
        <Range
          name="구간당 총 판독 오차 한도"
          value={v.noise}
          unit="fC"
          min={0}
          max={120}
          onChange={adjust("noise")}
        />
        <Range
          name="기준 전위에서 벗어난 정도"
          value={v.bias}
          unit="mV"
          min={0}
          max={10}
          step={0.1}
          onChange={adjust("bias")}
        />
        <Range
          name="반대 부호 전하의 최대 비율"
          value={v.opposite}
          format={(a) => pct(a, 0)}
          min={0}
          max={1}
          step={0.01}
          onChange={adjust("opposite")}
        />
      </div>
      <h3>새 전하가 없어도 보이는 신호</h3>
      <div className={u.track}>
        {["초기 전하", "옛 자국", "기준 전위", "측정 오차"].map((a, i) => (
          <div key={a}>
            <label>{a}</label>
            <span>
              <i style={{ width: (m.E ? (100 * m.loss[i]) / m.E : 0) + "%", background: inks[i] }} />
            </span>
            <output>{short(1000 * m.loss[i])} fC</output>
          </div>
        ))}
      </div>
      <Range
        name="같은 높이 전후 신호 차"
        value={v.signal}
        min={-0.5}
        max={0.5}
        step={0.005}
        unit="pC"
        onChange={adjust("signal")}
      />
      <div className={p.result} aria-live="polite">
        <strong>주 방울로 넘어간 순전하</strong>
        <output>{r ? f(r.lo, 3) + " ~ " + f(r.hi, 3) + " pC" : "상한 없음"}</output>
        <span>
          {!r
            ? "반대 부호가 신호를 상쇄할 수 있습니다. 이 센서에서 작은 값이 나와도 생성량 상한을 줄 수 없습니다."
            : r.lo <= 0 && r.hi >= 0
              ? "0도 들어옵니다. 현재 신호만으로 새 전하가 생겼다고 판정하지 않습니다."
              : "계산한 오차 범위에서는 0을 제외합니다. 자국과 방울 외의 전하 이동 경로를 먼저 점검하세요."}
        </span>
      </div>
      <Metrics
        items={[
          ["오차 합계", short(1000 * m.E), "fC"],
          ["0을 읽었을 때 상한", zero === null ? "없음" : short(zero), "pC"],
          ["두 범위가 갈라질 경계", r ? short(r.step) : "없음", "pC"],
        ]}
      />
      <Grid
        heads={["같은 가정", "가장 작은 감도", "0과 구별할 경계"]}
        rows={all.map((t) => {
          const a = threshold(t, v).answer;
          return [layouts[t], a ? f(a.min, 4) : "감도 불명", a ? f(a.step, 4) + " pC" : "구별 불가"];
        })}
      />
      <p className="hint">
        계산한 자세 중 높이 허용폭은 비교점에서 ±0.05 mm, 낙하 중 두 지점에서는 ±0.50 mm입니다. 전하 자국에는
        중심에서 2 mm까지와 위의 옆 이동 한도를 더한 범위를 허용합니다. 반대 부호는 더 큰 부호의 총량에 대한
        비율입니다. 0이 포함되면 순전하가 없다고 단정할 수 없습니다.
      </p>
    </div>
  );
}

export function Scope() {
  const [name, n] = useState("pair"),
    [q, qty] = useState(40),
    [profile, kind] = useState("disk"),
    [rf, R] = useState(1),
    [cf, C] = useState(10);
  const rows = (name === "back" ? Object.keys(sensor) : ["sleeve"]).map((k) =>
    estimate(name, k, profile, q, rf, cf),
  );
  return (
    <div className={s.plot}>
      <div className={p.two}>
        <Choice name="회로에 연결할 센서" value={name} options={types} onChange={n} />
        <Choice
          name="바닥 전하 분포"
          value={profile}
          options={{ disk: "가득 찬 원", rim: "폭 0.16 mm 고리" }}
          onChange={kind}
        />
        <Choice
          name="가정한 충돌 전하"
          value={String(q)}
          options={choice([0.25, 1, 20, 40, 60, -40], "pC")}
          onChange={(v) => qty(+v)}
        />
        <Choice
          name="되먹임 저항"
          value={String(rf)}
          options={choice([0.1, 1], "GΩ")}
          onChange={(v) => R(+v)}
        />
        <Choice
          name="되먹임 정전용량"
          value={String(cf)}
          options={choice([10, 22, 47], "pF")}
          onChange={(v) => C(+v)}
        />
      </div>
      <div className={p.result}>
        <strong>옆면 채널 최대 전압 크기</strong>
        <output>{f(rows[0].peak_V, 3)} V</output>
        <span>
          시간 상수 {f(rf * cf, 1)} ms · 처음 100 ms 중 {rows[0].valid ? "±1.45 V 안" : "기준 전압 초과"} ·
          같은 높이를 다시 지날 때까지 {f(rows[0].arrival_ms, 2)} ms
        </span>
      </div>
      <Grid
        heads={["전극", "신호 절댓값", "오차 합계", "0.5%를 따로 뺀 나머지"]}
        rows={rows.map((u) => [
          sensor[u.channel],
          f(u.desired_pC, 4) + " pC",
          f(u.err_pC * 1e3, 2) + " fC",
          f(u.rest * 1e3, 2) + " fC",
        ])}
      />
      <p>
        옆면 판독 오차만으로 10 fC 예산을{" "}
        {rows[0].err_pC > 0.01
          ? "넘습니다. 위 도구의 구간당 총 오차를 올리거나 교정 오차를 줄여야 합니다."
          : "넘지 않습니다. 추가 잡음과 누설이 들어갈 여유는 " +
            f(10 - 1000 * rows[0].err_pC, 2) +
            " fC입니다."}
      </p>
      <p className="hint">
        이 표는 크기를 비교합니다. 마지막 열은 기판의 판별식에서 비례 오차를 이미 따로 적용할 때만 사용하세요.
        센서 입력 단자의 기준 전위 이탈 최댓값은 {short(1e6 * Math.max(...rows.map((t) => t.node_V)))}{" "}
        µV입니다.
      </p>
    </div>
  );
}
