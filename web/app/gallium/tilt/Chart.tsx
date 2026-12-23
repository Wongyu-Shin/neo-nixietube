import { Grid } from "../../lab/ui";
import type { ReactNode } from "react";
import s from "../loupe/loupe.module.css";
export const warm = "#ffac70",
  cool = "#77e7d4",
  purple = "#bfacff",
  pale = "#f4eddd";
export function Switch<T extends string>({
  name,
  value,
  change,
  options,
}: {
  name: string;
  value: T;
  change: (v: T) => void;
  options: Record<T, string>;
}) {
  return (
    <div role="group" className="picks" aria-label={name}>
      {(Object.entries(options) as [T, string][]).map(([id, title]) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => change(id)}>
          {title}
        </button>
      ))}
    </div>
  );
}
export const f = (n: number, d = 2) => (Math.abs(n) < 0.5 * 10 ** -d ? (0).toFixed(d) : n.toFixed(d));
export function Plot({
  lines,
  title,
  x,
  unit,
  digits = 1,
  index,
  domain,
  range,
  band,
  markers = false,
}: {
  lines: [string, string, number[]][];
  title: string;
  x?: number[];
  unit: string;
  digits?: number;
  index?: number;
  domain?: [string, string];
  range?: [number, number];
  band?: [number, number];
  markers?: boolean;
}) {
  const all = lines.flatMap((z) => z[2]),
    w = lines[0][2].length;
  const grid = x ?? Array.from({ length: w }, (_, i) => i);
  const [ll, rr] = [grid[0], grid[w - 1]];
  const [lo, hi] = range ?? [Math.min(0, ...all), Math.max(0, ...all, 1e-7)];
  const X = (i: number) => +(74 + (542 * (i - ll)) / (rr - ll)).toFixed(3),
    Y = (v: number) => +(206 - (161 * (v - lo)) / (hi - lo)).toFixed(3);
  return (
    <figure style={{ marginBlock: "14px" }}>
      <svg
        className={s.plot}
        viewBox="0 0 642 245"
        role="img"
        aria-label={title + " · " + unit + " · " + lines.map((y) => y[0]).join(", ")}
      >
        <text x={17} y={25}>
          {unit}
        </text>
        {band && <rect x={X(band[0])} width={X(band[1]) - X(band[0])} y={39} height={172} fill="#6dbca920" />}
        {[lo, (hi + lo) / 2, hi].map((v, i) => (
          <g key={i}>
            <line x1={74} y1={Y(v)} x2={618} y2={Y(v)} stroke="#303a42" />
            <text x={66} y={Y(v) + 5} textAnchor="end">
              {f(v, digits)}
            </text>
          </g>
        ))}
        {lo < 0 && hi > 0 && <path d={"M74 " + Y(0) + " h544"} stroke="#536677" strokeDasharray="4 3" />}
        <text x="74" y="233">
          {domain?.[0] ?? ll}
        </text>
        <text x="616" y="233" textAnchor="end">
          {domain?.[1] ?? rr}
        </text>
        {index !== undefined && (
          <line x1={X(grid[index])} x2={X(grid[index])} stroke="#d2d6d7" strokeDasharray="3 5" y1={31} y2={211} />
        )}
        {lines.map(([name, color, vs], j) => (
          <g key={name}>
            <polyline
              fill="none"
              stroke={color}
              strokeWidth={2.6}
              strokeLinejoin="round"
              points={vs.map((v, i) => X(grid[i]) + "," + Y(v)).join(" ")}
            />
            {vs.map((v, i) =>
              index === i || markers ? (
                <circle
                  key={i}
                  cx={X(grid[i])}
                  cy={Y(v)}
                  r={i === index ? 5 : 3.1}
                  fill={color}
                  stroke="#111c26"
                  strokeWidth="1"
                />
              ) : null,
            )}
          </g>
        ))}
      </svg>
      <figcaption className={s.note}>
        {title}{" "}
        {lines.map(([name, color, vs]) => (
          <span key={name} style={{ color, marginInlineStart: 10, whiteSpace: "nowrap" }}>
            ━ {name}
            {index !== undefined ? " " + f(vs[index], digits) : ""}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
export function Strip({ q, truth, note }: { q: number[]; truth?: number[]; note?: ReactNode }) {
  const size = Math.max(1, ...[...q, ...(truth ?? [])].map(Math.abs));
  return (
    <figure style={{ margin: "15px 0" }}>
      <svg
        className={s.plot}
        viewBox="0 0 630 264"
        aria-label={"위치별 전하량 추정값 µC/m² " + q.map((v) => f(v, 2)).join(", ")}
        role="img"
      >
        <text x={20} y={27}>
          µC/m²
        </text>
        <text x={610} y={27} textAnchor="end">
          간격 0.20 mm
        </text>
        <line x1={17} y1={131} x2={614} y2={131} stroke="#77818d" />
        {q.map((v, i) => {
          const x = 51 + i * 66,
            h = +((70 * v) / size).toFixed(3);
          return (
            <g key={i}>
              <rect
                x={x - 20}
                width={40}
                y={131 - Math.max(h, 0)}
                height={Math.abs(h)}
                rx={3}
                fill={v >= 0 ? warm : cool}
                fillOpacity=".82"
              />
              <text
                x={x}
                y={
                  v >= 0
                    ? 118 - Math.max(h, truth ? +((70 * truth[i]) / size).toFixed(3) : 0)
                    : 155 - Math.min(h, truth ? +((70 * truth[i]) / size).toFixed(3) : 0)
                }
                textAnchor="middle"
                data-color={v >= 0 ? "hot" : "cold"}
              >
                {f(v, Math.abs(v) >= 10 ? 1 : 2)}
              </text>
              {truth && (
                <path
                  d={"M" + (x - 25) + " " + (131 - (70 * truth[i]) / size).toFixed(3) + "h50"}
                  stroke="#fff"
                  strokeWidth={3}
                  strokeLinecap="round"
                />
              )}
              <text x={x} y={250} textAnchor="middle">
                {i}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className={s.note}>
        <span className={s.key}>■ 양전하</span>　<span className={s.good}>■ 음전하</span>
        {truth && "　━ 입력한 값"}　{note}
        <details>
          <summary>아홉 위치의 전하 밀도 수치</summary>
          <Grid
            heads={truth ? ["위치", "추정 (µC/m²)", "입력", "차이"] : ["위치", "추정 (µC/m²)"]}
            rows={q.map((v, i) => [i, f(v, 4), ...(truth ? [f(truth[i], 4), f(v - truth[i], 4)] : [])])}
          />
        </details>
      </figcaption>
    </figure>
  );
}
