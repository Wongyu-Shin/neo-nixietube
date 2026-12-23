import { useId } from "react";
import { cool, warm, f } from "../tilt/Chart";
import ui from "./rail.module.css";

export type Geometry = {
  pitch: number;
  comz: number;
  top: number;
  bottom: number;
  shape: { outer: number[][]; inner: number[][]; border: number[][]; phi: number };
};
export function Cut({ data, rigid = false }: { data: Geometry; rigid?: boolean }) {
  const id = useId().replace(/:/g, "");
  const { pitch, comz, shape, top, bottom } = data;
  const mid = pitch / 2,
    r = 2;
  const X = (v: number) => +(312 + 58 * v).toFixed(4),
    Y = (z: number) => +(300 - 58 * z).toFixed(4);
  const h = Math.sqrt((r + 1) ** 2 - mid ** 2);
  const wall = Array.from({ length: 41 }, (_, i) => {
    const a = shape.phi + shape.border[0][0] * (1 - i / 40) + shape.border[shape.border.length / 2][0] * (i / 40);
    return [mid + Math.sin(a), Math.cos(a)];
  });
  const half = [...shape.outer, ...wall, ...shape.inner];
  const poly = [
    ...half,
    ...half
      .slice()
      .reverse()
      .map(([x, z]) => [-x, z]),
  ]
    .map(([x, z]) => X(x) + "," + Y(z))
    .join(" ");
  return (
    <svg
      viewBox="0 0 624 428"
      className={ui.diagram}
      role="img"
      aria-label={"두 관 위 방울 단면, 최저점은 관 중심에서 " + f(bottom) + " mm"}
    >
      <defs>
        <linearGradient id={id} x1="0%" y1="0%" x2="15%" y2="95%">
          <stop offset="0%" stopColor="#f1f7f6" />
          <stop offset="19%" stopColor="#6292bc" />
          <stop offset="29%" stopColor="#223948" />
          <stop offset="58%" stopColor="#678799" />
          <stop offset="76%" stopColor="#223948" />
          <stop offset="100%" stopColor="#cbdfdf" />
        </linearGradient>
      </defs>
      {[-1, 0, 1, 2, 3, 4].map((z) => (
        <g key={z}>
          <path
            d={"M52 " + Y(z) + "H602"}
            stroke={z === 0 ? "#72879b" : "#263442"}
            strokeDasharray={z === 0 ? "6 3" : "3 5"}
          />
          <text x={36} y={Y(z) + 6} textAnchor="end">
            {z}
          </text>
        </g>
      ))}
      <text x={16} y="30">
        mm
      </text>
      <polygon points={poly} fill={"url(#" + id + ")"} stroke="#c7edf5" strokeWidth="1.6" />
      {rigid && (
        <circle cx={X(0)} cy={Y(h)} r={r * 58} fill="none" stroke={warm} strokeWidth="2" strokeDasharray="6 4" />
      )}
      {[-1, 1].map((side) => (
        <g key={side}>
          <circle cx={X(side * mid)} cy={Y(0)} r={58} stroke="#8db8d1" fill="#193341" strokeWidth={2} />
          <circle cx={X(side * mid)} cy={Y(0)} r={29} stroke="#496982" fill="#08141e" />
          <circle cx={X(side * mid)} cy={Y(0)} r={3} fill="white" />
          <polyline
            fill="none"
            stroke={warm}
            strokeWidth={5}
            points={wall.map(([x, z]) => X(x * side) + "," + Y(z)).join(" ")}
          />
          <line x1={X(side * mid)} x2={X(side * mid)} y1="303" y2="400" stroke="#9ab5c5" strokeDasharray="4 5" />
        </g>
      ))}
      <line x1={X(-mid)} x2={X(mid)} y1="388" y2="388" stroke="#aec0d1" />
      <rect width={114} height="30" x="255" y="373" fill="#091118" />
      <text x="312" y="395" textAnchor="middle">
        {pitch.toFixed(2)} mm
      </text>
      <g color={cool}>
        <circle cx="312" cy={Y(comz)} r="5" fill="currentColor" stroke="#192b37" strokeWidth={2} />
        <path d={"M318 " + Y(comz) + "H458"} fill="none" stroke="currentColor" />
        <text x="468" y={Y(comz) - 6}>
          무게중심
        </text>
        <text x="468" y={Y(comz) + 17}>
          {f(comz, 3)}
        </text>
      </g>
      <path d={"M312 " + Y(bottom) + "H135L117 " + (Y(bottom) - 28)} fill="none" stroke="#d3dde8" />
      <text x="70" y={Y(bottom) - 55}>
        최저점
      </text>
      <text x="70" y={Y(bottom) - 32}>
        {f(bottom, 3)}
      </text>
      <text x="468" y="50">
        맨 위 {f(top)}
      </text>
    </svg>
  );
}
