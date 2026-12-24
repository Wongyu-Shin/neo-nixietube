"use client";
import { useState } from "react";
import { Metrics, Range } from "../../study/Controls";
import { Switch, f, cool, warm } from "../tilt/Chart";
import { Grid } from "../../lab/ui";
import { percent } from "./screen";
import layouts from "./layouts.json";
import one from "./one.json";
import s from "./shell.module.css";
const labels = {
  wide: "곡면 50",
  early: "평판 50",
  cover13: "평판 130",
  sheet: "평판 145",
  cover16: "평판 160",
  first: "첫 설계 #45",
};
const sweep = {
  gap: "처음 틈",
  wall: "유리 두께",
  glass: "유전율 비",
  charge: "방울 전하",
  sd: "벽 자국 폭",
};
type Shape = keyof typeof labels;
type Key = keyof typeof sweep;
const options = { gap: 0.042, wall: 0.145, glass: 4.6, charge: 100, sd: 1.25 };
function formatted(k: Key, v: number) {
  return k === "gap" || k === "wall"
    ? f(v * 1000, 0) + " µm"
    : k === "glass"
      ? f(v, 1)
      : k === "charge"
        ? f(v, 0) + " pC"
        : f(v) + " mm";
}
export function CompareWall() {
  const [state, pick] = useState<Shape>("sheet"),
    [fF, set] = useState(0);
  const view = layouts.rows.filter((t) => t.tag === state);
  const rows = layouts.rows.filter((t) => t.order === 60);
  const a = view.at(-1)!;
  return (
    <div className={s.card} data-shell="compare">
      <div className={s.top}>
        <span>온전한 방울일 때 틈 42 µm · #45는 40 µm</span>
        <span>100 pC</span>
      </div>
      <div className={s.panel}>
        <Switch name="전극과 유리" options={labels} value={state} change={pick} />
        <Range name="전극 밖의 용량" min={0} max={500} step={5} value={fF} onChange={set} unit="fF" />
        <svg viewBox="0 0 630 342" role="img" aria-label="강성 변화율과 방울이 늘어난 뒤의 틈 비교">
          <text x="160" y="21" fill={cool} fontSize="18">
            강성 변화 · %
          </text>
          <text x="410" y="21" fill={warm} fontSize="18">
            남은 틈 · µm
          </text>
          {rows.map((r, j) => {
            const ratio = percent(r.slow, r.relaxed, fF),
              w = ratio * 10,
              b = r.room * 4.8;
            return (
              <g key={r.tag} transform={"translate(0 " + (37 + 44 * j) + ")"}>
                {r.tag === state && <rect x="0" y="-2" width="630" height="39" rx="8" fill="#273845" />}
                <text x="14" y="23" fill="#e3ecf1" fontSize="18">
                  {labels[r.tag as Shape]}
                </text>
                <rect x={160} y="11" height={12} width={w} fill={cool} rx="4" />
                <text x={170 + w} y="23" fill={cool} fontSize="18">
                  {f(ratio)}
                </text>
                <rect x={410} y="11" height={12} width={b} fill={warm} rx="4" />
                <text x={420 + b} y="23" fill={warm} fontSize="18">
                  {f(r.room)}
                </text>
              </g>
            );
          })}
          <path d="M260 31v268M506 31v268" stroke="#f1f6ed" opacity=".63" strokeDasharray="3 6" />
          <text x="260" y="320" fill="#ccdedf" fontSize="17" textAnchor="middle">
            10%
          </text>
          <text x="506" y="320" fill="#ccdedf" fontSize="17" textAnchor="middle">
            20 µm
          </text>
        </svg>
        <p className={s.tip}>
          점선은 두 가지 설계 기준입니다. 전극을 이은 상태의 모양을 출발점으로 씁니다. 용량을 바꿀 때 기준
          위치의 모양은 같고, 옆으로 밀 때 필요한 힘이 달라집니다.
        </p>
        <Metrics
          items={[
            ["늘어난 길이", f(a.h, 3), "µm"],
            ["남은 틈", f(a.room, 3), "µm"],
            ["방울을 당기는 힘", f(a.traction), "µN"],
            ["표면 복원력 최솟값", f(Math.min(a.e, a.odd), 3)],
          ]}
        />
        <Grid
          heads={["표면 차수", "늘어난 길이", "복원력 비율", "변화율"]}
          rows={view.map((t) => [
            t.order,
            f(t.h, 3) + " µm",
            f(Math.min(t.e, t.odd), 3),
            f(percent(t.slow, t.relaxed, fF), 3) + "%",
          ])}
        />
        <p className={s.emph}>
          {state === "first" ? "첫 설계 #45" : labels[state] + " µm"}에서{" "}
          {a.h > 22 && a.room < 20
            ? "방울이 너무 길어져 여유가 사라집니다."
            : a.room < 20
              ? "남은 틈이 20 µm에 못 미칩니다."
              : a.added < 0
                ? "틈이 남지만 용량을 줄여도 기준 강성의 10%보다 작습니다."
                : "추가 용량이 " + f(a.added * 1000) + " fF까지면 두 조건을 지킬 수 있습니다."}
        </p>
      </div>
    </div>
  );
}
function samples(field: Key, shape: "sheet" | "wide") {
  return one.rows.filter((r) => r.tag === shape && r.parameter === field);
}
export function Change() {
  const [k, edit] = useState<Key>("charge"),
    [at, select] = useState(5);
  const flat = samples(k, "sheet"),
    wide = samples(k, "wide");
  const value = flat[at].value;
  function move(v: Key) {
    edit(v);
    select(flatIndex(v));
  }
  function flatIndex(v: Key) {
    return samples(v, "sheet").findIndex((x) => x.value === options[v]);
  }
  const rows = [wide[at], flat[at]];
  const max = Math.max(10, ...[...flat, ...wide].map((r) => 100 * (r.eta ?? 0)));
  const w = 526 / flat.length;
  const X = (i: number) => 80 + w * (i + 0.5);
  const Y = (v: number) => 220 - (v * 156) / max;
  return (
    <div className={s.card} data-shell="one">
      <div className={s.top}>
        <span>변수를 하나만 바꿀 때</span>
        <span>36차 · 추가 용량 0</span>
      </div>
      <div className={s.panel}>
        <Switch name="바꿀 조건" options={sweep} value={k} change={move} />
        <Range
          name={sweep[k]}
          min={0}
          max={flat.length - 1}
          value={at}
          onChange={select}
          format={(n) => formatted(k, flat[n].value)}
        />
        <svg
          viewBox="0 0 630 286"
          role="img"
          aria-label={"강성 변화율. 곡면은 청록, 평판은 주황. 현재 " + formatted(k, value)}
        >
          <rect x={X(at) - w / 2} y={34} width={w} height="193" fill="#2a3845" rx="5" />
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <path d={"M76 " + Y(max * t) + "H610"} stroke="#495561" />
              <text x="67" y={Y(max * t) + 6} textAnchor="end" fill="#e3e9ef" fontSize="16">
                {f(max * t, 1)}%
              </text>
            </g>
          ))}
          <text x="80" y={20} fill={cool} fontSize="18">
            ● 곡면
          </text>
          <text x="203" y="20" fill={warm} fontSize="18">
            ● 평판
          </text>
          {[wide, flat].map((list, j) =>
            list.map((r, i) => {
              const color = j === 0 ? cool : warm;
              const x = X(i) + (j - 0.5) * w * 0.35;
              if (!r.ok || r.room == null || r.eta == null || r.e == null || r.odd == null)
                return (
                  <text key={i} fontSize="20" fill={color} x={x} textAnchor="middle" y={216}>
                    ×
                  </text>
                );
              const y = Y(100 * r.eta);
              const ok = r.room >= 20 && Math.min(r.odd, r.e) >= 0.5;
              return (
                <rect
                  key={i}
                  x={x - w * 0.13}
                  width={w * 0.26}
                  y={y}
                  height={Math.max(0.5, 220 - y)}
                  stroke={color}
                  rx={2}
                  fill={ok ? color : "none"}
                />
              );
            }),
          )}
          <text x="77" y="253" fill="#bacbd7" fontSize="18">
            {formatted(k, flat[0].value)}
          </text>
          <text x="609" textAnchor="end" y="253" fill="#bacbd7" fontSize="18">
            {formatted(k, flat.at(-1)!.value)}
          </text>
        </svg>
        <p className={s.tip}>
          막대가 높을수록 강성 변화율이 큽니다. 속이 빈 막대는 틈 또는 표면 복원력이 기준에 못 미친
          경우입니다. ×는 계산이 수렴하지 않은 점입니다. 가로 위치는 표본 순서로, 간격이 일정한 척도가
          아닙니다.
        </p>
        <Grid
          heads={["현재 조건", "남은 틈", "표면 복원력", "변화율"]}
          rows={rows.map(({ flat, room, e, odd, eta }) => [
            flat ? "평판" : "곡면",
            room == null ? "미수렴" : f(room) + " µm",
            e == null || odd == null ? "—" : f(Math.min(e, odd), 3),
            eta == null ? "—" : f(100 * eta, 3) + "%",
          ])}
        />
        <p className={s.tip}>
          {k === "wall"
            ? "유리만 두 경우 모두 같은 두께로 바꿉니다."
            : "기본 두께는 곡면 50 µm, 평판 145 µm입니다."}{" "}
          다른 기본값은 처음 틈 42 µm, 전하 100 pC, 자국 폭 1.25 mm, 유리의 상대 유전율 4.6입니다. 두 전극의
          가장자리 간격은 0.23 mm입니다.
        </p>
      </div>
    </div>
  );
}
