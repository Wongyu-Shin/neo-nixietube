"use client";
import { useState, type PointerEvent } from "react";
import s from "../study/study.module.css";
import css from "./charts.module.css";

export const inks = ["#ff9256", "#81deed", "#d3b1ff", "#9be1ac", "#f8ce74"];
export const f = (v: number, n = 2) => v.toFixed(n).replace("-", "−");
export const num = (v: number) => Math.round(v).toLocaleString("ko-KR");
export const pct = (v: number, n = 1) => f(v * 100, n) + "%";
export const short = (v: number) => {
  const a = Math.abs(v);
  if (a === 0) return "0";
  if (a >= 1e6) return f(v / 1e6, 1) + "M";
  if (a >= 1e4) return f(v / 1000, 1) + "k";
  if (a < 0.001) return v.toExponential(1);
  return f(v, a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : a >= 0.1 ? 3 : 4);
};
export function Legend({ labels }: { labels: string[] }) {
  return (
    <div className={s.legend}>
      {labels.map((a, i) => (
        <span key={a}>
          <i style={{ background: inks[i] }} />
          {a}
        </span>
      ))}
    </div>
  );
}
type Data = { name: string; values: number[] };
type TraceProps = {
  x: number[];
  series: Data[];
  label: string;
  marker?: number;
  cursor?: (v: number) => void;
  baseline?: number;
  logarithm?: boolean;
  floor?: number;
  unit?: string;
  ticks?: number[];
  dots?: boolean;
};
export function Trace({
  x,
  series,
  label,
  marker,
  cursor,
  baseline,
  logarithm = false,
  floor,
  unit = "",
  ticks,
  dots,
}: TraceProps) {
  const [pointer, set] = useState<number | null>(null);
  const labels = series.map((d) => d.name);
  const vals = series.flatMap((z) => z.values);
  const minx = Math.min(...x),
    maxx = Math.max(...x);
  const miny = Math.min(...vals, baseline ?? Infinity),
    maxy = Math.max(...vals, baseline ?? -Infinity);
  const transform = (a: number) => (logarithm ? Math.log10(Math.max(floor ?? 1e-4, a)) : a);
  const lo = transform(floor ?? Math.min(0, miny)),
    hi = Math.max(lo + 1e-8, transform(maxy));
  const W = 740,
    H = 250;
  const X = (v: number) => +(78 + ((W - 121) * (v - minx)) / (maxx - minx || 1)).toFixed(3);
  const Y = (v: number) => +(204 - (175 * (transform(v) - lo)) / (hi - lo)).toFixed(3);
  const line = (z: Data) => z.values.map((v, i) => X(x[i]) + "," + Y(v)).join(" ");
  const height = Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4).map((v) =>
    logarithm ? 10 ** v : v,
  );
  const nodes =
    ticks ?? (x.length <= 7 ? x : Array.from({ length: 5 }, (_, i) => minx + ((maxx - minx) * i) / 4));
  const active = pointer !== null && pointer < x.length ? pointer : marker;
  function point(e: PointerEvent<SVGSVGElement>) {
    const box = e.currentTarget.getBoundingClientRect(),
      v = ((e.clientX - box.left) / box.width) * W;
    return x.reduce((best, a, i) => (Math.abs(v - X(a)) < Math.abs(v - X(x[best])) ? i : best), 0);
  }
  return (
    <>
      <Legend labels={labels} />
      <div className={css.graph}>
        <svg
          role="img"
          aria-label={label}
          viewBox={`0 0 ${W} ${H}`}
          onPointerLeave={() => set(null)}
          onPointerMove={(e) => set(point(e))}
          onPointerDown={(e) => {
            const i = point(e);
            set(i);
            cursor?.(i);
          }}
          onPointerUp={(e) => {
            if (e.pointerType !== "mouse") set(null);
          }}
        >
          {height.map((y, i) => (
            <g key={i}>
              <path d={`M78 ${Y(y)}H${W - 43}`} stroke="#29313b" />
              <text x={69} y={Y(y) + 5} textAnchor="end">
                {short(y)}
              </text>
            </g>
          ))}
          {nodes.map((v, i) => (
            <text key={i} x={X(v)} y="231" textAnchor="middle">
              {+v.toFixed(2)}
            </text>
          ))}
          {baseline !== undefined && (
            <line
              x1={78}
              x2={W - 43}
              y1={Y(baseline)}
              y2={Y(baseline)}
              stroke="#c7d2d6"
              strokeDasharray="5 5"
            />
          )}
          {series.map((z, j) => (
            <g key={z.name}>
              <polyline
                stroke={inks[j]}
                strokeWidth={2.8}
                points={line(z)}
                strokeLinejoin="round"
                fill="none"
              />
              {(dots ?? x.length <= 15) &&
                z.values.map((y, i) => <circle key={i} cx={X(x[i])} cy={Y(y)} r={4} fill={inks[j]} />)}
            </g>
          ))}
          {active !== undefined && x[active] !== undefined && (
            <g>
              <line x1={X(x[active])} x2={X(x[active])} y1="16" y2="207" stroke="#fafafaaa" />
              {series.map((z, j) => (
                <circle
                  key={z.name}
                  cx={X(x[active])}
                  cy={Y(z.values[active])}
                  fill={inks[j]}
                  r="5"
                  stroke="#171a1d"
                  strokeWidth={2}
                />
              ))}
            </g>
          )}
        </svg>
      </div>
      <div className={css.readout}>
        {label}
        {active !== undefined && x[active] !== undefined && (
          <>
            <b>
              {+x[active].toFixed(4)} {unit}
            </b>
            {series.map((z, i) => (
              <span key={z.name} style={{ color: inks[i] }}>
                {short(z.values[active])}
              </span>
            ))}
          </>
        )}
      </div>
    </>
  );
}
export function Bars({
  rows,
  limit,
  unit = "",
  format = short,
  compare,
}: {
  rows: { name: string; v: number; color?: string }[];
  limit?: number;
  unit?: string;
  format?: (v: number) => string;
  compare?: number;
}) {
  const max = limit ?? Math.max(compare ?? 0, 1e-12, ...rows.map((d) => d.v));
  return (
    <div className={css.bars}>
      {rows.map(({ name, v, color }) => (
        <div key={name}>
          <span>{name}</span>
          <div>
            <i
              style={{ width: (100 * Math.min(1, v / max)).toFixed(4) + "%", background: color ?? inks[0] }}
            />
            {compare !== undefined && <b style={{ left: ((100 * compare) / max).toFixed(3) + "%" }} />}
          </div>
          <output>
            {format(v)}
            {unit}
          </output>
        </div>
      ))}
    </div>
  );
}
