"use client";
import { useState } from "react";
import { Picks, Range } from "../lab/Instruments";
import { Grid } from "../lab/ui";
import s0 from "../lab/s0.json";
import s1 from "../lab/s1.json";
import { spacing } from "./spacing";

export default function Coupon() {
  const [rise, set] = useState(2.5),
    [e, error] = useState(0.15);
  const g = spacing(rise, e);
  const x = 122 + g.normal * 79,
    y = 208 - (rise - e) * 79,
    far = Math.min(208, y + 47.4);
  return (
    <>
      <Grid
        heads={["금속 표면 쌍", "S0 · mm", "S1 · mm"]}
        rows={["A1 ↔ 8", "A1 ↔ K", "A1 ↔ A2", "8 ↔ K", "8 ↔ A2", "K ↔ A2"].map((k, i) => [
          k,
          s0.gaps[i].toFixed(3),
          s1.gaps[i].toFixed(3),
        ])}
      />
      <div className="instrument">
        <Picks
          items={["S0 · 0 mm", "S1 · 2.5 mm"]}
          index={rise === 0 ? 0 : rise === 2.5 ? 1 : -1}
          set={(i) => set(i * 2.5)}
        />
        <svg
          viewBox="0 0 510 301"
          style={{ width: "100%" }}
          role="img"
          aria-label="전극을 옆에서 본 두 탭의 단면과 오차를 반영한 간격"
        >
          <text x="22" y="30" fontSize="15" fill="#9da5ae">
            옆면 · 탭 끝 단면
          </text>
          <path d={`M122 208H${x}V${far}`} stroke="#9096a1" strokeDasharray="4 4" fill="none" />
          <path d={`M122 208L${x} ${far}`} stroke={g.margin > 0 ? "#84d5ab" : "#ff7e54"} strokeWidth="2.5" />
          <rect x={106.2} y={208} width="15.8" height="47.4" fill="#a8caff" />
          <rect x={x} y={y} width="15.8" height="47.4" fill="#efba72" />
          <g fontSize="18" fill="#f6f6f6">
            <text x={77} y={238}>
              8
            </text>
            <text x={x + 27} y={y + 30}>
              K
            </text>
          </g>
          <g transform="translate(300 76)" fontSize="17" fill="#acb0b8">
            <text>이웃 탭까지 최소</text>
            <text y="36" fontSize="27" fill="#fff">
              {g.neighbor.toFixed(3)} mm
            </text>
            <text y="87">시동 간극 최대</text>
            <text y="123" fontSize="27" fill="#fff">
              {g.starter.toFixed(3)} mm
            </text>
          </g>
          <text x="22" y="289" fontSize="15" fill="#acb0b8">
            금속 두께 0.20 mm · 탭 높이 0.60 mm
          </text>
        </svg>
        <Range
          name="두 탭의 중심 높이 차"
          unit="mm"
          min={0}
          max={2.5}
          step={0.05}
          value={rise}
          update={set}
        />
        <Range
          name="각 축의 상대 위치 오차 한도"
          unit="mm"
          min={0}
          max={0.4}
          step={0.01}
          value={e}
          update={error}
        />
        <b aria-live="polite">
          {g.margin > 0 ? "이웃 탭이 더 멉니다" : "거리 순서가 바뀔 수 있습니다"} · 차이 {g.margin.toFixed(3)}{" "}
          mm
        </b>
        <p className="hint">
          이 오차에서 탭 중심 높이 차가 {(Math.floor(g.crossover * 1000) + 1).toFixed(3)} mm 이상이면 두 탭
          사이의 거리가 시동 간극보다 길어집니다.{" "}
          {g.crossover >= 2.5
            ? "현재 시편의 조절 범위를 벗어나므로 오차를 줄여야 합니다."
            : "S0와 S1 버튼으로 두 끝값을 비교해 보세요."}
        </p>
      </div>
    </>
  );
}
