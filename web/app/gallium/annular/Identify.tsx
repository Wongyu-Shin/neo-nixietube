"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";
import a from "./annular.module.css";
import { f, inks, Legend } from "../charts";
import { defaults, boards, separate, row, type Setting } from "./model";

function Plane({ v }: { v: ReturnType<typeof separate> }) {
  const { disk, ring, k } = v;
  const pts = [...disk, ...ring];
  // Plot the projected worst-case corners; the combined error is a separate budget.
  const qs = pts.map((w) => 1000 * w[1]),
    rs = pts.map((w) => 1000 * w[0]);
  const xmin = Math.floor(Math.min(...qs) - 1),
    xmax = Math.ceil(Math.max(...qs) + 1);
  const ymin = Math.floor(Math.min(...rs, k * xmin) - 0.4),
    ymax = Math.ceil(Math.max(...rs, k * xmax) + 0.4);
  const X = (q: number) => +(49 + (385 * (q - xmin)) / (xmax - xmin)).toFixed(4);
  const Y = (r: number) => +(249 - (209 * (r - ymin)) / (ymax - ymin)).toFixed(4);
  const outline = (vs: number[][]) => vs.map(([r, q]) => X(q * 1000) + "," + Y(r * 1000)).join(" ");
  return (
    <>
      <Legend labels={["원판의 불리한 쪽", "고리의 불리한 쪽", "판별선 R = kQ"]} />
      <svg
        viewBox="0 0 460 298"
        className={a.drawing}
        role="img"
        aria-label="같은 조건에서 함께 측정한 고리와 중앙 전극의 신호 범위와 판별선"
      >
        {Array.from({ length: 5 }, (_, j) => {
          const x = xmin + ((xmax - xmin) * j) / 4,
            y = ymin + ((ymax - ymin) * j) / 4;
          return (
            <g key={j}>
              <path d={"M49 " + Y(y) + "H434 M" + X(x) + " 40V249"} stroke="#343d48" fill="none" />
              <text x="41" y={Y(y) + 4} textAnchor="end">
                {f(y, 1)}
              </text>
              <text x={X(x)} y="268" textAnchor="middle">
                {f(x, 1)}
              </text>
            </g>
          );
        })}
        <text x="49" y="23">
          R · fC/pC
        </text>
        <text x="241" y="292" textAnchor="middle">
          Q · fC/pC
        </text>
        {[disk, ring].map((points, i) => (
          <polygon
            key={i}
            points={outline(points)}
            fill={inks[i]}
            fillOpacity=".20"
            stroke={inks[i]}
            strokeWidth="1.8"
          />
        ))}
        <line
          x1={49}
          x2={434}
          y1={Y(k * xmin)}
          y2={Y(k * xmax)}
          stroke={inks[2]}
          strokeWidth="2.2"
          strokeDasharray="5 4"
        />
      </svg>
    </>
  );
}

