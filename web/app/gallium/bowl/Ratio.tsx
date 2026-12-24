"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Switch, f } from "../tilt/Chart";
import { ball, copies, rad } from "./geometry";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";

export function Ratio() {
  const [lag, set] = useState(17.4),
    [tilt, project] = useState(72),
    [swap, change] = useState("4");
  const { x, z } = ball(30, lag);
  const xy = copies(x, z);
  const points = [0, 1, 4, 3, 2, 5].map((i) => {
    const [u, v] = xy[i],
      m = tilt / 100;
    const d = 1 - m * (0.038 * u - 0.026 * v);
    return [151 + (20 * u) / d, 147 - (20 * v * (1 - 0.33 * m)) / d];
  });
  const pivot = +swap;
  const tri = (i: number, j: number) => {
    const [a, b] = points[pivot],
      [c, d] = points[i],
      [e, f] = points[j];
    return Math.abs((a - c) * (b - f) - (a - e) * (b - d));
  };
  const r = (tri(0, 1) * tri(2, 3)) / (tri(0, 2) * tri(1, 3));
  const gamma = 30 - Math.asin(Math.sqrt(0.75 * r)) / rad;
  const join = (ids: number[]) => ids.map((i) => points[i].join(",")).join(" ");
  function picture(left: boolean) {
    const a = left ? [0, 1] : [0, 2],
      d = left ? [2, 3] : [1, 3];
    const name = (i: number) => (i < 4 ? "ABCD"[i] : i === pivot ? "E" : "");
    return (
      <svg
        viewBox="0 0 304 302"
        role="img"
        aria-label={left ? "분자에 쓰는 삼각형 EAB와 ECD" : "분모에 쓰는 삼각형 EAC와 EBD"}
      >
        <path stroke="#233c49" d="M20 147h264M151 26v240" />
        <polygon points={join([0, 1, 2, 3, 4, 5])} stroke="#768898" strokeDasharray="4 3" fill="none" />
        {[a, d].map(([i, j], k) => (
          <polygon
            key={k}
            points={join([pivot, i, j])}
            stroke={k ? "#f7a776" : "#6ad3cf"}
            fill={k ? "#f7a77636" : "#6ad3cf36"}
            strokeWidth="1.7"
          />
        ))}
        {points.map(([x, y], i) => {
          const size = Math.hypot(x - 151, y - 147);
          return (
            <g key={i}>
              <circle cx={x} cy={y} r={i === pivot ? 4.7 : 3} fill={name(i) ? "#f9f2d5" : "#677784"} />
              <text x={x + ((x - 151) * 16) / size} y={y + ((y - 147) * 16) / size + 5} textAnchor="middle">
                {name(i)}
              </text>
            </g>
          );
        })}
        <text data-bold="" textAnchor="middle" x="152" y="26">
          {left ? "위 · EAB × ECD" : "아래 · EAC × EBD"}
        </text>
        <text textAnchor="middle" x="152" y="281">
          {f(tri(a[0], a[1]))} × {f(tri(d[0], d[1]))}
        </text>
      </svg>
    );
  }
  return (
    <div className={s.lab} data-bowl="ratio">
      <div className={s.head}>
        <b>같은 점을 다른 방향에서 찍기</b>
        <span>손잡이 30° · 넓이 두 배</span>
      </div>
      <div className={b.aim}>
        {picture(true)}
        {picture(false)}
      </div>
      <div className={s.two}>
        <Range name="사진을 기울이는 정도" value={tilt} min={0} max={100} unit="%" onChange={project} />
        <Range name="끌려간 각도" value={lag} min={0} max={30} step={0.1} unit="°" onChange={set} />
      </div>
      <Switch<string>
        name="삼각형의 꼭짓점"
        options={{ 4: "다섯째 점을 E로", 5: "마지막 점을 E로" }}
        change={change}
        value={swap}
      />
      <Metrics
        items={[
          ["나눈 값 U", f(r, 5), ""],
          ["세로축과 각도 γ", f(gamma, 3), "°"],
          ["처음 설정한 γ", f(Math.atan2(x, z) / rad, 3), "°"],
        ]}
      />
      <p className={s.note}>
        두 도형의 위쪽 A부터 시계 방향으로 읽습니다. 그림을 기울이거나 E를 바꿔도 아래의 나눈 값은 일정합니다.
        표적을 움직이면 각도 γ 자체가 달라집니다. 계산에는 반올림 전 넓이를 넣습니다.
      </p>
    </div>
  );
}
