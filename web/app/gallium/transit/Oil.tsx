"use client";
import { useState, useId } from "react";
import { Range, Metrics } from "../../study/Controls";
import source from "../transit-flow.json";
import s from "./transit.module.css";
import { F } from "../memory/model";
const X = (x: number) => 320 + x * 31;
const Y = (z: number) => 36 + z * 31;
const up = "#77e2cf",
  down = "#ffb07d";
const arrow = (x: number, z: number, u: number, v: number, peak: number) => {
  const w = Math.hypot(u, v);
  if (w < 1e-4 * peak) return "";
  const a = u / w,
    b = v / w;
  const L = 3 + 10 * Math.pow(Math.min(1, w / peak), 0.36);
  const p = X(x) + a * 0.5 * L,
    q = Y(z) + b * 0.5 * L;
  const P = Math.min(L * 0.44, 3.6);
  return (
    "M" +
    F(p - L * a) +
    " " +
    F(q - L * b) +
    "L" +
    F(p) +
    " " +
    F(q) +
    "m" +
    F(-a * P + b * P * 0.7) +
    " " +
    F(-b * P - a * P * 0.7) +
    "L" +
    F(p) +
    " " +
    F(q) +
    "l" +
    F(-a * P - b * P * 0.7) +
    " " +
    F(-b * P + a * P * 0.7)
  );
};
function fieldD(d: (typeof source)[number], dir: number) {
  return d.field
    .map(([x, z, dx, dz]) => {
      if ((dz < 0 ? -1 : 1) !== dir) return "";
      return arrow(x, z, dx, dz, d.peak) + (x > 0.01 ? arrow(-x, z, -dx, dz, d.peak) : "");
    })
    .join("");
}
const arrows = source.map((d) => [fieldD(d, 1), fieldD(d, -1)]);
export function Oil() {
  const [free, set] = useState(false),
    [index, I] = useState(2),
    [spot, S] = useState(31);
  const key = index + (free ? 5 : 0),
    d = source[key],
    id = useId().replaceAll(":", "");
  const [radius, v] = d.profile[spot];
  const edge = d.profile[0][0];
  const [min, max] = [Math.min(0, ...d.profile.map((p) => p[1])), Math.max(0, ...d.profile.map((p) => p[1]))];
  const V = (y: number) => 33 + (135 * (max - y)) / (max - min);
  const Z = (i: number) => 42 + i * 7.9;
  const nearest = d.profile.find((p) => p[1] < 0);
  const line = d.outline
    .concat(
      d.outline
        .slice()
        .reverse()
        .map(([x, y]) => [-x, y]),
    )
    .map(([x, z]) => F(X(x)) + "," + F(Y(z)))
    .join(" ");
  return (
    <div className={s.bench}>
      <div className="picks">
        {["표면 고정", "표면 자유"].map((n, i) => (
          <button key={n} aria-pressed={free === !!i} onClick={() => set(!!i)}>
            {n}
          </button>
        ))}
      </div>
      <div className="picks">
        {["출발", "위쪽", "가운데", "아래쪽", "바닥 앞"].map((n, i) => (
          <button key={n} aria-pressed={index === i} onClick={() => I(i)}>
            {n}
          </button>
        ))}
      </div>
      <div className={s.eyeline}>
        <span>{F(d.t, 3)} s</span>
        <span>높이 {F(d.z)} mm의 오일</span>
      </div>
      <svg
        className={s.plot}
        viewBox="0 0 640 350"
        role="img"
        aria-label="방울 절단면 양옆에서 오일이 중앙을 따라 내려갔다가 넓은 바깥쪽에서 올라오는 속도장"
      >
        <defs>
          <radialGradient id={id} cx=".38" cy=".30" r=".76">
            <stop stopColor="#536877" />
            <stop offset=".74" stopColor="#27323e" />
            <stop offset="1" stopColor="#a7b6bf" />
          </radialGradient>
        </defs>
        <rect
          x={X(-9.4407)}
          y={Y(0)}
          width={18.8814 * 31}
          height="279"
          rx="1"
          stroke="#516678"
          strokeWidth="2"
          fill="#0e1921"
        />
        {arrows[key].map((p, i) => (
          <path
            key={i}
            d={p}
            fill="none"
            stroke={i ? up : down}
            strokeWidth="1.32"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}
        <path d={"M28 " + Y(d.z) + "H612"} stroke="#b1c5cf" strokeDasharray="3 6" />
        <polygon points={line} fill={"url(#" + id + ")"} stroke="#d5e0e2" strokeWidth="1.4" />
        <circle cx={320} cy={Y(d.centre)} r="4.2" fill="#fff" />
        <path d={"M320 " + Y(d.centre) + "v25m-6 -7l6 7 6 -7"} fill="none" stroke="white" strokeWidth="2" />
        {[-1, 1].map((a) => (
          <g transform={"translate(" + X(a * radius) + " " + Y(d.z) + ")"} key={a}>
            <circle r="7" fill="#14161b" stroke="white" strokeWidth={2} />
            <circle r="3.5" fill={v < 0 ? up : down} />
          </g>
        ))}
        <g fill="#aab9c4" fontSize={16}>
          <text x="27" y="25">
            0 mm
          </text>
          <text x="27" y="338">
            9 mm
          </text>
          <text x="614" y={index === 4 ? 25 : 338} textAnchor="end">
            18.88 mm
          </text>
        </g>
      </svg>
      <div className={s.legend}>
        <span className={s.orange}>내려감</span>
        <span className={s.blue}>올라감</span>흰 점은 질량중심
      </div>
      <div className={s.caption}>
        각 시점의 가장 긴 화살표가 {F(d.peak, 3)} mm/s입니다. 느린 오일도 보이도록 길이를 비선형으로 키웠습니다. 점선은
        움직이는 방울의 형상을 계산하는 원점을 지납니다.
      </div>
      <Metrics
        items={[
          ["금속이 내려가는 양", "+" + F(d.metal, 3), "µL/s"],
          ["오일이 지나가는 양", F(d.oil, 3), "µL/s"],
          ["두 유량의 차이", F(d.err * 1e6, 1), "ppm"],
        ]}
      />
      <h3>오일의 방향은 어디서 바뀔까</h3>
      <Range
        name="중심축에서 관찰점까지"
        min={0}
        max={d.profile.length - 1}
        value={spot}
        onChange={S}
        format={(k) => F(d.profile[k][0]) + " mm"}
      />
      <svg
        className={s.plot}
        role="img"
        aria-label="금속 표면에서 옆벽까지 오일의 수직 속도"
        viewBox="0 0 640 220"
        onClick={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          S(Math.max(0, Math.min(70, Math.round((((e.clientX - b.left) / b.width) * 640 - 42) / 7.9))));
        }}
      >
        <path d={"M37 " + V(0) + "H608"} stroke="#6a7b87" strokeDasharray="5 4" />
        {d.profile.map(([, speed], i) => (
          <path key={i} d={"M" + Z(i) + " " + V(0) + "V" + V(speed)} strokeWidth="5" stroke={speed < 0 ? up : down} />
        ))}
        <path stroke="#fff" d={"M" + Z(spot) + " 23V175"} />
        <circle fill="#fff" cx={Z(spot)} cy={V(v)} r="5" />
        <g fill="#afbfcd" fontSize={16}>
          <text x={42} y={201}>
            표면 {F(edge)} mm
          </text>
          <text x={595} y={201} textAnchor="end">
            벽 {F(d.profile.at(-1)![0])} mm
          </text>
          <text x={44} y={22} fill={down}>
            +{F(max, 3)}
          </text>
          <text x={592} y={22} fill={up} textAnchor="end">
            {F(min, 3)} mm/s
          </text>
        </g>
      </svg>
      <div className={s.outcome}>
        관찰점의 수직 속도는 <b>{F(v, 4)} mm/s</b>입니다.{" "}
        {Math.abs(v) < 0.000001
          ? "벽에서 오일은 멈춰 있습니다."
          : v < 0
            ? "금속과 반대 방향으로 되돌아갑니다."
            : "금속에 끌려 내려갑니다."}{" "}
        {nearest && "오른쪽 71개 표본 중 올라가는 첫 점은 중심에서 " + F(nearest[0]) + " mm입니다."}
      </div>
    </div>
  );
}
