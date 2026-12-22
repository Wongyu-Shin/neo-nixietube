"use client";

import { useState } from "react";
import { Grid } from "../../lab/ui";
import { Choice, Metrics, Range } from "../../study/Controls";
import s from "../../study/study.module.css";
import fields from "../patch-fields.json";
import gas from "../patch-gas.json";
import pace from "../patch-speed.json";
import { band, fractions, moving, ohms, positions, shape, times, track, work } from "./model";

const f = (n: number, d = 2) => n.toFixed(d);
const px = (x: number) => 301 + 32 * x;
const py = (z: number) => 276 - 32 * z;
const line = (a: number[][]) => "M" + a.map(([x, z]) => f(px(x), 2) + " " + f(py(z), 2)).join("L");
const outline =
  line([
    ...shape.points
      .slice()
      .reverse()
      .map(([r, z]) => [-r, z]),
    ...shape.points,
  ]) + "Z";
const color = ["#ff995e", "#96d4e6"];
type Sample = (typeof gas)[number];

function Field({ x }: { x: number }) {
  const cuts = fields.paths.find((p) => p.x === x)!;
  return (
    <div className={s.plate}>
      <svg
        role="img"
        viewBox="0 0 700 346"
        aria-label={"자국에서 " + x + " mm 벗어난 방울의 세로 단면. 등전위선 간격 50 V"}
      >
        <defs>
          <radialGradient id="moving-silver" cx=".64" cy=".16" r=".87">
            <stop stopColor="#eefaff" />
            <stop offset=".23" stopColor="#607483" />
            <stop offset=".61" stopColor="#1b222b" />
            <stop offset=".9" stopColor="#344855" />
            <stop offset="1" stopColor="#aabcc3" />
          </radialGradient>
        </defs>
        <rect x={0} y={py(0)} width={700} height={32} fill="#698599" opacity=".52" />
        {cuts.lines.map((path, j) => (
          <path
            key={j}
            d={line(path.points)}
            stroke={path.v % 100 ? "#976441" : "#f1ad70"}
            strokeWidth={path.v % 100 ? 1.25 : 2}
            fill="none"
          />
        ))}
        <path
          d={outline}
          transform={"translate(" + f(x * 32) + " 0)"}
          fill="url(#moving-silver)"
          stroke="#c1d5e0"
          strokeWidth={2}
        />
        <path d={"M" + px(-6.6) + " 276h128"} stroke="#ff9358" strokeWidth={6} />
        {[-6, -5, -4, -3].map((n) => (
          <text key={n} x={px(n - 0.1)} y={302} textAnchor="middle" fontSize="23" data-emphasis="">
            −
          </text>
        ))}
        <text x={px(x)} y={233} textAnchor="middle" style={{ fill: "white" }} fontSize={25}>
          ＋
        </text>
        <path d={"M" + px(0) + " 116v160 M" + px(x) + " 116v28"} stroke="#a5cad8" strokeDasharray="4 5" />
        <path d={"M" + px(0) + " 119H" + px(x)} stroke="#a5cad8" strokeWidth="2" />
        <text textAnchor="middle" x={px(x / 2)} y={107} fontSize="23">
          {x} mm
        </text>
        <text x={18} y={30} fontSize="21">
          등전위선 50 V 간격
        </text>
        {[-8, -4, 0, 4, 8, 12].map((n) => (
          <g key={n}>
            <path d={"M" + px(n) + " 308v7"} stroke="#a3b3b8" />
            <text x={px(n)} y="337" textAnchor="middle" fontSize="19">
              {n}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

function Plot({
  rows,
  choice,
  gamma,
  scale,
}: {
  rows: Sample[];
  choice: Sample;
  gamma: number;
  scale: "x" | "ratio";
}) {
  const xmax = scale === "x" ? 8 : 1;
  const X = (r: number) => 48 + (r / xmax) * 520;
  const ymax = Math.max(2.5, Math.ceil(Math.max(...rows.map((r) => r.high ?? r.rho)) * gamma * 2) / 2);
  const Y = (v: number) => 222 - (v / ymax) * 198;
  const ticks = scale === "ratio" ? [0, 0.1, 0.2, 0.3, 0.5, 1] : [0, 1, 2, 3, 4, 6, 8];
  const points = rows.map((r) => X(r[scale]) + "," + Y(r.rho * gamma)).join(" ");
  return (
    <svg
      viewBox="0 0 600 268"
      role="img"
      aria-label={
        scale === "x" ? "거리별 세대 배율과 표본 구간" : "이어진 구간에 새로 남는 밀도 비율과 세대 배율"
      }
    >
      {[0, 1, ymax].map((v) => (
        <g key={v}>
          <path
            d={"M48 " + Y(v) + "h520"}
            stroke={v === 1 ? color[0] : "#43505c"}
            strokeDasharray={v === 1 ? "6 5" : ""}
          />
          <text x={37} y={Y(v) + 6} textAnchor="end" fontSize={19}>
            {v}
          </text>
        </g>
      ))}
      {ticks.map((v) => (
        <g key={v}>
          <text x={X(v)} y={250} fontSize={18} textAnchor="middle">
            {scale === "x" ? v : v * 100 + "%"}
          </text>
        </g>
      ))}
      <polyline stroke={color[1]} strokeWidth={2.3} points={points} fill="none" />
      {rows.map((r) => (
        <g key={r.id} transform={"translate(" + X(r[scale]) + " 0)"}>
          {r.low !== null && r.high !== null && (
            <line y1={Y(r.low * gamma)} y2={Y(r.high * gamma)} stroke={color[1]} strokeWidth={4} />
          )}
          <circle cy={Y(gamma * r.rho)} r={4} fill={color[1]} />
        </g>
      ))}
      <circle
        cx={X(choice[scale])}
        cy={Y(choice.rho * gamma)}
        fill={color[0]}
        stroke="#ffcea4"
        strokeWidth={1.3}
        r={7}
      />
    </svg>
  );
}

function Point({ r, gamma }: { r: Sample; gamma: number }) {
  return (
    <>
      <Metrics
        items={[
          ["한 세대 배율", f(r.rho * gamma)],
          ["경계가 되는 γ", f(100 / r.rho), "%"],
          ["이온 귀환 ρ", f(r.rho)],
          ["3p 들뜸", f(r.events), "회/전자"],
        ]}
      />
      <p className={s.quiet} aria-live="polite">
        {band(r.low, r.high, gamma)}
        {r.low != null && r.high != null ? " · " + f(r.low * gamma, 3) + "~" + f(r.high * gamma, 3) : ""}.
        시작 전자 {r.n.toLocaleString("ko-KR")}개. 가는 세로선은 95% 재표집 구간입니다. 계산에 넣은 물성과
        전자 방출 확률의 불확실성은 별도로 남습니다.
      </p>
    </>
  );
}

export function Tour() {
  const [x, shift] = useState(2),
    [p, vary] = useState(20),
    [percent, set] = useState(3);
  const rows = gas.filter((r) => r.group === "screen" && r.p === p);
  const r = rows.find((r) => r.x === x)!;
  const here = track.find((v) => v.x === x)!;
  return (
    <div className={s.plot}>
      <h3>100 pC를 그대로 두고 한 걸음씩</h3>
      <div className={s.toolbar}>
        {positions.map((z) => (
          <button key={z} aria-pressed={x === z} onClick={() => shift(z)}>
            {z} mm
          </button>
        ))}
      </div>
      <Field x={x} />
      <p className={s.quiet}>
        가로축은 mm입니다. 고정된 −100 pC와 움직이는 +100 pC 사이의 최대 전위차는 <b>{f(here.volts, 1)} V</b>
        입니다. 전기장에 저장한 {f(here.nJ)} nJ 가운데 {f(100 * here.above!, 1)}%가 유리 위쪽 기체에 있습니다.
      </p>
      <div className={s.panes}>
        <Choice
          name="네온 압력"
          options={{ 20: "20 Torr", 40: "40 Torr" }}
          value={String(p)}
          onChange={(t) => vary(+t)}
        />
        <Range
          name="이온이 전자를 꺼내는 확률 γ"
          min={0.5}
          max={10}
          step={0.1}
          value={percent}
          onChange={set}
          format={(n) => f(n, 1)}
          unit="%"
        />
      </div>
      <Plot rows={rows} choice={r} gamma={percent / 100} scale="x" />
      <div className={s.legend}>
        <span>
          <i style={{ background: color[1] }} />
          가로 거리 mm · 세로 한 세대 배율
        </span>
        <span>
          <i style={{ background: color[0] }} />
          1의 경계와 선택 지점
        </span>
      </div>
      <Point r={r} gamma={percent / 100} />
      <p className={s.quiet}>
        압력을 바꾸면 전자가 이동 중 부딪히는 횟수가 달라집니다. 출발 직전 방울과 유리의 전하 배치는 같아서 위
        전위도는 유지됩니다. 선은 계산한 점을 잇습니다.
      </p>
    </div>
  );
}

export function Energy() {
  const [index, pick] = useState(10),
    [q, set] = useState(100),
    [tilt, slope] = useState(15);
  const u = work(index, q, tilt);
  return (
    <div className={s.plot}>
      <h3>움직임이 전기장에 보탠 일</h3>
      <div className={s.panes}>
        <Range
          name="추가 이동"
          min={0}
          max={track.length - 1}
          value={index}
          format={(i) => f(track[i].x, 1)}
          onChange={pick}
          unit="mm"
        />
        <Range name="자국의 전하 크기" min={0} max={150} step={5} value={q} onChange={set} unit="pC" />
        <Range name="경사" min={0} max={25} step={0.5} value={tilt} onChange={slope} unit="°" />
      </div>
      <Metrics
        items={[
          ["최대 전위차", f(u.volts, 1), "V"],
          ["장에 더한 일", f(u.delta), "nJ"],
          ["전기력 크기", f(u.drag), "µN"],
          ["아래쪽 중력", f(u.downhill, 1), "µN"],
        ]}
      />
      <p>
        기준점에서 총 {f(u.energy - u.delta)} nJ, 현재 {f(u.energy)} nJ입니다. 경사면을 따라 중력이 공급할 수
        있는 일은 {f(u.gravity)} nJ입니다. 전기력은 {u.interval.map((x) => f(x, 1)).join("~")} mm를 지나는
        동안 움직임에 저항하는 힘의 평균입니다.
      </p>
      <p className={s.quiet}>
        출발 때의 전압만 유지한다고 놓으면 지금은 {f(u.matchV)} pC, 에너지만 유지한다면 {f(u.matchEnergy)}{" "}
        pC가 필요합니다. 이 두 수는 전하가 보존된 경우와 비교하기 위한 가정입니다.
      </p>
      <p className={s.subtle}>
        기존 유리에서 접촉선이 버티는 힘의 추정치는 약 {f(shape.pin * 1000, 0)} µN입니다.{" "}
        {u.downhill > shape.pin * 1000
          ? "경사 방향 중력이 이 값보다 큽니다."
          : "경사 방향 중력으로는 이 값을 넘지 못합니다."}{" "}
        경사와 무관하게 같은 방울 모양을 썼습니다. 경계에서 재질이 달라지면 그 자리에서 멈출 수도 있습니다.
      </p>
    </div>
  );
}

function signals(r: Sample) {
  return (
    f(0.03 * r.rho) +
    (r.low != null && r.high != null ? " (" + f(0.03 * r.low) + "~" + f(0.03 * r.high) + ")" : "")
  );
}
const fmtT = (x: number) => (x === 0 ? "옆으로 흐르지 않음" : x + " ms/mm");
const frac = (x: number) => (x > 0 ? "＋" : "") + Math.round(x * 100) + "%";
export function Retention() {
  const [t, change] = useState(1),
    [speed, set] = useState(20),
    [edge, pick] = useState(1),
    [ratio, shift] = useState(0),
    [charge, reset] = useState(100);
  const sheet = ohms(t, speed);
  const rows = [0, 1, 2, 3, 4].map((x) => moving(x, t, edge, ratio, charge));
  const current = rows[2];
  const before = rows[0];
  const actual = (x: number) =>
    edge === 1 && ratio === 0
      ? gas.find((r) => r.group === "leak" && r.t === t && r.q === charge && r.x === x)
      : undefined;
  const ratioV = current.volts / before.volts;
  const start = actual(0),
    end = actual(2);
  const U = current.energy - before.energy;
  return (
    <div className={s.plot}>
      <h3>이동 중에 전하가 흩어지면</h3>
      <div className={s.panes}>
        <Choice
          name="정사각형에 처음 남길 양"
          value={String(charge)}
          options={{ 100: "100 pC", 95: "95 pC" }}
          onChange={(v) => reset(+v)}
        />
        <Choice
          name="방울 가장자리의 접촉 저항"
          value={String(edge)}
          options={{ 0: "추가 저항 없음", 1: "0.5 mm 상당", 2: "옆길 차단" }}
          onChange={(v) => pick(+v)}
        />
        <Choice
          name="1 mm당 환산 시간"
          value={"s" + t}
          options={Object.fromEntries(times.map((x) => ["s" + x, fmtT(x)]))}
          onChange={(v) => change(+v.slice(1))}
        />
        <Choice
          name="뒤 구간의 추가 대전 밀도"
          value={"r" + ratio}
          options={Object.fromEntries(fractions.map((x) => ["r" + x, frac(x)]))}
          onChange={(v) => shift(+v.slice(1))}
        />
        <Range name="이동 속도" min={5} max={100} step={5} value={speed} onChange={set} unit="mm/s" />
      </div>
      <p className={s.quiet}>
        이 속도에서 1 mm를 가는 실제 시간은 {f(1000 / speed, 1)} ms입니다. 고른 환산 시간은{" "}
        {Number.isFinite(sheet)
          ? "면저항 약 " + f(sheet / 1e12, 2) + " TΩ/□에 해당합니다."
          : "유리를 따라 전하가 흐르지 않는 극한입니다."}{" "}
        속도를 바꾸면 같은 계산 조건을 재현할 면저항을 다시 구합니다.
      </p>
      <Metrics
        items={[
          ["2 mm에서 전체", f(current.left), "pC"],
          ["자국 안", f(current.local), "pC"],
          ["최대 전위차 변화", f(100 * (ratioV - 1), 1), "%"],
          ["저장 에너지 변화", f(U), "nJ"],
        ]}
      />
      <Grid
        heads={["거리 mm", "생성 합계 pC", "전체 pC", "정사각형 pC", "전압 V", "에너지 nJ"]}
        rows={rows.map((r) => [
          r.x,
          f(r.generated, 1),
          f(r.left, 1),
          f(r.local, 1),
          f(r.volts, 1),
          f(r.energy),
        ])}
      />
      <p className={s.quiet}>
        표는 유리의 음전하를 양수로 셉니다. 뒤 구간에서 반대 부호가 생기면 생성 합계에서 뺍니다. 전체와
        정사각형의 차이에 그 영향을 포함합니다. 옆길을 막아도 방울이 다시 덮는 곳은 중화될 수 있습니다.
      </p>
      {start && end ? (
        <p aria-live="polite">
          이 전하 분포에서 네온 20 Torr, γ 3%의 한 세대 배율은{" "}
          <b>
            {signals(start)} → {signals(end)}
          </b>
          입니다. 괄호는 표본 구간입니다. 출발과 귀환은 정사각형 안에서만 허용합니다.
        </p>
      ) : (
        <p>
          이 조합은 전하와 전기장까지만 계산했습니다.{" "}
          {ratio === 0 && edge === 1 ? "" : "아래 버튼은 추가 대전이 없는 조건입니다."} 전자 수를 비교하려면
          다음 값으로 이동하세요.
        </p>
      )}
      <div className={s.toolbar}>
        {[0, 0.25, 0.5, 1, 2, 5].map((v) => (
          <button
            key={v}
            aria-pressed={edge === 1 && t === v && ratio === 0 && charge === 100}
            onClick={() => {
              shift(0);
              pick(1);
              change(v);
              reset(100);
            }}
          >
            100 pC · {fmtT(v)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Contrast() {
  const [time, vary] = useState(0),
    [ratio, pick] = useState(0.2),
    [percent, set] = useState(3);
  const rows = gas.filter((r) => r.group === "contrast" && r.t === time);
  const r = rows.find((a) => a.ratio === ratio)!;
  const label = band(r.low, r.high, percent / 100);
  const inside = fields.moving.find((t) => t.x === 2 && t.t === time && t.contact === 1)!;
  const remaining = (r.q / 100) * (inside.Q[0] + ratio * inside.Q[1]);
  const local = (r.q / 100) * (inside.local[0] + ratio * inside.local[1]);
  const density = r.q / 16;
  const cap = rows.filter((t) => t.low !== null && (t.low * percent) / 100 > 1);
  const fail = rows.filter((t) => t.high !== null && (t.high * percent) / 100 < 1);
  return (
    <div className={s.plot}>
      <h3>같은 95 pC를 두 구간에 나누기</h3>
      <div className={s.panes}>
        <Choice
          name="전하 이동"
          value={String(time)}
          options={{ 0: "누설 없음", 1: "환산 1 ms/mm" }}
          onChange={(v) => vary(+v)}
        />
        <Range
          name="전자 방출 확률 γ"
          value={percent}
          onChange={set}
          min={0.5}
          max={10}
          step={0.1}
          unit="%"
          format={(n) => f(n, 1)}
        />
      </div>
      <div className={s.toolbar}>
        {rows.map((v) => (
          <button key={v.id} onClick={() => pick(v.ratio)} aria-pressed={ratio === v.ratio}>
            {Math.round(v.ratio * 100)}%
          </button>
        ))}
      </div>
      <div className={s.plate}>
        <svg
          viewBox="0 0 590 265"
          role="img"
          aria-label={
            "위에서 본 두 구간의 초기 대전량. 첫 구간 " + f(r.q) + " pC, 다음 구간 " + f(95 - r.q) + " pC"
          }
        >
          <defs>
            <radialGradient id="trail-silver" cx=".68" cy=".28" r=".8">
              <stop stopColor="#f2fafc" />
              <stop offset=".33" stopColor="#668198" />
              <stop offset=".64" stopColor="#19212c" />
              <stop offset="1" stopColor="#7d99ab" />
            </radialGradient>
          </defs>
          <rect
            x={49}
            y={57}
            width={152}
            height={152}
            fill={color[0]}
            fillOpacity={0.08 + (0.77 * r.q) / 95}
            stroke={color[0]}
          />
          <path
            d="M201 57H323 A98.1 98.1 0 0 0 323 209H201Z"
            fill={color[0]}
            fillOpacity={0.04 + ((0.77 * r.q) / 95) * ratio}
            stroke={color[0]}
          />
          <circle cx="385" cy="133" r={shape.diameter * 19} fill="url(#trail-silver)" />
          <circle cx="385" cy="133" r={shape.width * 19} stroke="#d3e8f3" strokeDasharray="4 5" fill="none" />
          <g textAnchor="middle" fontSize={20}>
            <text x={125} y={37}>
              첫 16 mm²
            </text>
            <text x={125} y={138} style={{ fill: "white" }}>
              {f(r.q, 1)} pC
            </text>
            <text x={244} y={243}>
              {f(95 - r.q, 1)} pC
            </text>
            <path d="M244 162v58" stroke="white" />
            <text x={394} y={139} style={{ fill: "white" }}>
              방울
            </text>
          </g>
        </svg>
      </div>
      <p>
        처음에 첫 구역은 {f(density)} µC/m², 이어진 곳은 그 {Math.round(100 * ratio)}%인 {f(density * ratio)}{" "}
        µC/m²를 얻습니다. 둘을 합해 처음 95 pC입니다. 2 mm를 더 간 시각에 유리 전체에 {f(remaining)} pC,
        정사각형 안에 {f(local)} pC가 남았습니다.
      </p>
      <Plot rows={rows} choice={r} gamma={percent / 100} scale="ratio" />
      <div className={s.legend}>
        <span>
          <i style={{ background: color[1] }} />
          가로 두 구간의 밀도 비 · 세로 한 세대 배율
        </span>
        <span>
          <i style={{ background: color[0] }} />
          1의 경계와 선택 지점
        </span>
      </div>
      <Point r={r} gamma={percent / 100} />
      <p className={s.quiet}>
        20 Torr에서 계산한 9곳 중 {cap.length}곳은 표본 구간 전체가 1을 넘고, {fail.length}곳은 1에
        미달합니다. {rows.length - cap.length - fail.length}곳은 경계를 포함합니다.{" "}
        {label === "표본 구간에 1 포함"
          ? "현재 선택에서는 표본 오차를 고려하면 어느 쪽인지 정하기 어렵습니다."
          : ""}
      </p>
    </div>
  );
}

const names: Record<string, string> = {
  spec: "막 25 µm · 유전율 2.0",
  glass: "유리 · 10¹⁵",
  bare16: "유리 · 10¹⁶",
  fouled: "막 25 µm · 10¹⁵",
  film: "막 25 µm · 10¹⁶",
  thick: "막 100 µm · 10¹⁶",
  narrow: "다른 접촉각 · 막 25 µm",
  mesh: "세밀한 격자 · 막 25 µm",
};
const regimes = ["빠르게 계속", "천천히 계속", "천천히 → 빠르게", "빠르게 → 천천히", "아주 느리게 → 빠르게"];
const short = (v: number) => (v >= 1 ? f(v, 1) : String(v));
export function Rate() {
  const [board, pick] = useState("film"),
    [edge, set] = useState(1),
    [index, select] = useState(2);
  const result = (label: string, k: number, x = 2) =>
    pace.find((p) => p.label === label && p.k === k && p.x === x && p.edge === edge)!;
  const data = regimes.map((_, k) => result(board, k));
  const a = result(board, index, 0),
    b = data[index];
  const calc = (label: string, j: number, other = false) =>
    edge === 1
      ? gas.find((g) => g.group === "pace" && g.from_metal === other && g.stage === j && g.board === label)
      : undefined;
  const first = calc(board, index),
    other = calc(board, index, true);
  return (
    <div className={s.plot}>
      <h3>처음에 천천히, 떨어진 뒤 빠르게</h3>
      <div className={s.panes}>
        <Choice name="판과 면저항 Ω/□" value={board} onChange={pick} options={names} />
        <Choice
          name="가장자리의 접촉 저항"
          value={String(edge)}
          options={{ 0: "추가 저항 없음", 1: "0.5 mm 상당", 2: "옆길 차단" }}
          onChange={(n) => set(+n)}
        />
      </div>
      <div className={s.toolbar}>
        {regimes.map((v, i) => (
          <button key={v} aria-pressed={index === i} onClick={() => select(i)}>
            {v}
          </button>
        ))}
      </div>
      <div className={s.plate}>
        <svg
          viewBox="0 0 610 263"
          role="img"
          aria-label="전하가 남는 막대그래프. 세로축이 전하 크기인 pC이고, 가로로 속도 조건을 비교합니다."
        >
          {[0, 50, 95].map((n) => (
            <g key={n}>
              <text x="41" y={210 - 1.87 * n} fontSize="18" textAnchor="end">
                {n}
              </text>
              <path d={"M49 " + (204 - 1.87 * n) + "h541"} stroke="#3b4651" strokeDasharray="4 4" />
            </g>
          ))}
          {data.map((r, i) => (
            <g key={i} opacity={index === i ? 1 : 0.67} transform={"translate(" + (56 + 108 * i) + " 0)"}>
              {[result(board, i, 0).local, r.local].map((v, j) => (
                <rect
                  key={j}
                  fill={color[1 - j]}
                  x={17 + 33 * j}
                  width="25"
                  y={204 - v * 1.87}
                  height={v * 1.87}
                  rx="2"
                />
              ))}
              <text
                x="46"
                y={232}
                textAnchor="middle"
                style={{ fill: index === i ? "#ffb28c" : "#cbd2db" }}
                fontSize={18}
              >
                {["20→20", "0.08 유지", "0.08→20", "20→0.08", "0.003→20"][i]}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className={s.legend}>
        <span>
          <i style={{ background: color[1] }} />
          벗어날 때 자국 안 pC
        </span>
        <span>
          <i style={{ background: color[0] }} />2 mm 뒤 자국 안 pC
        </span>
      </div>
      <p aria-live="polite">
        중심 속도 {short(b.start)} → {short(b.stop)} mm/s. 2 mm를 더 가는 데 {f(b.ms / 1000, 3)}초 걸립니다.
        처음 95 pC를 남기도록 계산한 자국 안에 분리 시점에는 {f(a.local)} pC, 마지막에 {f(b.local)} pC가
        남습니다.
      </p>
      <Metrics
        items={[
          ["표면 합계", f(b.left), "pC"],
          ["최대 전위차", f(b.peak, 1), "V"],
          ["전기장에 저장", f(b.energy), "nJ"],
          ["이동 중 저항 손실", f(b.heat_after, 3), "nJ"],
        ]}
      />
      <Grid
        heads={["단계", "방울의 앞쪽 pC", "가장자리 pC", "표면 합계 pC"]}
        rows={[
          ["자국을 벗어날 때", f(a.to_front, 3), f(a.to_rim, 3), f(a.left, 3)],
          ["2 mm 더 간 뒤", f(b.to_front, 3), f(b.to_rim, 3), f(b.left, 3)],
        ]}
      />
      <p className={s.quiet}>
        처음 남긴 95 pC에서 앞쪽이 다시 덮은 양과 가장자리로 흐른 양을 빼면 표면 합계입니다. 두 값은
        누적값입니다. 앞쪽에 반대 부호가 모이면 음수가 될 수 있습니다. 저항 손실은 분리 뒤 2 mm 동안만
        더했습니다.
      </p>
      {first ? (
        <p>
          네온 20 Torr, γ 3%로 놓았을 때 유리가 음전하이면 한 세대 배율은 <b>{signals(first)}</b>입니다.{" "}
          {other
            ? "부호를 뒤집어 방울에서 출발시키면 " + signals(other) + "입니다."
            : "이 조합에서 반대 부호의 수송은 계산하지 않았습니다."}
        </p>
      ) : (
        <p className={s.quiet}>
          이 조합은 이동과 누설만 비교했습니다. 전자 추적은 0.5 mm 상당의 접촉 저항을 쓴 유리와 25 µm 막에서
          처음 네 속도 조건을 다룹니다.
        </p>
      )}
      <details>
        <summary>같은 속도에서 판만 바꾸기</summary>
        <Grid
          heads={["판 · Ω/□", "자국 pC", "표면 pC", "전압 V", "배율 γρ"]}
          rows={Object.entries(names).map(([label, title]) => {
            const r = result(label, index),
              g = calc(label, index);
            return [title, f(r.local), f(r.left), f(r.peak, 1), g ? f(g.rho * 0.03) : "미계산"];
          })}
        />
        <p>
          ‘다른 접촉각’은 물성 실측 전의 형상 민감도입니다. 25 µm 막에서 접촉각과 자국 끝 좌표를 함께
          바꿨습니다. ‘세밀한 격자’는 보통 격자 0.20 mm를 0.125 mm로 줄인 검산입니다. 두 경우와 유전율 2.0
          조건의 면저항은 10¹⁶ Ω/□입니다. 나머지 막의 상대유전율은 2.1입니다.
        </p>
      </details>
    </div>
  );
}
