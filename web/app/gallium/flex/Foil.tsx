"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import css from "../charts.module.css";
import { Trace, f, inks } from "../charts";
import { find, labels, pressures, diameter, span } from "./model";

type Item = ReturnType<typeof find>;
function Bend({ z, curve }: Item) {
  const x = (u: number) => 354 + u * 19;
  const y = (v: number) => 117 - 19 * v;
  const wall = (t: number[], sign: number) =>
    t
      .map((a, j) => [x(j / 4 - 17.5).toFixed(3), y(sign * (z.gap / 2 + a * 0.001)).toFixed(3)].join(","))
      .join(" ");
  const outline = (u: number, v: number) =>
    x(u).toFixed(3) + "," + y(v - z.gap / 2 - z.lower.ring_mm).toFixed(3);
  const a = curve.surface;
  const edge = [
    ...a.map(([r, h]) => outline(z.x - r, h)),
    ...a
      .slice()
      .reverse()
      .map(([r, h]) => outline(z.x + r, h)),
  ];
  const t = curve.traces;
  return (
    <>
      <svg
        viewBox="0 0 708 228"
        className={css.slice}
        role="img"
        aria-label="실제 비율로 본 위아래 필름과 방울 중심 단면"
      >
        {[1, -1].map((k) => (
          <g key={k}>
            <rect x="21.5" y={y(k * (z.gap / 2 + 1)) - 18} width={665} height={36} fill="#172836" />
            <line
              x1="22"
              x2="686"
              y1={y((k * z.gap) / 2)}
              y2={y((k * z.gap) / 2)}
              stroke="#abb3c1"
              strokeDasharray="5 4"
            />
            <text x="32" y={y(k * (z.gap / 2 + 2.8)) + 5} fontSize="17">
              {k === 1 ? "윗판" : "아랫판"} · {z.h} mm
            </text>
          </g>
        ))}
        <polygon points={edge.join(" ")} fill="#748b9a" stroke="#8395a4" />
        <polyline
          points={wall(t.lower, -1)}
          stroke={inks[0]}
          strokeWidth={Math.max(1.25, z.h * 19)}
          fill="none"
        />
        <polyline
          points={wall(t.upper, 1)}
          stroke={inks[1]}
          strokeWidth={Math.max(1.25, z.h * 19)}
          fill="none"
        />
        <text x="26" y={119} fontSize={16}>
          기체 간격 {z.gap} mm
        </text>
        <text x="678" y={119} fontSize={16} textAnchor="end">
          {z.x > 5 ? "" : `방울 중심 ${f(z.center_gap_mm, 3)} mm`}
        </text>
      </svg>
      <p className={s.quiet}>
        위 단면은 길이 비율을 유지했습니다. 점선은 원래 판 위치입니다. 아래 그래프는 휨을 확대해 보여 줍니다.
        각 판이 기체 바깥으로 밀리면 양수, 방울 쪽으로 들어오면 음수입니다.
      </p>
      <Trace
        x={t.lower.map((_, i) => i / 4 - 17.5)}
        label="가로 위치와 바깥 방향 변위 · µm"
        unit="mm"
        marker={70 + 4 * z.x}
        series={[
          { name: "아랫판", values: t.lower },
          { name: "윗판", values: t.upper },
        ]}
        baseline={0}
      />
      <Metrics
        items={[
          ["중심에서 판 간격", f(z.center_gap_mm, 3), "mm"],
          ["접촉선 사이 간격", f(z.ring_gap_mm, 3), "mm"],
          ["아래 자국 폭", f(diameter(z.bottom)), "mm"],
          ["위 자국 폭", f(diameter(z.top)), "mm"],
        ]}
      />
      <p className={s.status} aria-live="polite">
        두 자국 중 좁은 쪽의 지름은 {f(span(z))} mm입니다.{" "}
        {span(z) < 4
          ? "이대로 평행하게 움직인다면 두 면에 각각 폭 4 mm의 길을 그린다는 가정과 맞지 않습니다."
          : "폭 4 mm를 덮을 기하학적 여유는 있습니다. 전하가 남을 실제 면적은 별도 측정이 필요합니다."}
      </p>
    </>
  );
}

export function Foil() {
  const [th, set] = useState("0.1"),
    [t, ten] = useState("0"),
    [p, change] = useState(2);
  const data = find(+th, +t, pressures[p]);
  return (
    <div className={s.plot}>
      <h3>같은 방울을 다른 필름에 올려 보기</h3>
      <div className={s.panes}>
        <Choice
          name="필름 한 장 두께"
          options={{ "0.05": "50 µm", "0.1": "100 µm", "0.25": "250 µm" }}
          value={th}
          onChange={set}
        />
        <Choice
          name="초기 면내 장력"
          options={{ 0: "0 N/m", 5: "5 N/m", 20: "20 N/m", 50: "50 N/m" }}
          value={t}
          onChange={ten}
        />
      </div>
      <Range
        name="앞 네온 압력 − 뒤 기체 압력"
        min={0}
        max={4}
        value={p}
        onChange={change}
        format={(i) => String(pressures[i])}
        unit="Pa"
      />
      <Bend {...data} />
      <p className={s.quiet}>
        각 필름의 자중은 면적당 {f(2150 * 9.80665 * +th * 0.001)} Pa에 해당합니다. 아랫판은 바깥으로, 윗판은
        방울 쪽으로 당깁니다.{" "}
        {data.z.lower.minimum < 0 || data.z.upper.minimum < 0
          ? "일부 구역에서 압축이 나타납니다. 주름이 생길 수 있어 모양을 확정하기 어렵습니다."
          : ""}
      </p>
    </div>
  );
}
export function Wetted() {
  const [mode, set] = useState("clean"),
    [v, change] = useState("0");
  const data = find(0.1, +v, 0, mode);
  return (
    <div className={s.plot}>
      <h3>전기적 물성과 접촉각을 따로 봅니다</h3>
      <div className={s.panes}>
        <Choice name="두 판에 적용할 접촉각" value={mode} options={labels} onChange={set} />
        <Choice name="0.1 mm 필름 장력" value={v} options={{ 0: "없음", 20: "20 N/m" }} onChange={change} />
      </div>
      <Bend {...data} />
      <p className={s.quiet}>
        필름의 강성은 고정했습니다. AF는 비정질 불소수지에서 얻은 각도를 빌린 민감도 비교입니다. FEP의 실측
        접촉각은 여기에 없습니다.
      </p>
    </div>
  );
}
