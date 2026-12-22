"use client";
import { useId } from "react";
import s from "../../study/study.module.css";

// Build paths per colour bin so that sensor maps stay sharp when zooming.
// The stored lower half has an exact mirror at y=0.
export default function ChargeMap({
  field,
  radius,
  voltage = false,
  pitch = 0,
  phase = 0,
  width = 0,
  along = false,
}: {
  field: number[][];
  radius: number;
  voltage?: boolean;
  pitch?: number;
  phase?: number;
  width?: number;
  along?: boolean;
}) {
  const id = "map" + useId().replaceAll(":", "");
  const levels = new Map<number, string>();
  const limit = voltage ? 64 : 2.5;
  const dx = 16 / field[0].length,
    dy = 6 / field.length;
  for (const [y, row] of field.entries()) {
    for (const [x, value] of row.entries()) {
      const shade = Math.round(Math.sqrt(Math.min(1, Math.abs(value) / limit)) * 32) * Math.sign(value);
      if (!shade) continue;
      const path = "M" + x + " " + y + "h1v1h-1Z";
      levels.set(shade, (levels.get(shade) ?? "") + path);
    }
  }
  const tint = (j: number) =>
    "rgb(" +
    (j > 0 ? [85, 204, 236] : [255, 140, 76])
      .map((v, i) => Math.round([19, 25, 32][i] + ((v - [19, 25, 32][i]) * Math.abs(j)) / 32))
      .join(",") +
    ")";
  const pattern = pitch
    ? Array.from({ length: Math.ceil(18 / pitch) + 3 }, (_, i) => (i - Math.ceil(10 / pitch) + phase) * pitch)
    : [];
  return (
    <>
      <div className={s.plate}>
        <svg
          viewBox="0 0 664 534"
          role="img"
          aria-label={
            voltage ? "금속에서 본 바닥 전위 지도" : "금속 방울이 지나간 뒤 유리 표면의 부호와 전하 밀도 지도"
          }
        >
          <defs>
            <linearGradient id={id + "bead"} x1="0" y1=".7" x2=".35" y2="0">
              <stop stopColor="#49576a" />
              <stop offset=".28" stopColor="#344354" />
              <stop offset=".85" stopColor="#848e98" />
              <stop offset="1" stopColor="#c2cbd0" />
            </linearGradient>
            <clipPath id={id + "border"}>
              <rect x="-10" y="-6" width="16" height="12" />
            </clipPath>
          </defs>
          <g transform="translate(412 252) scale(40)">
            <rect x="-10" y="-6" width="16" height="12" fill="#131920" />
            <g transform={"translate(-10 0) scale(" + dx + " " + dy + ")"}>
              {[-1, 1].map((sign) => (
                <g
                  key={sign}
                  transform={"scale(1 " + sign + ") translate(0 -" + field.length + ")"}
                  shapeRendering="crispEdges"
                >
                  {[...levels].map(([shade, d]) => (
                    <path key={shade} d={d} fill={tint(shade)} />
                  ))}
                </g>
              ))}
            </g>
            <g clipPath={"url(#" + id + "border)"}>
              {pattern.map((n) => (
                <rect
                  key={n}
                  x={along ? -10 : n - width / 2}
                  y={along ? n - width / 2 : -6}
                  height={along ? width : 12}
                  width={along ? 16 : width}
                  fill="#f6d07b"
                  opacity=".21"
                />
              ))}
            </g>
            <circle
              r={radius}
              cx="-4"
              stroke="#d5dde7"
              strokeWidth=".033"
              strokeDasharray=".11 .12"
              fill="none"
            />
            <circle r={radius} fill={"url(#" + id + "bead)"} stroke="#d0d7e2" strokeWidth=".03" />
            <path
              d="M-4 -3.9H0l-.28 -.16M0 -3.9l-.28 .16M-9 5.05h2M-9 4.95v.2m2 0v-.2"
              stroke="#d5e1e8"
              strokeWidth=".047"
            />
          </g>
          <g fontSize={18} textAnchor="middle">
            <text x="332" y="80">
              4 mm
            </text>
            <text x="412" y="259">
              끝
            </text>
            <text x="252" y="258">
              처음
            </text>
            <text x="92" y="482">
              2 mm
            </text>
            <text x="333" y="520">
              {voltage ? "금속 기준 전위 / V" : "표면 전하 밀도 / µC/m²"}
            </text>
          </g>
        </svg>
      </div>
      <div className={s.legend}>
        <span>
          <i style={{ background: tint(32) }} />
          음의 {voltage ? "전위" : "전하"}
        </span>
        <span>
          <i style={{ background: tint(-32) }} />
          양의 {voltage ? "전위" : "전하"}
        </span>
        {!!pitch && (
          <span>
            <i style={{ background: "#f6d07b" }} />
            저항 띠
          </span>
        )}
      </div>
      <p className={s.quiet}>
        실선 원은 끝 위치의 접촉면, 점선은 처음의 접촉면입니다. 색은 절댓값의 제곱근에 따라 {limit}{" "}
        {voltage ? "V" : "µC/m²"}에서 가장 밝아집니다. 접촉면 안쪽은 그리지 않았습니다.
      </p>
    </>
  );
}
