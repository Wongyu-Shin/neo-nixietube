"use client";
import { useState, useMemo, useRef, useEffect } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import css from "../charts.module.css";
import { Trace, Bars, f, num, pct, inks } from "../charts";
import {
  labels,
  limits,
  stats,
  paths,
  hist,
  steps,
  mark,
  places,
  factor,
  efficiency,
  selectMap,
} from "./model";
export function Flight() {
  const [name, caseId] = useState("one0"),
    [model, choose] = useState("coolen"),
    [k, point] = useState(6);
  const z = stats.find((r) => r.name === name && r.model === model)!;
  const rows = hist.filter((r) => r.name === name);
  return (
    <div className={s.plot}>
      <h3>자외선이 멈춘 장소</h3>
      <Choice name="방전과 전파 조건" options={labels} value={name} onChange={caseId} />
      <Choice name="들뜬 상태의 소실" options={limits} value={model} onChange={choose} />
      <Bars
        rows={(
          [
            ["바닥", z.floor],
            ["윗창", z.lid],
            ["양옆", z.sides],
            ["양 끝", z.ends],
            ["금속", z.liquid],
            ["충돌로 소실", z.loss],
            ["원자 상태로 벽에 도달", z.atoms],
            ["윤곽 안에서 출발", z.inside],
            ["미결", z.unresolved],
          ] as const
        ).map(([s, x], i) => ({ name: s, v: x / z.total, color: inks[i < 4 ? 0 : i < 7 ? 1 : 2] }))}
        limit={1}
        format={(x) => pct(x, 2)}
      />
      <Metrics
        items={[
          ["출발 수", num(z.total), "개"],
          ["외벽 도달", num(z.exterior), "개"],
          ["전체 에너지", f(z.uv_pJ), "pJ"],
          ["외벽에 도착", f(z.exterior_pJ), "pJ"],
        ]}
      />
      <p className={s.quiet}>
        정수로 반올림한 기댓값을 표시합니다. 위의 소실 계수 단위는 10⁻²⁰ m³/s입니다. 입자 계산에 쓰인 계단
        모양의 경계와 광학 계산의 매끈한 방울 사이에 낀 출발점은 따로 셌습니다.
      </p>
      <h3>흡수와 재방출로 지연된 시간</h3>
      <p>
        이 그래프에는 위의 소실 가중치를 적용하지 않습니다. 방울 안에서 시작한 지점은 빼고, 처음 들뜬 상태에서
        벽 또는 금속에 닿기까지 각 경로에 걸린 시간만 나타냅니다.
      </p>
      <Trace
        x={steps.map((x) => Math.log10(x))}
        ticks={[-1, 0, 1, 2]}
        marker={k}
        cursor={point}
        label="가로축은 µs로 표시한 시간의 상용로그 · 세로축은 누적 비율 %"
        series={rows.map((r) => ({ name: paths[r.origin], values: r.cdf.map((v) => 100 * v) }))}
        baseline={100}
      />
      <Range
        name="자외선 지연 시간"
        value={k}
        min={0}
        max={steps.length - 1}
        format={(i) => String(steps[i])}
        unit="µs"
        onChange={point}
      />
      <Metrics
        items={rows.map((r) => [paths[r.origin], f(100 * r.cdf[k], 2), "%"] as [string, string, string])}
      />
      <details>
        <summary>네 경로의 평균 시간과 표본 수</summary>
        {rows.map((r) => (
          <p key={r.origin}>
            {paths[r.origin]} · {num(r.n)}개 중 {num(r.rejected)}개 제외 · 평균 {f(r.mean_us)} µs · 중앙값{" "}
            {f(r.median_us)} µs · 90% 도달 {f(r.late_us)} µs · 평균 {num(r.draws)}회 방출
          </p>
        ))}
      </details>
    </div>
  );
}
export function Collector() {
  const [kind, set] = useState("top"),
    [gain, couple] = useState(100),
    [p, pupil] = useState(7),
    [target, threshold] = useState(54),
    [life, decay] = useState(12.5),
    [duration, expose] = useState(1);
  const ref = useRef<HTMLCanvasElement>(null);
  const m = useMemo(() => selectMap(kind), [kind]),
    z = mark(kind),
    max = Math.max(...m.a);
  const k = (p / 7) ** 2,
    full = (z.rod * k * gain) / 100,
    need = efficiency(k * z.rod, target);
  const part = -Math.expm1(-duration / life);
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const im = ctx.createImageData(m.w, m.h);
    for (let j = 0; j < m.h; j++)
      for (let i = 0; i < m.w; i++) {
        const value = Math.pow(m.a[j * m.w + i] / Math.max(1, max), 0.32);
        im.data.set(
          [10 + 240 * value, 16 + 130 * value, 25 + 38 * value, 255],
          4 * ((m.h - 1 - j) * m.w + i),
        );
      }
    ctx.putImageData(im, 0, 0);
  }, [m, max]);
  return (
    <div className={s.plot}>
      <h3>벽에 붙일 수 있는 지름 0.87 mm짜리 원 하나</h3>
      <Choice name="받는 표면" options={places} value={kind} onChange={set} />
      <div className={css.graph}>
        <canvas
          role="img"
          aria-label="표면의 자외선 도착 분포"
          style={{ width: "100%", display: "block" }}
          ref={ref}
          width={m.w}
          height={m.h}
        />
        <svg
          viewBox={"0 0 " + m.w + " " + m.h}
          style={{ position: "absolute", inset: 0, width: "100%", height: "100%", cursor: "default" }}
          aria-hidden="true"
        >
          <circle
            cx={(z.x - m.x0) / m.dx}
            cy={(m.y1 - z.y) / m.dy}
            r={0.43633 / m.dx}
            fill="none"
            stroke={inks[1]}
            strokeWidth=".9"
          />
          <path d={"M8 " + (m.h - 9) + "h" + 5 / m.dx} stroke="#fff" strokeWidth=".58" />
          <text x={8} y={m.h - 12} style={{ fontSize: 4.8 }}>
            5 mm
          </text>
        </svg>
      </div>
      <p className={s.quiet}>
        첫 경로, 1s₄ 소실 계수 1.8을 썼습니다. 각 면마다 밝기 범위를 따로 잡았습니다. 하늘색 원의 중심은 x ={" "}
        {f(z.x, 3)}, {kind === "side" ? "z" : "y"} = {f(z.y, 3)} mm입니다. 가장자리 지도에서는 가운데 7.2 mm를
        가렸습니다.
      </p>
      <Metrics
        items={[
          ["면 전체 도착", num(z.total), "개"],
          ["위치 선정 표본", num(z.training), "개 환산"],
          ["독립 검산", num(z.checked), "개 환산"],
          ["검산 표준 오차", num(z.se), "개"],
        ]}
      />
      <p>
        위치 선정에는 표본의 절반만 썼습니다. 나머지 절반 중 원에 닿은 경로는 {num(z.hits)}개입니다. 발생
        빈도와 소실률을 반영해 전체 섬광에 대한 기댓값으로 환산했습니다.
      </p>
      <Range
        name="입사 100개당 밖으로 나온 녹색 광자"
        min={0}
        max={150}
        value={gain}
        onChange={couple}
        unit="개"
      />
      <Range name="수광 지름" value={p} min={2} max={8} step={0.5} unit="mm" onChange={pupil} />
      <Range name="비교할 510 nm 환산 수" value={target} min={54} max={148} onChange={threshold} unit="개" />
      <Metrics
        items={[
          ["전체 시간 합", f(full), "개 상당"],
          ["표본 표준 오차", f((k * z.se * factor * gain) / 100), "개 상당"],
          ["선택값에 필요한 방출", f(100 * need, 1), "개 / 100개"],
          ["선택값 대비", pct(full / target), ""],
        ]}
      />
      <p className={s.status}>
        경로별 편차를 보수적으로 반영하면 전체 시간 합의 범위는{" "}
        {f(Math.max(0, full - (k * z.span * factor * gain) / 100))}~
        {f(full + (k * z.span * factor * gain) / 100)}개 상당입니다. 재료나 방전 모형의 오차는 이 범위에서
        빠집니다.
      </p>
      <details>
        <summary>형광이 천천히 사라지면 짧은 시간에 받을 몫은</summary>
        <p>
          도착이 한순간에 끝나고 이후 한 가지 시정수로 빛이 줄어든다고 둡니다. 실제 도착 시각이 퍼지거나 서로
          다른 수명이 섞이면 달라집니다.
        </p>
        <Range
          name="녹색 잔광의 시정수"
          min={0.1}
          max={30}
          step={0.1}
          value={life}
          onChange={decay}
          unit="ms"
        />
        <Range
          name="빛을 모으는 시간"
          min={0.1}
          max={100}
          step={0.1}
          value={duration}
          onChange={expose}
          unit="ms"
        />
        <p className={s.status}>
          전체의 {pct(part)}인 {f(full * part)}개 상당이 들어옵니다. 기준 실험의 노출 시간이 지나도 사람 눈이
          나머지를 전부 버린다고 볼 수는 없습니다.
        </p>
      </details>
    </div>
  );
}
