"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";

import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, short, f } from "../charts";
import { evaluate, steps, clock, gaps, signs, windows, stops, ion, exc } from "./model";

export function Window() {
  const [label, glass] = useState("thin"),
    [mode, which] = useState("opposite"),
    [back, change] = useState("outside");
  const [speed, rate] = useState(50),
    [size, density] = useState(6),
    [i, life] = useState(2),
    [j, pose] = useState(0);
  const rows = evaluate(label, mode, back, i, size),
    focus = rows[j];
  const best = rows.reduce((a, b) => (a.span >= b.span ? a : b));
  const t = clock(steps[i], speed);
  const near = Math.abs(best.span - ion) < 0.02 * ion || Math.abs(best.span - exc) < 0.02 * exc;
  const check = near
    ? "기준과 2% 이내입니다. 표면과 계산 조건에 따라 넘어갈 수 있습니다."
    : best.span < exc
      ? "정지 상태에서 출발한 전자가 한 번에 네온 바닥상태를 첫 들뜬 상태로 올릴 에너지도 부족합니다."
      : best.span < ion
        ? "첫 들뜸에 필요한 에너지는 넘지만, 바닥상태 네온의 한 번 충돌 이온화에는 모자랍니다."
        : "에너지 조건만으로 직접 이온화를 배제할 수 없습니다. 실제 충돌 전에는 그만큼 가속되지 못할 수 있습니다.";
  return (
    <div className={s.plot}>
      <h3>전하가 처음의 37%로 줄기까지 얼마나 벌어질까</h3>
      <div className={s.panes}>
        <Choice name="계산할 유리" options={windows} value={label} onChange={glass} />
        <Choice name="처음 생긴 부호" options={signs} value={mode} onChange={which} />
        <Choice name="유리 바깥 조건" options={stops} value={back} onChange={change} />
        <Range
          name="분리되는 면마다 처음 남긴 양"
          min={0}
          max={30}
          step={0.1}
          value={size}
          onChange={density}
          unit="µC/m²"
        />
        <Range
          name="간격을 늘리는 속도"
          min={5}
          max={50}
          step={5}
          value={speed}
          onChange={rate}
          unit="mm/s"
        />
        <Range
          name="37%가 남을 때까지의 시간"
          min={0}
          max={steps.length - 1}
          value={i}
          onChange={life}
          format={(k) => {
            const a = clock(steps[k], speed);
            return a === null ? "손실 없음" : short(a) + " ms";
          }}
        />
      </div>
      <p className={s.quiet}>
        {t === null
          ? "손실 없이 계속 남는 가정입니다."
          : "시간과 속도의 곱은 " +
            steps[i] +
            " µm입니다. 속도를 바꾸면 이 거리는 그대로 두고 그에 해당하는 시간을 환산합니다."}{" "}
        두 면을 고르면 각 면에 지정한 밀도가 생깁니다.
      </p>
      <div className={p.two}>
        <div className={p.result}>
          <strong>24곳의 최대</strong>
          <output>{f(best.span, 3)} V</output>
          <span>
            간격 {f(best.h)} mm · 장에 저장된 에너지 {short(best.energy)} pJ
          </span>
        </div>
        <div className={p.result} data-side="1">
          <strong>직접 이온화</strong>
          <output>{f(ion, 3)} eV</output>
          <span>네온의 첫 들뜸은 {f(exc, 3)} eV</span>
        </div>
      </div>
      <p className={s.warn}>{check} 여기서는 전하가 멈춘 한 순간에 가능한 최대 차이만 비교합니다.</p>
      <Trace
        x={gaps}
        marker={j}
        cursor={pose}
        series={[
          { name: "기체 전위차", values: rows.map((z) => z.span) },
          { name: "첫 들뜸에 해당하는 전압", values: gaps.map(() => exc) },
          { name: "직접 이온화에 해당하는 전압", values: gaps.map(() => ion) },
        ]}
        unit="V"
        dots
        label="판 간격에 따른 기체 전위차와 네온 원자의 에너지 기준"
      />
      <Range
        name="살펴볼 판 간격"
        min={0}
        max={gaps.length - 1}
        value={j}
        onChange={pose}
        format={(k) => f(gaps[k]) + " mm"}
      />
      <Metrics
        items={[
          ["이 위치의 전위차", short(focus.span), "V"],
          ["장에 저장된 에너지", short(focus.energy), "pJ"],
          ["두 면의 전하 합", short(focus.low + focus.upper), "pC"],
        ]}
      />
      <p className={s.quiet}>
        금속이 0 V일 때 기체의 최저 {short(focus.lo)} V, 최고 {short(focus.hi)} V입니다. 아래 유리에는{" "}
        {short(focus.low)} pC, 위에는 {short(focus.upper)} pC, 금속에는 {short(-focus.low - focus.upper)} pC가
        남습니다. 계산에 넣은 총전하는 0입니다. pJ는 1조 분의 1 줄, pC는 1조 분의 1 쿨롱입니다.
      </p>
    </div>
  );
}
