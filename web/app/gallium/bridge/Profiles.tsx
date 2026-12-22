"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import c from "../oxide/oxide.module.css";
import { shapes } from "../bridge.json";
import { arc, minimumTravel, floorDifference } from "./contact";

const names = [
  "양면 유리 중간각",
  "양면 유리 후퇴각",
  "양면 유리 전진각",
  "양면 불소수지 AF",
  "위만 AF",
  "아래만 AF",
  "아래 후퇴 · 위 전진",
  "아래 전진 · 위 후퇴",
];
const x = (i: number) => 68 + i * 31,
  y = (force: number) => 187 - 13 * force;
const line = (rows: (typeof shapes)[0]["rows"]) =>
  rows.map((r, i) => [x(i), y(r.high_mN)].join(",")).join(" ");
const fixed = (q: number, n = 2) => q.toFixed(n).replace("-", "−");
const method = (row: (typeof shapes)[0]["rows"][0]) => {
  const first = minimumTravel(row.base_width),
    last = minimumTravel(row.upper_width);
  return first == null || last == null ? null : Math.max(first, last);
};

export default function Profiles() {
  const [pair, pick] = useState("clean"),
    [step, change] = useState(10);
  const data = shapes.find((a) => a.label === pair)!;
  const a = data.rows[step],
    f = data.floor,
    h = a.gap,
    t = a.high_mN,
    d = method(a);
  const clear = floorDifference(f.height, h);
  return (
    <div className={s.plot}>
      <h3>같은 방울을 얼마나 눌러야 할까</h3>
      <div className={s.panes}>
        <Choice
          name="표면과 접촉각 가정"
          options={Object.fromEntries(shapes.map((g, i) => [g.label, names[i]]))}
          value={pair}
          onChange={pick}
        />
        <Range
          name="판 사이 간격"
          value={step}
          min={0}
          max={16}
          unit="mm"
          format={(v) => fixed(2 + v / 10, 1)}
          onChange={change}
        />
      </div>
      <svg
        viewBox="0 0 600 313"
        role="img"
        aria-label="중력과 표면장력의 균형으로 계산한 유리판 사이의 방울 단면. 점선은 윗판이 없을 때의 윤곽입니다."
        className={c.diagram}
      >
        <defs>
          <linearGradient id="silver-bridge" x1="0" y1="0" x2=".15" y2="1">
            <stop stopColor="#90abb5" />
            <stop offset=".18" stopColor="#f0f5ec" />
            <stop offset=".46" stopColor="#7c959f" />
            <stop offset=".54" stopColor="#21333b" />
            <stop offset="1" stopColor="#59717b" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((n) => (
          <g key={n}>
            <path d={`M68 ${250 - 53 * n}H569`} stroke="#7392a2" strokeOpacity=".25" />
            <text x={47} y={256 - n * 53} fontSize="17" textAnchor="end" fill="#b4cad5">
              {n}
            </text>
          </g>
        ))}
        <text x={22} y={19} fill="#b4cad5" fontSize={17}>
          mm
        </text>
        <path fill="#87b7ca" opacity={0.35} d={`M68 ${250 - 53 * h}v-16H569v16Z M68 250v16H569v-16Z`} />
        <path d={arc(a.points)} stroke="#cbd6da" strokeWidth={1.4} fill="url(#silver-bridge)" />
        <path d={arc(f.points)} stroke="#f6bd82" strokeDasharray="5 5" strokeWidth={1.7} fill="none" />
        {[
          [a.base_width, 250, a.theta],
          [a.upper_width, 250 - h * 53, a.top],
        ].map(([w, y, v], i) => (
          <g key={i}>
            <path d={`M${300 - w * 26.5} ${y}h${w * 53}`} stroke="#8ae6ef" strokeWidth={4} />
            <text x={553} y={y + (i ? 24 : -10)} fontSize={18} textAnchor="end" fill="#abdfec">
              {v}°
            </text>
          </g>
        ))}
        <text x={300} y={297} fontSize={17} textAnchor="middle" fill="#f6bd82">
          점선은 윗판과 떨어질 때의 단면
        </text>
      </svg>
      <Metrics
        items={[
          ["아래 접촉면", fixed(a.bottom), "mm²"],
          ["위 접촉면", fixed(a.upper), "mm²"],
          ["한 면 대비 합계", fixed((a.bottom + a.upper) / f.base), "배"],
          ["윗판에 가하는 힘", fixed(t, 3), "mN"],
        ]}
      />
      <p>
        윗판이 떨어져 있으면 높이 {fixed(f.height, 3)} mm, 접촉면은 {fixed(f.base)} mm²입니다.{" "}
        {clear > 0
          ? "자유 방울보다 간격이 " +
            fixed(clear, 3) +
            " mm 더 큽니다. 이미 붙어 있던 모양은 계산되지만 이렇게 놓인 방울은 위에 닿지 않을 수 있습니다."
          : "지금 간격에서는 한 면에 놓였을 때의 방울 높이가 판 사이보다 큽니다."}
      </p>
      <p>
        접촉하는 원의 지름은 아래 {fixed(a.base_width)} mm, 위 {fixed(a.upper_width)} mm입니다.{" "}
        {d === null ? (
          "한쪽 지름이 4 mm보다 작습니다. 곧장 움직여도 두 면의 너비 4 mm를 모두 쓸 수 없습니다."
        ) : (
          <>
            가운데를 따라 곧장 가면 두 면의 4 × 4 mm 정사각형을 모두 덮는 데 중심이 최소 <b>{fixed(d)} mm</b>{" "}
            움직여야 합니다. 덮인 자리마다 같은 전하가 남는지는 별개입니다.
          </>
        )}
      </p>
      <h3>방울은 윗판을 밀까, 당길까</h3>
      <svg
        viewBox="0 0 600 284"
        className={c.diagram}
        role="img"
        aria-label="유리판 간격에 따른 수직력. 0보다 크면 윗판을 밀어 올립니다."
      >
        <g fill="#a4bac4" fontSize={17}>
          <text x="14" y="23">
            mN
          </text>
          {[-2, 0, 4, 8].map((v) => (
            <g key={v}>
              <path d={`M56 ${y(v)}H575`} stroke={v ? "#30434e" : "#98b6c3"} />
              <text x={43} textAnchor="end" y={y(v) + 6}>
                {v}
              </text>
            </g>
          ))}
          {[0, 4, 8, 12, 16].map((i) => (
            <text key={i} x={x(i)} textAnchor="middle" y={253}>
              {fixed(2 + i / 10, 1)}
            </text>
          ))}
          <text x={310} y={280} textAnchor="middle">
            간격 mm
          </text>
        </g>
        {[1, 2].map((i) => (
          <polyline
            key={i}
            points={line(shapes[i].rows)}
            strokeWidth="2"
            strokeDasharray="5 5"
            stroke="#f1b485"
            fill="none"
          />
        ))}
        <polyline points={line(data.rows)} fill="none" strokeWidth="3" stroke="#8ce0e7" />
        <path d={`M${x(step)} 35V231`} stroke="#acc6ce" strokeOpacity=".7" />
        <circle cx={x(step)} cy={y(t)} r={6} fill="#abf4fb" />
        <text x={571} y={24} textAnchor="end" fontSize="20" fill="#abf4fb">
          {t >= 0 ? "밀기" : "당기기"} {fixed(Math.abs(t), 3)} mN
        </text>
      </svg>
      <p>
        하늘색은 선택한 각도, 점선은 양면 유리의 전진각과 후퇴각을 양쪽에 각각 적용한 값입니다. 압력이 미는
        힘과 접촉 둘레에서 표면장력이 당기는 힘의 합입니다. 아래쪽은 {fixed(a.low_mN, 3)} mN, 위쪽은{" "}
        {fixed(t, 3)} mN입니다. 두 값의 차이는 방울 무게 {fixed(a.low_mN - t, 3)} mN입니다.
      </p>
      <p className={s.quiet}>
        1 mN은 지구에서 약 0.102 g의 추에 작용하는 중력입니다. 양쪽 각도를 고정한 채 간격을 조금 바꿔 에너지
        차로 계산한 윗판 힘은 {fixed(a.virtual_mN, 4)} mN입니다. 옆으로 움직이기 시작하는 데 필요한 힘은 이
        그래프로 알 수 없습니다.
      </p>
      <button
        className={s.chip}
        onClick={() => {
          change(10);
          pick("clean");
        }}
      >
        유리 두 장 · 3 mm
      </button>
    </div>
  );
}
