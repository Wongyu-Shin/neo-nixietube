"use client";
import { useState } from "react";
import { F } from "../../memory/model";
import { Range, Metrics } from "../../../study/Controls";
import s from "../transit.module.css";
import { models, compare, storeTable, saveLocal, type Marks } from "./measure";
import type { Pose } from "./pixels";

const warm = "#f7aa7d",
  mint = "#75e0d0";
function Ruler({ g }: { g: Marks }) {
  const hi = Math.max(1.06, g.max * 1.05),
    lo = Math.min(0.52, g.min - 0.02);
  const x = (n: number) => 122 + ((n - lo) / (hi - lo)) * 482;
  const ys = [47, 104, 161];
  return (
    <svg
      className={s.plot}
      role="img"
      aria-label={
        "실측 또는 입력한 시간 비율이 " + F(g.min, 3) + "에서 " + F(g.max, 3) + " 사이일 때 각 계산 범위와 비교"
      }
      viewBox="0 0 640 224"
    >
      {Array.from({ length: 6 }, (_, i) => lo + (i * (hi - lo)) / 5).map((v) => (
        <g key={v}>
          <path d={"M" + x(v) + " 20V182"} stroke="#29333e" />
          <text fontSize={16} fill="#adbfce" x={x(v)} y={208} textAnchor="middle">
            {F(v)}
          </text>
        </g>
      ))}
      <path d={"M" + x(g.min) + " 21H" + x(g.max) + "V179H" + x(g.min) + "Z"} fill="#b7d4ff1c" />
      {[
        ...models.map((m) => ({ a: m.low, b: m.high, title: m.label, c: m.ref.ratio })),
        { a: g.min, b: g.max, title: "입력", c: g.ratio },
      ].map(({ a, b, title, c }, i) => (
        <g key={i}>
          <text x="18" y={ys[i] + 6} fill={i === 0 ? warm : i === 1 ? mint : "#fcfcff"} fontSize={17}>
            {title}
          </text>
          <path
            stroke={i === 0 ? warm : i === 1 ? mint : "#e2ecff"}
            strokeWidth={12}
            strokeLinecap="butt"
            d={"M" + x(a) + " " + ys[i] + "H" + x(b)}
          />
          <circle cx={x(c)} cy={ys[i]} r={6} fill="#0d141a" stroke="#fff" strokeWidth="2" />
        </g>
      ))}
    </svg>
  );
}
export function Estimate({
  rows,
  caption,
  name = "입력",
  exportable = false,
  fromVideo = false,
}: {
  rows: Pose[];
  caption: string;
  name?: string;
  exportable?: boolean;
  fromVideo?: boolean;
}) {
  const [um, set] = useState(fromVideo ? 50 : 30),
    [ms, time] = useState(20);
  const r = compare(rows, um, ms),
    g = r.g;
  const central = r.candidates;
  const times = g ? [g.first, g.second, g.third] : [];
  return (
    <>
      <h3>{caption}</h3>
      <div className={s.duo}>
        <Range
          name={name + " 위치 오차"}
          min={0}
          max={120}
          value={um}
          onChange={set}
          unit="µm"
          step={1}
          format={(n) => "±" + n}
        />
        <Range
          name={name + " 시각 오차"}
          min={0}
          max={80}
          value={ms}
          onChange={time}
          unit="ms"
          format={(n) => "±" + n}
        />
      </div>
      <div className="picks">
        <button
          onClick={() => {
            set(0);
            time(0);
          }}
        >
          중심값만
        </button>
        <button
          onClick={() => {
            set(30);
            time(20);
          }}
        >
          30 µm · 20 ms
        </button>
        <button
          onClick={() => {
            set(70);
            time(40);
          }}
        >
          70 µm · 40 ms
        </button>
        {exportable && (
          <button onClick={() => saveLocal("metal-transit-measured.csv", storeTable(rows))}>중간 높이 CSV 저장</button>
        )}
      </div>
      {g ? (
        <>
          <Metrics
            items={[
              ["비율 R", F(g.ratio, 4)],
              ["3 → 6 mm", F(g.sweep, 1), "ms"],
              ["6 → 7 mm", F(g.tail, 1), "ms"],
            ]}
          />
          <div className={s.caption}>
            통과 시각은 {times.map((p) => F(p.value / 1000, 3)).join(" → ")}초입니다. 각 시각을 따로 흔들었을 때의
            비율은 {F(g.min, 3)}~{F(g.max, 3)}입니다.
          </div>
          <Ruler g={g} />
          <div className={s.outcome}>
            {central.length === 2 ? (
              <>
                <b>두 조건이 모두 겹칩니다.</b> 먼저 카메라 눈금과 촬영 시각의 오차를 줄이세요.
              </>
            ) : central.length === 1 ? (
              <>
                <b>{central[0].label} 쪽의 계산 범위와만 겹칩니다.</b> 같은 운동을 만드는 다른 원인도 남습니다. 점도와
                옆벽 위치를 확인하세요.
              </>
            ) : (
              <>
                <b>두 범위 모두와 어긋납니다.</b> 용기 치수와 굴절 보정부터 확인하고, 멈춤·기포·옆벽 접촉을 다시
                살펴보세요.
              </>
            )}
          </div>
          <details>
            <summary>세 눈금에서 가장 이른 시각과 늦은 시각</summary>
            {times.map((t, i) => (
              <div key={i} className={s.eyeline}>
                <b>{[3, 6, 7][i]} mm</b>
                <span>
                  {F(t.low, 1)} ~ {F(t.high, 1)} ms
                </span>
              </div>
            ))}
            <p>
              구간 사이를 직선으로 연결합니다. 각 눈금을 입력한 위치 오차만큼 앞뒤로 이동하고, 각 통과 시각에 지정한
              시간 오차를 더하거나 뺍니다. 작은 비율은 (7의 최저 시각 − 6의 최고 시각) ÷ (6의 최고 시각 − 3의 최저
              시각)입니다. 큰 비율에는 반대쪽 끝을 씁니다.
            </p>
            <p>
              옅은 세로 띠가 이 입력 범위입니다. 색 막대는 두 표면에서 용기 반지름을 바꿔 본 계산값의 폭이고, 흰 원은
              기준값입니다. 오차가 어느 확률로 생기는지까지 가정한 신뢰구간은 아닙니다.
            </p>
          </details>
        </>
      ) : (
        <div role="alert" className={s.err}>
          {r.error}
        </div>
      )}
    </>
  );
}
