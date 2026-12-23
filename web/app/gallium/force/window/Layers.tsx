"use client";
import { useState } from "react";
import { Choice, Range, Metrics } from "../../../study/Controls";
import { Trace } from "../../charts";
import { Grid } from "../../../lab/ui";
import { small, z } from "../model";
import { geometry } from "../decision";
import sample from "../head-cell.json";
import edge from "../head-edge.json";
import v from "../../orbit/drum.module.css";
import c from "../force.module.css";

const list = (v: number[]) => Object.fromEntries(v.map((t) => [t, String(t)]));
export function Cell() {
  const [delta, set] = useState(1),
    [radius, pick] = useState("10"),
    [bar, change] = useState("0"),
    [stress, pull] = useState("0.5");
  const a = sample.rows.filter((k) => k.r === +radius && k.change === +bar);
  const piston = a.filter((r) => r.stress === +stress),
    fixed = a.filter((r) => r.stress === null),
    i = 4 * (delta + 2);
  const s = piston[i],
    f = fixed[i];
  const limit = sample.limits.find((r) => r.r === +radius && r.stress === +stress)!;
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>빈 기체실을 밀봉한 뒤 온도가 바뀐다면</h3>
      <div className={c.controls}>
        <Range name="전체 온도 변화" min={-2} max={2} step={0.25} unit="°C" value={delta} onChange={set} />
        <Choice
          name="대기압 변화 (Pa)"
          value={bar}
          onChange={change}
          options={{ "-200": "−200", 0: "0", 200: "+200" }}
        />
        <Choice name="창을 받치는 구멍 반경 (mm)" value={radius} onChange={pick} options={list([8, 9, 10, 11, 12])} />
        <Choice name="보상막 초기 응력 (MPa)" value={stress} onChange={pull} options={list([0, 0.5, 2, 5])} />
      </div>
      <Trace
        label="온도 변화에 따른 유리 중앙의 이동"
        unit="°C"
        baseline={0}
        marker={i}
        cursor={(j) => set(j / 4 - 2)}
        x={piston.map((r) => r.T)}
        series={[
          { name: "고정 뒷벽 · 유리 이동 (µm)", values: fixed.map((r) => r.glass) },
          { name: "보상막 · 유리 이동 (µm)", values: piston.map((r) => r.glass) },
        ]}
      />
      <Grid
        heads={["비교", "고정 뒷벽", "뒤쪽에 보상막"]}
        rows={[
          ["밀봉 부피", z(f.initial / 1000, 3) + " mL", z(s.initial / 1000, 3) + " mL"],
          ["안팎 압력차", z(f.pressure, 2) + " Pa", z(s.pressure, 2) + " Pa"],
          ["앞 유리 중앙", z(f.glass, 4) + " µm", z(s.glass, 4) + " µm"],
          ["뒤 보강판", "0 µm", z(s.piston, 3) + " µm"],
          ["깊이 변화 상한 추정", z(f.depth_error, 3) + " µm", z(s.depth_error, 3) + " µm"],
        ]}
      />
      <p className={v.note} data-bad={Math.abs(s.glass) > 0.25 || s.depth_error > 40}>
        {Math.abs(s.glass) > 0.25 || s.depth_error > 40
          ? "보상막을 사용해도 온도와 압력에 배정한 오차를 넘습니다."
          : "보상막을 사용하면 이 계산에서는 오차 예산 안입니다."}{" "}
        유리 0.25 µm, 안쪽 깊이 40 µm를 배정했습니다. 대기압이 일정할 때 이 조합의 온도 범위는 약 −{z(limit.lower)} ~ +
        {z(limit.upper)}°C입니다. 막과 외곽의 온도가 같다고 두었습니다.
      </p>
    </div>
  );
}
export function Tension() {
  const [i, set] = useState(4);
  const p = sample.stress[i];
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>금속막만 더 빨리 데워지면</h3>
      <Range
        name="보상막과 테두리의 온도차"
        min={0}
        max={sample.stress.length - 1}
        value={i}
        onChange={set}
        format={(x) => z(sample.stress[x].delta)}
        unit="°C"
      />
      <Metrics
        items={[
          ["초기 응력", "0.500", "MPa"],
          ["변화 후", z(p.stress, 3), "MPa"],
          ["유리 중앙", p.glass === null ? "다시 확인" : z(p.glass, 4), p.glass === null ? "" : "µm"],
        ]}
      />
      <p className={v.note} data-bad={p.glass === null}>
        {p.glass === null
          ? "당겨 둔 막이 압축 영역에 들어갑니다. 주름과 변형을 확인하기 전까지 판정을 보류합니다."
          : "전체 기체가 1°C 더 따뜻해졌을 때의 예입니다. 막 자체와 테두리의 온도차가 바뀌면 막의 강성도 달라집니다."}
      </p>
      <div className="picks">
        <button onClick={() => set(4)}>같은 온도</button>
        <button onClick={() => set(6)}>+0.10°C</button>
        <button onClick={() => set(7)}>+0.11°C</button>
      </div>
    </div>
  );
}
export function Rims() {
  const [near, set] = useState("65"),
    [far, pick] = useState("300"),
    [offset, change] = useState("50");
  const a = geometry(+near, +far, +offset);
  const margin = 13 - 12 - 2 * a.offset;
  const stages = [
    ["평평한 무한 층과 측정 반경 8 mm", z(a.original, 5)],
    ["지지벽·바닥 깊이와 보장 반경을 반영", z(a.ratio, 5)],
    ["공기와 통하는 유리 끝까지 반영", z(a.ceiling, 5)],
  ];
  return (
    <div className={v.lab + " " + c.panel}>
      <h3>유리 가장자리의 여백이 중요한 이유</h3>
      <div className={c.controls}>
        <Choice name="가까운 앞 틈 (µm)" options={list([50, 65, 75, 85, 100])} value={near} onChange={set} />
        <Choice name="먼 앞 틈 (µm)" options={list([150, 200, 250, 300, 350, 400])} value={far} onChange={pick} />
        <Choice
          name="한쪽 반경 허용 폭 (µm)"
          options={list([0, 25, 50, 75, 100, 150, 200])}
          value={offset}
          onChange={change}
        />
      </div>
      <svg
        viewBox="0 0 610 284"
        width="100%"
        role="img"
        aria-label="반경 4 mm 안의 전하와 보강판, 지지벽, 감지막, 유리 끝이 겹치는 범위"
      >
        <g transform="translate(141 142)" strokeWidth={1.4}>
          {[
            [13 - a.offset, "#70def4"],
            [12 + a.offset, "#52616e"],
            [10 + a.offset, "#29364a"],
            [10 - a.offset, "#101a27"],
            [8 - a.offset, "#57767d"],
            [4, "#e99b56"],
          ].map(([r, t], i) => (
            <circle key={i} r={9.5 * +r} stroke={i === 0 ? "#adf1ff" : "#101827"} fill={String(t)} />
          ))}
          <g stroke="#703614" strokeWidth={4}>
            {[-2, -1, 0, 1, 2].map((k) => (
              <path d={"M" + k * 10 + " -26 v52"} key={k} />
            ))}
          </g>
        </g>
        {[
          [13 - a.offset, "#70def4", "유리 끝 안쪽"],
          [12 + a.offset, "#a1afbe", "휘는 영역 끝"],
          [10 + a.offset, "#93afe2", "지지면 시작"],
          [10 - a.offset, "#93afe2", "개방 반경 보장"],
          [8 - a.offset, "#7cc8d8", "감도 100%"],
          [4, "#ffbb80", "전하가 남는 곳"],
        ].map(([r, color, t], i) => (
          <g key={i} fill={String(color)} fontSize={19}>
            <circle cx={316} cy={34 + i * 43} r="5" />
            <text x={331} y={40 + i * 43}>
              {t}
            </text>
            <text x="598" y={40 + i * 43} textAnchor="end">
              {z(+r, 3)} mm
            </text>
          </g>
        ))}
      </svg>
      <Grid heads={["상한에 넣은 조건", "한 부호에서 가능한 힘 비율"]} rows={stages} />
      <Metrics
        items={[
          ["남는 바깥 여백", z(margin, 3), "mm"],
          ["먼 쪽 벽 손실 한계", z(a.wall * 100, 2), "%"],
          ["열린 끝이 더한 비율", small(a.increment, 5)],
        ]}
      />
      <p className={v.note} data-bad={a.increment > 0.05}>
        반경 오차는 각 외곽의 제작 편차와 중심 정렬을 합친 값입니다. 여백이 줄면 계산으로 배제하지 못하는 경우가
        늘어납니다. 상한이 커졌다고 실제 힘이 그만큼 커진다는 뜻은 아닙니다.
      </p>
      <div className="picks">
        <button
          onClick={() => {
            set("65");
            pick("300");
            change("50");
          }}
        >
          도면과 50 µm 여유
        </button>
        <button onClick={() => change("200")}>각 200 µm씩 벗어나면</button>
      </div>
    </div>
  );
}
export function EdgeCheck() {
  return (
    <Grid
      heads={["지지벽 반경", "유리 반경", "지지벽까지", "열린 끝 포함"]}
      rows={edge.tests
        .filter((r) => !r.weighted)
        .map((r) => [r.clear + " mm", r.B + " mm", z(r.ratio, 4), z(r.ceiling, 4)])}
    />
  );
}
