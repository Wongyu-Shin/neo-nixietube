import { fmt } from "../model";
import s from "../../../study/study.module.css";
import b from "../comb.module.css";

type Line = { name: string; color: string; points: number[][] };
export const orange = "#ff995e",
  cyan = "#76d5ee",
  white = "#f4d69f",
  green = "#83e3b4";

export function sample(points: number[][], x: number) {
  if (!Number.isFinite(x) || !points.length) throw Error("Empty or invalid trace");
  const i = points.findIndex((v) => v[0] >= x);
  if (i < 0) return points[points.length - 1];
  if (i === 0) return points[0];
  const a = points[i - 1],
    c = points[i],
    r = (x - a[0]) / (c[0] - a[0]);
  return c.map((v, j) => a[j] + (v - a[j]) * r);
}

export function Scope({
  min = 0,
  max,
  low = 0,
  high,
  lines,
  cursor,
  band,
  unit,
  title,
  precision = 1,
  decimals = 1,
}: {
  min?: number;
  max: number;
  low?: number;
  high: number;
  lines: Line[];
  cursor?: number;
  band?: [number, number];
  unit: string;
  title: string;
  precision?: number;
  decimals?: number;
}) {
  const x = (v: number) => 70 + ((v - min) / (max - min)) * 448,
    y = (v: number) => 222 - ((v - low) / (high - low)) * 190;
  const ticks = [0, 1, 2, 3, 4];
  const xName =
    cursor === undefined ? title : title + " · " + fmt(cursor, unit === "µs" ? 3 : Math.max(precision, 2)) + " " + unit;
  return (
    <div className={s.plot}>
      <div className={b.mark}>{xName}</div>
      <svg role="img" aria-label={xName + " · " + lines.map((l) => l.name).join(" / ")} viewBox="0 0 560 267">
        {band && (
          <rect x="70" y={y(band[1])} width={448} height={y(band[0]) - y(band[1])} fill="#76e0c6" opacity=".14" />
        )}
        {ticks.map((i) => (
          <g key={i}>
            <path d={`M70 ${222 - i * 47.5}H518 M${70 + i * 112} 32V222`} stroke="#303d49" strokeWidth="1" />
            <text textAnchor="end" x="60" y={227 - i * 47.5} fontSize="17">
              {fmt(low + ((high - low) * i) / 4, decimals)}
            </text>
            <text textAnchor={i === 4 ? "end" : "middle"} x={i === 4 ? 546 : 70 + i * 112} y="249" fontSize="17">
              {fmt(min + ((max - min) * i) / 4, precision)}
              {i === 4 ? " " + unit : ""}
            </text>
          </g>
        ))}
        {lines.map((l, i) => {
          const dots = [sample(l.points, min), ...l.points.filter(([u]) => u > min && u < max), sample(l.points, max)];
          return (
            <polyline
              key={i}
              points={dots.map(([u, v]) => fmt(x(u)) + "," + fmt(y(v))).join(" ")}
              stroke={l.color}
              strokeWidth={i === 0 ? 2.6 : 2.3}
              strokeDasharray={i === 1 ? "8 3" : i === 2 ? "3 3" : ""}
              fill="none"
              strokeLinejoin="round"
            />
          );
        })}
        {cursor !== undefined && (
          <g>
            <path d={`M${x(cursor)} 27V226`} stroke="#eff2fa" opacity=".55" />
            {lines.map((l) => (
              <circle
                r="4.5"
                key={l.name}
                cx={x(cursor)}
                cy={y(sample(l.points, cursor)[1])}
                fill={l.color}
                stroke="#0c0f13"
                strokeWidth="1.5"
              />
            ))}
          </g>
        )}
      </svg>
      <div className={b.mute}>
        {lines.map((l, i) => (
          <span key={l.name} style={{ color: l.color, marginRight: 18 }}>
            {i === 0 ? "━ " : i === 1 ? "┅ " : "⋯ "}
            {l.name}
          </span>
        ))}
      </div>
    </div>
  );
}
