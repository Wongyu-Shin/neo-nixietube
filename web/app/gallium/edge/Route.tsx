"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, f, inks } from "../charts";
import { rayContact } from "../../study/edgePath";
import { physics, metal } from "./model";
const { beams, curves } = physics;
const names: Record<string, string> = {
  buried: "22 · 60°",
  long: "40 · 60°",
  slotted: "22 · 81°",
  closed: "22 · 반대쪽",
  broad: "22 · 위아래로 넓게",
  focus: "22 · 좁게",
};
export function Route() {
  const [height, H] = useState(85),
    [pitch, P] = useState(2),
    [x, X] = useState(4.7),
    [sign, S] = useState("in");
  const path = rayContact(x, height / 1000, pitch, sign === "in");
  const hits = path.slice(2, -2);
  const k = path.findIndex((z) => z.blocked);
  const theta = 90 - (Math.atan(0.17 / pitch) * 180) / Math.PI;
  const closest = Math.min(...hits.filter((v) => v.z === 0).map((v) => v.r));
  const mark = (b: boolean, z: number) => (b ? "#ff6363" : z === 0.17 ? inks[1] : inks[0]);
  const Y = (y: number) => 320 + y * 19;
  const Z = (z: number) => 202 + z * 410;
  const reset = () => {
    H(85);
    P(2);
    X(4.7);
    S("in");
  };
  return (
    <div className={s.plot}>
      <h3>광선 하나를 두 방향에서 보기</h3>
      <svg
        viewBox="0 0 640 316"
        role="img"
        aria-label="유리를 옆에서 본 확대 단면과 접촉원 부근을 위에서 본 단면"
        className={p.drawing}
      >
        <defs>
          <clipPath id="map-window">
            <rect x="35" y="17" width="570" height="121" />
          </clipPath>
        </defs>
        <g clipPath="url(#map-window)">
          <rect x="35" y="17" width="570" height="121" rx="7" fill="#1e2532" />
          <rect x={Y(-11)} y="15" width={22 * 19} height="132" fill="#293b4b" />
          <circle
            cx="320"
            cy="160"
            r={(19 * (8 + 10.35)) / 2}
            fill="none"
            stroke="#b19b78"
            opacity=".4"
            strokeWidth={2.35 * 19}
          />
          <circle
            cx="320"
            cy="160"
            r={19 * 4.7}
            fill="#9aadb9"
            fillOpacity=".25"
            stroke="#c5dcf0"
            strokeWidth="1.4"
          />
          <path d={"M35 " + (160 - 19 * x) + "h570"} stroke={inks[0]} strokeWidth="2" />
          {hits.map((h, i) => (
            <circle
              key={i}
              cx={Y(h.y)}
              cy={160 - 19 * x}
              r={h.blocked ? 6 : 4}
              fill={mark(h.blocked, h.z)}
              stroke="#181a1d"
            />
          ))}
        </g>
        <text x="49" y="45" className={p.body}>
          윗면
        </text>
        <text x="320" y="120" textAnchor="middle" className={p.body}>
          금속
        </text>
        <text x="155" y="119" textAnchor="middle" className={p.body}>
          받침
        </text>
        <rect x={Y(-11)} y={Z(0)} width={22 * 19} height={0.17 * 410} fill="#274353" stroke="#699aac" />
        <path d="M35 276 H605 V303 H35Z" fill="#344f44" />
        {[-1, 1].map((n) => (
          <rect
            key={n}
            x={Y(
              n * Math.sqrt(10.35 ** 2 - x * x) -
                (n > 0 ? Math.sqrt(10.35 ** 2 - x * x) - Math.sqrt(8 ** 2 - x * x) : 0),
            )}
            y={Z(0.17)}
            width={19 * (Math.sqrt(10.35 ** 2 - x * x) - Math.sqrt(8 ** 2 - x * x))}
            height={8}
            fill="#d9ac70"
          />
        ))}
        <text x="123" y="174" className={p.body}>
          옆면
        </text>
        <text x="320" y="297" textAnchor="middle" className={p.body}>
          아래 기판
        </text>
        <text x="320" y="177" textAnchor="middle" className={p.body}>
          방울이 흐르는 면
        </text>
        <path
          d={path
            .map(({ y, z }, i) => (i ? "L" : "M") + Y(y) + "," + Math.min(308, Math.max(155, Z(z))))
            .join(" ")}
          stroke={k < 0 ? inks[0] : "#f26d6d"}
          strokeWidth={2}
          strokeLinejoin="round"
          strokeDasharray={k < 0 ? "0" : "5 5"}
          fill="none"
        />
        {hits.map(({ y, z, blocked }, i) => (
          <circle key={i} cx={Y(y)} cy={Z(z)} r={blocked ? 6 : 4} fill={mark(blocked, z)} stroke="#151922" />
        ))}
      </svg>
      <p className="hint">
        주황 점은 액체 쪽, 청록 점은 기판 쪽에서 반사합니다. 빨간 점은 받침에 걸립니다. 빨간 점선은 막힌
        뒤에도 경로를 연장한 그림입니다. 옆면의 높이를 약 22배 키웠고 바깥 빛은 화면에 맞춰 줄였습니다.
      </p>
      <div className={p.two}>
        <Range
          name="한 번 반사하기까지 전진 거리"
          value={pitch}
          onChange={P}
          min={1.5}
          max={2.6}
          step={0.01}
          unit="mm"
        />
        <Range name="입사 높이 · 젖은 면에서" value={height} onChange={H} min={1} max={169} unit="µm" />
        <Range name="중심에서 광선까지" value={x} onChange={X} min={4.4} max={5.3} step={0.01} unit="mm" />
        <Choice name="처음 겨누는 쪽" value={sign} onChange={S} options={{ in: "아래 기판", out: "방울" }} />
      </div>
      <div className="picks">
        <button onClick={reset}>11회 반사로 복원</button>
        <button
          onClick={() => {
            reset();
            P(1.8);
          }}
        >
          받침에 걸리기
        </button>
        <button
          onClick={() => {
            reset();
            X(5);
          }}
        >
          기준광 보기
        </button>
      </div>
      <Metrics
        items={[
          ["유리 법선과의 각", f(theta, 3), "°"],
          ["반사점", hits.length, "곳"],
          ["가장 가까운 젖은 면", f(closest, 3), "mm"],
        ]}
      />
      <p className={k < 0 ? "hint" : s.warn} aria-live="polite">
        {k < 0
          ? closest <= 4.7
            ? "두 기판 사이를 통과합니다. 반지름 4.700 mm인 원에 닿습니다."
            : "두 기판 사이를 통과합니다. 반지름 4.700 mm인 원을 비켜 갑니다."
          : path[k].port
            ? "유리 바깥 경로가 기판에 막힙니다."
            : "유리 뒤의 받침을 통과해야 하므로 이 경로는 제외합니다."}
      </p>
    </div>
  );
}

