"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { f, Switch } from "../tilt/Chart";
import { sag, clamp } from "./budget";
import s from "../loupe/loupe.module.css";
import css from "./slate.module.css";
export function Wire() {
  const [t, force] = useState(0.3),
    [shift, set] = useState(20),
    [angle, turn] = useState(0.04);
  const [method, pick] = useState<"spring" | "fixed">("spring"),
    [temp, heat] = useState(0),
    [diff, setDiff] = useState(10);
  const v = clamp(t, temp, diff, method === "spring" ? 1 : null);
  const a = sag(v.force, shift / 1000, angle);
  const clip = Math.min(a.bore, a.inside) <= 0 || v.force === 0;
  const unit = (n: number) => f(n * 1e3, 1);
  const r = 230,
    base = 139,
    z = base - (a.misalignment + a.cantilever) * r;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>황동관 끝을 들여다보면</b>
        <span>한쪽으로 오차를 몰아 본 단면</span>
      </div>
      <svg role="img" aria-label="유리 구멍과 황동관과 가운데 선의 남은 간격" viewBox="0 0 520 282">
        <rect width="520" height="282" fill="#0a131d" />
        <circle cx={155} cy={base} r={0.5 * r + 7} stroke="#69869a" strokeWidth={13} fill="#152437" />
        <circle cx={155} cy={z} r={0.35 * r} stroke="#dfa565" strokeWidth={0.1 * r} fill="#0d1825" />
        <circle cx={155} cy={base + a.sag * r} r={0.15 * r} fill={clip ? "#fe7145" : "#ffe39c"} />
        <g fontSize={17} fill="#e1e7ee">
          <text x={302} y={75} fill="#96bbd7">
            유리 구멍 1.0 mm
          </text>
          <text x={302} y={112} fill="#dfa565">
            황동관 0.8 / 0.6
          </text>
          <text x={302} y={149} fill="#ffe39c">
            가운데 선 0.3
          </text>
          <text x={302} y={204}>
            아래로 ↓
          </text>
          <text x={302} y={232}>
            처짐 {unit(a.sag)} µm
          </text>
        </g>
      </svg>
      <p className={s.note}>
        각 위치에서 가장 나쁜 값을 한 단면에 겹쳤습니다. 그림은 황동관 오차와 처짐의 합을 위로, 선의 처짐을
        아래로 벌려 보인 보수적인 예시입니다.
      </p>
      <Range
        name="선 하나에 처음 거는 장력"
        min={0}
        max={0.6}
        step={0.01}
        unit="N"
        value={t}
        onChange={force}
      />
      <Range
        name="중심 차이와 초기 휨의 합"
        min={0}
        max={100}
        step={1}
        unit="µm"
        value={shift}
        onChange={set}
      />
      <Range
        name="황동관 고정 각도 오차"
        min={0}
        max={0.15}
        step={0.005}
        unit="°"
        value={angle}
        onChange={turn}
      />
      <Switch
        name="장력 유지 방식"
        value={method}
        options={{ spring: "1 N/mm 스프링", fixed: "양단 고정" }}
        change={pick}
      />
      <Range name="설치 뒤 온도 변화" min={-15} max={15} value={temp} onChange={heat} unit="°C" />
      <Range
        name="선과 받침의 열팽창계수 차이"
        min={-20}
        max={20}
        value={diff}
        onChange={setDiff}
        unit="ppm/K"
      />
      <p className={s.note}>
        선이 받침보다 {unit(v.move)} µm 더 늘어날 때입니다. 처음 당긴 총길이 {unit(v.travel)} µm 중 황동선이
        늘어난 길이는 {unit(v.extension)} µm입니다. 현재 장력은 {f(v.force, 3)} N입니다. 풀리는 경우에는 장력
        없이 곧았던 선의 처짐을 표시합니다. 느슨한 실물은 더 처질 수 있습니다.
      </p>
      <Metrics
        items={[
          ["유리와 황동관", unit(a.bore), "µm"],
          ["황동관과 가는 선", unit(a.inside), "µm"],
          ["선의 인장 응력", f(a.stress), "MPa"],
        ]}
      />
      <output className={css.result} data-alert={clip}>
        <strong>{clip ? "간격을 보장할 수 없습니다" : "가정한 오차 안에서 간격이 남습니다"}</strong>두
        지지점이 회전을 허용하고 선을 당기지 않으면 계산한 처짐은 {unit(a.untensioned)} µm입니다. 황동관의
        처짐은 {unit(a.cantilever)} µm입니다. 간격이 음수이면 실제 접촉 이후의 변형은 이 계산에서 알 수
        없습니다.
      </output>
    </div>
  );
}
