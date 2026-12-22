"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";

import { Trace, Bars, f, pct, inks } from "../charts";
import Stack from "./Stack";
import { bracket, faces, gaps, interval, materials, paths, row, scan } from "./model";

const bias = { "0": "한 면에 음전하", "1": "반대편에 같은 양의 양전하" };
function Efficiency({ g, on }: { g: number; on: (a: number) => void }) {
  return (
    <Range
      name="이온 한 개당 전자 방출 확률 γ"
      unit="%"
      min={5}
      max={80}
      step={1}
      value={g}
      onChange={on}
      format={(a) => f(a / 10, 1)}
    />
  );
}
export function Gap() {
  const [t, set] = useState("film"),
    [v, change] = useState(5),
    [r, turn] = useState("0"),
    [g, gamma] = useState(30),
    [mode, choose] = useState("linersameQ");
  const data = gaps.map((x) => row(t + "-s" + Math.round(x * 100), +r, mode)),
    z = data[v],
    factor = g / 1000;
  return (
    <div className={s.plot}>
      <h3>접촉판을 외장에서 떼어 놓으면</h3>
      <Stack t={z.face_mm} gap={gaps[v]} q={-z.lower} r={+r} />
      <p className={s.quiet}>
        밝은 청록색이 접촉판입니다. 위아래의 어두운 파란 층은 판 뒤쪽의 빈틈입니다. 외장 바깥쪽의 기준 전위는
        가려져 있습니다.
      </p>
      <div className={s.panes}>
        <Choice name="안쪽 접촉판" options={materials} value={t} onChange={set} />
        <Choice name="두 면의 부호" options={bias} value={r} onChange={turn} />
        <Range
          name="접촉판 뒤 간격"
          value={v}
          min={0}
          max={gaps.length - 1}
          unit="mm"
          format={(a) => String(gaps[a])}
          onChange={change}
        />
        <Choice
          name="고정할 물리량"
          options={{ linersameQ: +r ? "각 면 45 pC" : "아래 −55 pC", linersameU: "전기 에너지 9 nJ" }}
          value={mode}
          onChange={choose}
        />
      </div>
      <Efficiency g={g} on={gamma} />
      <Trace
        series={Object.entries(materials).map(([k, name]) => ({
          name,
          values: gaps.map((v) => row(k + "-s" + Math.round(v * 100), +r, mode).rho * factor),
        }))}
        x={gaps}
        label="뒤 간격에 따른 전자 배율"
        ticks={[0, 0.5, 1, 1.5, 2, 3]}
        baseline={1}
        marker={v}
        cursor={change}
        unit="mm"
      />
      <Metrics
        items={[
          [materials[t as keyof typeof materials], f(factor * z.rho, 3), "배"],
          ["앞 공간 전위 폭", f(z.peak, 1), "V"],
          ["전기 에너지", f(z.energy / 1000), "nJ"],
          ["앞 기체에 저장", pct(z.frac)],
        ]}
      />
      <p className={s.status} aria-live="polite">
        아랫면 {f(z.lower, 1)} pC, 윗면 {f(z.upper, 1)} pC, 방울 {f(z.droplet, 1)} pC입니다. 20 Torr에서
        선택한 조건의 배율 표본 구간은 {interval(z, factor)}입니다.
      </p>
    </div>
  );
}
export function Meter() {
  const [key, set] = useState("film-s200"),
    [r, change] = useState("0"),
    [g, gamma] = useState(30),
    [ix, select] = useState(2),
    [p, sel] = useState(2);
  const a = scan(key, +r),
    pressure = scan(key, +r, "pressure"),
    factor = g / 1000;
  const { low, high } = bracket(a, factor);
  const i = Math.min(ix, a.length - 1),
    z = a[i],
    pp = pressure[p];
  return (
    <div className={s.plot}>
      <h3>측정하면 얼마가 나와야 하나</h3>
      <div className={s.panes}>
        <Choice name="단면" options={paths} value={key} onChange={set} />
        <Choice name="대전 가정" options={bias} value={r} onChange={change} />
      </div>
      <Efficiency g={g} on={gamma} />
      <Trace
        x={a.map((z) => -z.lower)}
        label="한 면에 남은 전하량과 배율 · 20 Torr"
        marker={i}
        cursor={select}
        baseline={1}
        unit="pC"
        series={[{ name: "γ × 귀환 행렬의 최대 고윳값", values: a.map((t) => t.rho * factor) }]}
      />
      <Range
        name="한 면 전하량"
        min={0}
        max={a.length - 1}
        value={i}
        onChange={select}
        format={(v) => String(-a[v].lower)}
        unit="pC"
      />
      <Metrics
        items={[
          ["선택한 배율", f(z.rho * factor, 3), "배"],
          ["면적당 전하량", f(-z.lower / z.area), "µC/m²"],
          ["배율 1이 될 γ", f(100 / z.rho), "%"],
          ["저장 에너지", f(z.energy / 1000), "nJ"],
        ]}
      />
      <p className={s.status} aria-live="polite">
        {high === null
          ? `계산한 최대 ${low} pC까지 모두 1 미만입니다.`
          : low === null
            ? `가장 작은 ${high} pC에서도 1 이상입니다.`
            : `배율이 1을 지나는 구간은 ${low}~${high} pC입니다. 이 중 처음 1 이상인 계산점은 ${high} pC, 즉 ${f(high / 16, 3)} µC/m²입니다.`}{" "}
        선택점의 95% 재표집 구간은 {interval(z, factor)}입니다. 선은 계산점을 잇습니다.
      </p>
      <h3>기체 압력만 바꾸는 별도 실험</h3>
      <p>
        이 아래에서는 아랫면을 {pp.lower} pC, 윗면을 {pp.upper} pC로 고정합니다. 위 전하량을 바꿔도 이
        비교에는 영향을 주지 않습니다.
      </p>
      <Trace
        x={pressure.map((z) => z.pressure)}
        label="네온 압력과 배율"
        marker={p}
        cursor={sel}
        baseline={1}
        unit="Torr"
        series={[{ name: "같은 표면 전하에서 압력 변화", values: pressure.map((t) => t.rho * factor) }]}
      />
      <Range
        name="네온 압력"
        min={0}
        max={pressure.length - 1}
        value={p}
        onChange={sel}
        format={(v) => String(pressure[v].pressure)}
        unit="Torr"
      />
      <Metrics
        items={[
          [`${pp.pressure} Torr`, f(factor * pp.rho, 3), "배"],
          ["아래에서 시작한 전자당 이온", f(pp.ions_low, 1), "개"],
          ["배율 1이 될 γ", f(100 / pp.rho), "%"],
        ]}
      />
    </div>
  );
}
export function Rear() {
  const [mode, change] = useState("70"),
    [g, gamma] = useState(30),
    [t, set] = useState("base");
  const r = mode === "45" ? 1 : 0,
    q = +mode;
  const a = faces("film-s200", r, q, t),
    z = scan("film-s200", r).find((v) => -v.lower === q)!;
  const gain = g / 1000;
  return (
    <div className={s.plot}>
      <h3>세 공간의 전자 증식을 따로 계산하기</h3>
      <div className={s.panes}>
        <Choice
          name="앞면 전하"
          value={mode}
          options={{ 55: "아래만 −55 pC", 70: "아래만 −70 pC", 45: "아래 −45, 위 +45 pC" }}
          onChange={change}
        />
        <Choice
          name="뒤쪽 계산 검산"
          value={t}
          options={{
            base: "42구역 · 14 × 8 mm",
            refine: "168구역 · 14 × 8 mm",
            wider: "100구역 · 20 × 12 mm",
            long: "비행 시간과 이온 경로 세분화",
          }}
          onChange={set}
        />
      </div>
      <Efficiency g={g} on={gamma} />
      <Bars
        rows={[
          { name: "위쪽 뒤", v: a[1].rho * gain, color: inks[1] },
          { name: "방울이 있는 곳", v: z.rho * gain },
          { name: "아래쪽 뒤", v: a[0].rho * gain, color: inks[1] },
        ]}
        compare={1}
        format={(v) => f(v, 3)}
        unit="×"
      />
      <p className={s.quiet}>
        세로선은 배율 1입니다. 뒤쪽 두 공간은 같은 전위 해를 받아 기체 안의 전자 궤적을 독립적으로 계산합니다.
        앞 공간의 구역은 30개로 고정했습니다.
      </p>
      <Metrics
        items={[
          ["아래쪽 뒤 배율", f(a[0].rho * gain, 3), "배"],
          ["이 공간 전위 폭", f(a[0].peak, 1), "V"],
          ["판에 수직인 최대 차이", f(a[0].normal, 1), "V"],
          ["에너지 비율", pct(a[0].share)],
        ]}
      />
      <p className={s.status}>
        뒤쪽 공간에서 가장 큰 전위차는 판을 가로질러 비스듬히 움직여야 만날 수도 있습니다. 판에 수직인
        전압만으로 먼저 탈락시키기 어렵습니다.
      </p>
    </div>
  );
}