export function Angles() {
  const [j, set] = useState(61);
  const all = ["noSlot", "slot", "inverted"].map((key) => curves.filter((z) => z.key === key));
  return (
    <div className={s.plot}>
      <h3>입사각을 바꾸면 통과하는 빛이 달라집니다</h3>
      <Trace
        label="빈 유리에서 입력 대비 도착한 p 성분의 비율"
        x={all[0].map((z) => z.theta)}
        unit="%"
        series={all.map((g, i) => ({
          name: ["그대로", "받침에 폭 1 mm 틈", "반대쪽으로 입사"][i],
          values: g.map((z) => 100 * z.dry),
        }))}
        marker={j}
        cursor={set}
      />
      <Range
        name="반사각 표본"
        value={j}
        min={0}
        max={all[0].length - 1}
        format={(i) => f(all[0][i].theta)}
        unit="°"
        onChange={set}
      />
      <Metrics
        items={all.map((g, i) => [["그대로", "틈 있음", "방울로 입사"][i], f(g[j].dry * 100, 1), "%"])}
      />
      <p className="hint">
        그래프는 높이 방향 각도의 표준편차 0.12°를 고정합니다. 아래는 창 길이, 광선의 퍼짐, 받침을 바꾼 별도
        비교입니다. 변화량은 방울의 반지름이 11 µm 줄 때의 밝기 차이를 빈 유리 신호로 나눈 값입니다.
      </p>
      <Grid
        heads={["창 mm · 조건", "받침 틈", "기판 통과", "둘 다 통과", "변화량"]}
        rows={beams.map((b) => [
          names[b.key],
          b.slit === 0 ? "없음" : "1 mm",
          f(b.access * 100, 1) + "%",
          f(b.clear * 100, 1) + "%",
          b.dry > 0 ? f(b.fraction * 100, 2) + "%" : "경로 없음",
        ])}
      />
    </div>
  );
}
export function Coating() {
  const trail = [metal.rows[1], ...metal.rows.filter((z) => z.key === "film")];
  const [j, J] = useState(5),
    [k, K] = useState(3);
  const g = metal.layers.filter((z) => z.r === 4.7 && z.inner === 0);
  const uniform = metal.layers.filter((z) => z.r === 4.7 && z.inner === z.outer);
  const calibrate = 11 / (g[0].ratio - metal.layers[1].ratio);
  return (
    <>
      <div className={s.plot}>
        <h3>방울이 떠나며 금속 자국이 남았다면</h3>
        <Trace
          x={trail.map((z) => z.depth)}
          label="유리 위에 남은 연속 금속막 두께에 따른 편광별 광량 비"
          series={[
            { name: "11 µm 후퇴", values: trail.map((z) => z.ratio) },
            { name: "움직이기 전", values: trail.map(() => metal.rows[0].ratio) },
          ]}
          floor={0.87}
          marker={j}
          cursor={J}
          dots
        />
        <Range
          name="연속 금속막 두께"
          min={0}
          max={trail.length - 1}
          value={j}
          onChange={J}
          format={(i) => String(trail[i].depth)}
          unit="nm"
        />
        <Metrics
          items={[
            ["출발 P/S", f(metal.rows[0].ratio, 5)],
            ["후퇴 P/S", f(trail[j].ratio, 5)],
            ["신호 변화", f(trail[j].ratio - metal.rows[0].ratio, 5)],
          ]}
        />
        <p className="hint">
          산화막 없는 금속을 먼저 가정합니다. 벗어난 11 µm 폭에 같은 합금이 일정 두께로 남았을 때입니다.
          금속이 이어져 있는지는 이 밝기만으로 판단할 수 없습니다.
        </p>
      </div>
      <div className={s.plot}>
        <h3>방울과 유리 사이에 공기층이 있다면</h3>
        <Trace
          x={g.map((z) => z.outer)}
          label="반지름 고정 시 두 위치에서 읽은 대비의 비율"
          marker={k}
          cursor={K}
          dots
          series={[
            { name: "가장자리 50 µm에만 틈", values: g.map((z) => z.ratio) },
            { name: "전체에 같은 틈", values: uniform.map((z) => z.ratio) },
          ]}
        />
        <Range
          name="바깥쪽 틈"
          min={0}
          max={g.length - 1}
          value={k}
          onChange={K}
          format={(i) => String(g[i].outer)}
          unit="nm"
        />
        <Metrics
          items={[
            ["일정한 틈", f(uniform[k].ratio, 4)],
            ["둘레만 들뜸", f(g[k].ratio, 4)],
            ["가짜 이동", f((g[k].ratio - g[0].ratio) * calibrate, 1), "µm"],
          ]}
        />
        <p className="hint">
          두 광선은 중심에서 각각 4.580, 4.700 mm 떨어져 있습니다. 3 nm 산화막과 고정된 반지름 4.700 mm를
          가정했습니다. 가짜 이동은 틈이 없을 때 처음 11 µm에 해당하는 기울기를 연장해 본 값입니다. 큰
          변화로부터 거리를 재는 용도로는 쓸 수 없습니다.
        </p>
      </div>
    </>
  );
}
