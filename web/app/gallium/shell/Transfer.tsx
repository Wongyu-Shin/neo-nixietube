"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Switch, Plot, f, cool, warm, purple } from "../tilt/Chart";
import sweep from "./sweep.json";
import s from "./shell.module.css";
const modes = {
  "0": "벽 전하 없음",
  "1": "가운데",
  "2": "왼쪽 10°",
  "3": "왼쪽 30°",
  "4": "넓게",
  "5": "같은 부호",
};
export function position(t: number, r: number) {
  const a = (t * Math.PI) / 180;
  return [+(320 + 62 * r * Math.sin(a)).toFixed(3), +(25 + 62 * r * Math.cos(a)).toFixed(3)] as const;
}
function circle(a: number, b: number, r: number) {
  const [x, y] = position(a, r),
    [z, w] = position(b, r);
  return "M" + x + " " + y + "A" + f(62 * r, 4) + " " + f(62 * r, 4) + " 0 0 0 " + z + " " + w;
}
const q0 = 0.1 * sweep.K;
export default function Transfer() {
  const [key, select] = useState<keyof typeof modes>("1"),
    [theta, angle] = useState(0),
    [q, charge] = useState(60),
    [ext, lead] = useState(0);
  const x = Number(key) * 111,
    rows = sweep.entries.slice(x, x + 111),
    i = theta + 55,
    r = rows[i];
  const [cx, cy] = position(theta, 2.362578732);
  const needed = Math.abs(r.g) > 1e-10 ? Math.sqrt(q0 * (r.c + ext / 1e3)) / Math.abs(r.g) : Infinity;
  const amp = (t: typeof r) => (100 * (q * t.g) ** 2) / ((t.c + ext / 1e3) * sweep.K);
  const [lo, hi] = [Math.min(0, ...rows.map((t) => q * t.pick)), Math.max(0, ...rows.map((t) => q * t.pick))];
  const z = q * q * r.reach;
  const breadth = ((180 / Math.PI) * r.sd) / 3.4885523;
  return (
    <div className={s.card} data-shell="transfer">
      <div className={s.top}>
        <span>고정한 자국과 움직이는 구</span>
        <span>
          {theta}° · {f(q * r.pick)} pC
        </span>
      </div>
      <div className={s.panel}>
        <Switch name="벽에 남긴 전하" options={modes} value={key} change={select} />
        <svg
          viewBox="0 0 640 321"
          role="img"
          aria-label={"방울 각도 " + theta + "도에서 오른쪽 전극 " + f(r.pick * q) + " 피코쿨롬"}
        >
          <defs>
            <radialGradient id="pearl">
              <stop offset="0%" stopColor="#2a4357" />
              <stop offset="67%" stopColor="#456681" />
              <stop offset="100%" stopColor="#141f28" />
            </radialGradient>
          </defs>
          <path d={circle(-76, 76, 3.63855)} stroke="#385564" strokeWidth={18.6} fill="none" />
          {[-1, 1].map((j) => (
            <path
              key={j}
              d={circle(j * 18.148 - 15.124, j * 18.148 + 15.124, 3.82)}
              stroke="#e0b264"
              strokeWidth="6"
              strokeLinecap="round"
              fill="none"
            />
          ))}
          <path d={circle(-55, 55, 2.36258)} stroke="#698590" strokeDasharray="6 4" fill="none" />
          <line x1="320" y1="25" x2={cx} y2={cy} stroke="#93b9cb" />
          <line x1={320} y1="25" x2={320} y2="219" strokeDasharray="4 6" stroke="#7892a5" />
          <circle cx={cx} cy={cy} r={66.71} stroke="#aabfce" strokeWidth="1.5" fill="url(#pearl)" />
          <text x={cx} y={cy + 6} fill="#fff" fontSize="19" textAnchor="middle">
            {q > 0 ? "+" : ""}
            {q} pC
          </text>
          {r.sign !== 0 && q !== 0 && (
            <path
              d={circle(r.mark - breadth, r.mark + breadth, 3.49)}
              stroke={r.sign > 0 ? warm : cool}
              strokeWidth="6"
              fill="none"
              strokeLinecap="round"
            />
          )}
          <text x={20} y={28} fill="#bed1d9" fontSize={18}>
            −55°
          </text>
          <text x={620} y={28} textAnchor="end" fontSize={18} fill="#bed1d9">
            +55°
          </text>
          {[-1, 1].map((j) => (
            <g key={j}>
              <text
                x={320 + j * 156}
                y={302}
                textAnchor="middle"
                fill={q * r.pick * j > 0 ? warm : cool}
                fontSize="20"
              >
                {j === 1 ? "오른쪽" : "왼쪽"} {f(j * q * r.pick)} pC
              </text>
            </g>
          ))}
        </svg>
        <div className={s.caption}>
          <span>
            벽　{f(q * r.sign, 0)} pC{r.sign === 0 ? "" : " · 폭 σ " + f(r.sd) + " mm"}
          </span>
          <span>금빛 원판을 서로 연결</span>
        </div>
        <Range name="방울 중심의 각도" unit="°" min={-55} max={55} value={theta} onChange={angle} />
        <div className={s.row}>
          {[-30, -10, 0, 10, 30].map((n) => (
            <button key={n} aria-pressed={theta === n} onClick={() => angle(n)}>
              {n}°
            </button>
          ))}
        </div>
        <div className={s.grid}>
          <Range name="방울 전하" unit="pC" min={0} max={200} value={q} onChange={charge} />
          <Range name="배선이 더하는 용량" unit="fF" min={0} max={600} value={ext} step={5} onChange={lead} />
        </div>
        <Metrics
          items={[
            ["1 mm당 변화 Γ", f(r.g * q), "pC/mm"],
            ["전극만의 용량", f(r.c * 1000, 1), "fF"],
            ["강성 비율", f(amp(r)), "%"],
            ["10%에 필요한 값", Number.isFinite(needed) ? f(needed, 1) : "도달 불가", "pC"],
          ]}
        />
        <p className={s.emph} data-issue={z >= 0.3 ? "yes" : "no"}>
          구 표면에 작용하는 힘으로 처음 추정한 최대 변형이 그 방향 여유의 {f(100 * z, 1)}%입니다.{" "}
          {z >= 1
            ? "계산상 유리를 뚫고 나갑니다. 이 강성 수치를 설계에 쓸 수 없습니다."
            : z >= 0.3
              ? "모양을 다시 풀어야 합니다."
              : "이 값만으로 안정 여부는 정할 수 없습니다."}
        </p>
        <Plot
          title="오른쪽에 모인 전하와 위치"
          x={rows.map((t) => t.t)}
          lines={[["오른쪽", cool, rows.map((t) => q * t.pick)]]}
          unit="pC"
          index={i}
          domain={["−55°", "55°"]}
          range={q ? [Math.min(lo, -1), Math.max(hi, 1)] : [-1, 1]}
        />
        <Plot
          title="옆으로 움직였을 때 힘이 달라지는 정도"
          x={rows.map((t) => t.t)}
          lines={[
            ["기준 강성과의 비", warm, rows.map(amp)],
            ["이번 비교 목표", purple, rows.map(() => 10)],
          ]}
          index={i}
          unit="%"
          domain={["−55°", "55°"]}
        />
        <p className={s.tip}>
          그 자리에서 전극을 분리한 뒤 아주 조금 더 움직인 경우를 서로 이은 경우와 비교합니다. 단면의 색 띠는
          자국 중심에서 양쪽 한 폭만 표시합니다. 양 끝은 흐려지며 전하는 그 너머에도 남습니다. 전극 두께와
          띠의 두께는 구분을 위해 키웠습니다.
        </p>
      </div>
    </div>
  );
}
