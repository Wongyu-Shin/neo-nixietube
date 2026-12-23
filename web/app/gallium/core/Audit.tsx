"use client";
import { useState } from "react";
import { Range, Metrics, Choice } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { Switch, f, warm, cool } from "../tilt/Chart";
import { surfaces, type Kind } from "./charge";
import audit from "./audit.json";
import s from "../loupe/loupe.module.css";
import css from "./slate.module.css";

export function Grids() {
  const [kind, pick] = useState<Kind>("soda"),
    [x, at] = useState(30);
  const a = audit[kind],
    rows = a.grid.filter((r) => r.x === x),
    diff = a.maxDifference;
  const range = (v: number[]) => f(Math.max(...v) - Math.min(...v), 5);
  return (
    <div className={s.lab}>
      <Switch name="격자에 올릴 표면" value={kind} options={surfaces} change={pick} />
      <div className="picks" aria-label="비교할 방울 위치" role="group">
        {[-10, 0, 10, 30].map((v) => (
          <button key={v} aria-pressed={v === x} onClick={() => at(v)}>
            {v} mm
          </button>
        ))}
      </div>
      <Grid
        heads={["격자 h · 비율", "안쪽 길이 (mm)", "사면체", "방울 (pF)", "전기장 (nJ)", "C (pC)"]}
        rows={rows.map((r) => [
          f(r.h, 3) + " · " + r.ratio,
          f(r.depth, 2),
          r.elements.toLocaleString("ko-KR"),
          f(r.cap, 5),
          f(r.energy / 1000, 4),
          f(r.y, 5),
        ])}
      />
      <Metrics
        items={[
          ["방울 용량 차", range(rows.map((r) => r.cap)), "pF"],
          ["에너지 차", range(rows.map((r) => r.energy / 1000)), "nJ"],
          ["C 판독 차", range(rows.map((r) => r.y)), "pC"],
        ]}
      />
      <p className={s.note}>
        위 차이는 현재 위치에서 일곱 값 중 최대에서 최소를 뺀 값입니다. 전체 61개 위치에서 h = 0.225와 h =
        0.170만 비교한 C 판독 차의 최댓값은 {f(diff.signal[0], 5)} pC, R은 {f(diff.signal[2], 5)} pC, 방울
        자체 전기용량은 {f(diff.cap, 5)} pF입니다. 밀도는 1 µC/m²입니다.
      </p>
    </div>
  );
}

const choice = Object.fromEntries(
  audit.soda.inverse.window.map((r, i) => [
    String(i),
    (i > 6 ? "가운데 중심" : "같은 폭") + " · " + (r.cuts.length - 1) + "구간",
  ]),
);
export function Inverse() {
  const [kind, pick] = useState<Kind>("soda"),
    [mode, method] = useState<"window" | "split">("window");
  const [index, set] = useState("4"),
    [noise, adjust] = useState(0.01);
  const data = audit[kind].inverse[mode][Number(index)];
  const errors = data.errorPerPC.map((g) => g * noise);
  const max = Math.max(...errors),
    x = (v: number) => 42 + (v + 30) * 9.2;
  const stats = audit[kind].inverse.window[Number(index)];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>자국을 몇 구간으로 나눌까</b>
        <span>한 번 통과 · 전하 소실 없음</span>
      </div>
      <Switch name="역산에 쓸 표면" value={kind} options={surfaces} change={pick} />
      <Switch
        name="역산할 전극"
        value={mode}
        options={{ window: "가운데 선과 양쪽 관", split: "나눈 봉 두 개" }}
        change={method}
      />
      <Choice name="전하를 추정할 구간" options={choice} value={index} onChange={set} />
      <div className="picks">
        <button onClick={() => set("4")}>같은 폭 6구간</button>
        <button onClick={() => set("9")}>가운데를 좁힌 6구간</button>
      </div>
      <svg role="img" aria-label="각 구간에서 잡음으로 생길 수 있는 전하 밀도 오차" viewBox="0 0 636 222">
        <rect width="636" height="222" rx="9" fill="#0b121a" />
        <rect x={x(-10)} width="184" y="12" height="172" fill="#204342" />
        <text x="316" y="35" textAnchor="middle" fill={cool} fontSize="16">
          {mode === "window" ? "가운데 선" : "비교용 20 mm"}
        </text>
        {errors.map((v, i) => (
          <rect
            key={i}
            x={x(data.cuts[i]) + 1}
            y={181 - (126 * v) / Math.max(1e-12, max)}
            width={x(data.cuts[i + 1]) - x(data.cuts[i]) - 2}
            height={(126 * v) / Math.max(1e-12, max)}
            fill={v > 0.1 ? warm : cool}
            opacity=".85"
          />
        ))}
        <path d="M42 183H594" stroke="#6d7b85" />
        {data.cuts.map((t) => (
          <text key={t} x={x(t)} y={207} fill="#dbe4ea" textAnchor="middle" fontSize={15}>
            {t}
          </text>
        ))}
      </svg>
      <p className={s.note}>
        가로축은 구간 경계(mm), 높이는 이번 설정의 가장 큰 판독 오차를 기준으로 정합니다. 0.10 µC/m²를 넘으면
        주황입니다. 절대 크기는 아래의 숫자로 비교하세요.
      </p>
      <Range
        name="위치마다 허용한 판독 오차"
        value={noise}
        onChange={adjust}
        min={0}
        max={0.1}
        step={0.001}
        unit="pC"
      />
      <Metrics
        items={[
          ["가장 큰 밀도 오차", f(max, 4), "µC/m²"],
          ["판독 오차 배율", f(Math.max(...data.errorPerPC), 2)],
          ["조건수", f(data.condition, 1)],
        ]}
      />
      <output className={css.result} data-alert={max > 0.1}>
        <strong>
          {max > 0.1 ? "가정한 판독 오차만으로도 목표를 넘습니다" : "판독 오차만 보면 목표 안에 듭니다"}
        </strong>
        가정한 오차를 각 위치에서 가장 불리하게 조합합니다. 모양이나 감도 자체가 틀렸을 때의 오차는 여기에
        들어 있지 않습니다.
      </output>
      <details>
        <summary>구간마다 잡음과 격자 차이가 미치는 영향</summary>
        <Grid
          heads={[
            "구간 (mm)",
            "판독",
            "모양 변동 계수",
            ...(mode === "window" ? ["격자 차 · 벽", "격자 차 · 방울"] : []),
          ]}
          rows={errors.map((v, i) => [
            data.cuts[i] + " ~ " + data.cuts[i + 1],
            f(v, 4),
            f(data.profile[i], 3),
            ...(mode === "window" ? [f(stats.stepMismatch[i], 4), f(stats.bodyMismatch[i], 4)] : []),
          ])}
        />
        <p className={s.note}>
          밀도 오차는 µC/m²입니다. 모양 변동 계수에 1 mm마다 허용한 추가 밀도 변동을 곱하면 복원값이 움직일 수
          있는 폭을 얻습니다. 격자 차는 아래의 특정 두 계산을 비교한 예입니다.
        </p>
      </details>
    </div>
  );
}