export default function Identify() {
  const [state, set] = useState(defaults);
  const update = (v: Partial<Setting>) => set((old) => ({ ...old, ...v }));
  const [stale, keep] = useState(false);
  const result = separate(
      state,
      stale && state.refined ? separate({ ...state, refined: false }).k : undefined,
    ),
    b = row(state);
  const { k, slope, err, gap, pass, minQ } = result;
  return (
    <div className={s.plot}>
      <div className="picks">
        <button
          onClick={() => {
            set(defaults);
            keep(false);
          }}
        >
          공칭으로 복원
        </button>
        <button onClick={() => set({ ...defaults, board: "all" })}>기판을 모를 때</button>
        <button onClick={() => set({ ...defaults, dx: 0.5 })}>정렬 오차 2배</button>
      </div>
      <div className={p.two}>
        <Choice
          name="전극과 절연판 치수"
          value={state.board}
          options={boards}
          onChange={(board) => update({ board })}
        />
        <Choice
          name="검사할 자국"
          value={String(+state.wide)}
          options={{ 0: "외곽 1.56 · 고리 폭 0.16 mm", 1: "외곽 세 크기 · 고리 폭 세 종류" }}
          onChange={(s) => update({ wide: Boolean(+s) })}
        />
        <Choice
          name="방울과 자국의 가로 이동 상한"
          options={Object.fromEntries([0, 0.25, 0.5, 1].map((x) => [x, x + " mm"]))}
          value={String(state.dx)}
          onChange={(x) => update({ dx: +x })}
        />
        <Range
          name="접촉 뒤 옮겨 간 전하의 크기"
          value={state.q}
          min={1}
          max={100}
          unit="pC"
          onChange={(q) => update({ q })}
        />
      </div>
      <div className={p.two}>
        <Choice
          name="절연 틈의 계산 방식"
          options={{ 1: "네 모서리를 세분", 0: "기본 격자" }}
          value={String(+state.refined)}
          onChange={(s) => update({ refined: Boolean(+s) })}
        />
        {state.refined && (
          <Choice
            name="판별 계수 보정"
            options={{ 0: "같은 격자에서 맞춤", 1: "기본 격자의 계수 유지" }}
            value={String(+stale)}
            onChange={(s) => keep(Boolean(+s))}
          />
        )}
      </div>
      <Plane v={result} />
      <p className="hint">
        가로·세로축 모두 새 전하 1 pC당 신호입니다. 주황 영역은 원판이 선 쪽으로 가장 가깝게 밀리는 경우,
        파랑은 고리가 반대로 밀리는 경우입니다. 채널별 이득 오차를 적용했습니다. 판독 오차와 옛 자국 등은
        아래에서 따로 뺍니다.
      </p>
      <div className={p.two}>
        <Range
          name="채널별 이득 오차"
          value={state.cal}
          max={3}
          min={0}
          step={0.05}
          unit="%"
          onChange={(cal) => update({ cal })}
        />
        <Range
          name="채널별 판독 오차 한도"
          value={state.noise}
          max={60}
          min={0}
          unit="fC"
          onChange={(noise) => update({ noise })}
        />
        <Range
          name="방울의 초기 전하 상한"
          value={state.prior}
          min={0}
          max={1}
          step={0.01}
          unit="pC"
          onChange={(prior) => update({ prior })}
        />
        <Range
          name="지난 자국의 전하량 상한"
          value={state.old}
          min={0}
          max={5}
          step={0.1}
          unit="pC"
          onChange={(old) => update({ old })}
        />
        <Range
          name="기준 전위 오차 상한"
          value={state.bias}
          min={0}
          max={25}
          step={1}
          unit="mV"
          onChange={(bias) => update({ bias })}
        />
      </div>
      <div className={p.result} data-side={Number(pass)}>
        <strong>{pass ? "두 모양 구별 가능" : "판정을 보류"}</strong>
        <output>{f(1000 * gap, 2)} fC</output>
        <span>
          {minQ === null
            ? "오차를 줄이고 전하량을 높여도 이 식으로 부호를 보장할 수 없습니다."
            : "남는 폭이 0을 넘어야 합니다. 현재 조건의 경계는 " + f(minQ, 3) + " pC입니다."}
        </span>
      </div>
      <Metrics
        items={[
          ["계수 k", f(k, 6)],
          ["두 모양 중 작은 폭", f(1000 * slope * state.q, 2), "fC"],
          ["빼야 할 오차", f(1000 * err, 2), "fC"],
        ]}
      />
      <Grid
        heads={["신호 항목 · fC", "중앙 R", "고리 Q"]}
        rows={[
          [
            "원판",
            ...[0, 1].map(
              (i) => f(b.diskLo[i] * state.q * 1000, 1) + " ~ " + f(b.diskHi[i] * state.q * 1000, 1),
            ),
          ],
          [
            "고리",
            ...[0, 1].map(
              (i) => f(b.ringLo[i] * state.q * 1000, 1) + " ~ " + f(b.ringHi[i] * state.q * 1000, 1),
            ),
          ],
          ["추가 오차 상한", ...result.error.slice(0, 2).map((x) => f(1000 * x, 2))],
        ]}
      />
      <p className="hint">
        표의 범위는 이득을 보정한 채널별 값입니다. 중앙 최솟값과 고리 최댓값이 서로 다른 방울 자세에서
        나온다면 둘을 조합해서 판단할 수 없습니다. 그래프에서는 같은 자세에서 나온 두 값의 쌍을 사용합니다.
      </p>
    </div>
  );
}
