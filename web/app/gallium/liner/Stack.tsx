"use client";
import { inks } from "../charts";
import css from "../charts.module.css";
import profiles from "../bridge.json";
type Props = { t: number; gap: number; r: number; cuts?: number[][]; q: number };
export default function Stack({ t, gap, r, q, cuts = [] }: Props) {
  const W = 660,
    H = 284,
    s = 20;
  const y = (z: number) => H / 2 - z * s;
  const x = (u: number) => W / 2 + (u + 0.8) * s;
  const low = 1.5 + t + gap;
  const shape = profiles.shapes.find((v) => v.label === "clean")!.rows.find((a) => a.gap === 3)!.points;
  const poly = [
    ...shape.map(([radius, z]) => [2 - radius, z - 1.5]),
    ...shape
      .slice()
      .reverse()
      .map(([radius, z]) => [2 + radius, z - 1.5]),
  ]
    .map(([u, z]) => x(u).toFixed(2) + "," + y(z).toFixed(2))
    .join(" ");
  return (
    <svg
      className={css.slice}
      role="img"
      aria-label={`접촉판 ${t} mm, 앞뒤 틈 ${gap} mm, 각 뒤쪽 격막 ${cuts.length}장인 단면`}
      viewBox={`0 0 ${W} ${H}`}
    >
      <rect width={W} height={60} y={y(1.5)} fill="#2a282a" />
      {[-1, 1].map((k) => (
        <g key={k}>
          <rect x="0" width={W} height={t * s} y={y(k === 1 ? 1.5 + t : -1.5)} fill="#a6e9ee" />
          <rect x="0" width={W} height={gap * s} y={y(k === 1 ? low : -1.5 - t)} fill="#132637" />
          {cuts.map(([a, b], i) => (
            <rect
              key={i}
              x="0"
              width={W}
              height={Math.max(1, (b - a) * s)}
              y={y(k === 1 ? 1.5 + t + b : -1.5 - t - a)}
              fill="#dfd4f6"
            />
          ))}
          <rect
            x="0"
            width={W}
            height={2 * s}
            y={y(k === 1 ? low + 2 : -low)}
            fill="#243847"
            stroke="#415464"
          />
          <text x="22" y={y(k * (low + 1)) + 6} fontSize={17}>
            외장 · 2 mm
          </text>
          {(k === -1 || r === 1) && (
            <>
              <line
                x1={x(-6.8)}
                x2={x(-2.8)}
                y1={y(1.5 * k)}
                y2={y(1.5 * k)}
                strokeWidth={4}
                stroke={k === -1 ? inks[1] : inks[0]}
              />
              <text
                x={x(-4.8)}
                y={y(0.78 * k) + 6}
                fontSize={16}
                textAnchor="middle"
                style={{ fill: k === -1 ? inks[1] : inks[0] }}
              >
                {k === 1 ? "+" : "−"}
                {+q.toFixed(1)} pC
              </text>
            </>
          )}
        </g>
      ))}
      <text x="22" y={y(0) + 5} fontSize={17}>
        네온 · 3 mm
      </text>
      <polygon points={poly} fill="#8398a4" stroke="#e2edf5" strokeWidth={1.3} />
      <text
        x={x(2)}
        y={y(0) + 6}
        fontSize={17}
        style={{ fill: "#11181e", fontWeight: 650 }}
        textAnchor="middle"
      >
        {r === 0 ? "+" + Number(q.toFixed(1)) : "0"} pC
      </text>
      <path d="M480 142h80m-8 -7 8 7 -8 7" stroke="#9aa9b3" strokeWidth="2" fill="none" />
      <text fontSize={17} x="577" y={y(0) + 5}>
        이동
      </text>
      <text fontSize={16} x={W - 20} y={y(1.5 + t + gap * 0.5) + 5} textAnchor="end">
        {gap >= 1 ? `뒤쪽 ${gap} mm` : ""}
      </text>
    </svg>
  );
}
