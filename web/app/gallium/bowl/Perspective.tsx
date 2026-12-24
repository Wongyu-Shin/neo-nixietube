"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Switch, f } from "../tilt/Chart";
import { ball, copies } from "./geometry";
import { invert } from "./centres";
import { align } from "./rectify";
import tags from "./anchor.json";
import reading from "./centres.json";
import data from "./clear.json";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";
export function Perspective() {
  const [move, x] = useState(0.2),
    [slope, tilt] = useState(0.04),
    [ratio, change] = useState(0.74),
    [lag, set] = useState(17.4);
  const { x: cx, z: cy } = ball(30, lag);
  const render = (x: number, y: number) =>
    copies(x + move, y).map(([a, d]) => {
      const q = 1 + slope * a - 0.023 * d;
      return { x: 155 + (17 * a) / q, y: 154 - (17 * d * ratio) / q };
    });
  const centers = render(cx, cy),
    fid = tags.controls.map(([x, y]) => render(x, y));
  const qs = invert(centers, 30, 0.5);
  const corrected = align(centers, fid, 30);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>표적을 0.2 mm 밀면</b>
        <span>기하 계산 · 손잡이 30°</span>
      </div>
      <div className={b.aim}>
        <svg viewBox="0 0 310 300" role="img" aria-label="기울어진 여섯 교점과 색점">
          <rect x="8" y="8" width="294" height="284" fill="#e9ebe8" rx="6" />
          {centers.map((point, i) => (
            <g key={i}>
              <polygon
                fill="#24566f0a"
                stroke="#5f7185"
                strokeWidth=".75"
                points={[0, 1, 3, 2].map((j) => fid[j][i].x + "," + fid[j][i].y).join(" ")}
              />
              {fid.map((a, j) => (
                <circle key={j} cx={a[i].x} cy={a[i].y} r="2.3" fill={tags.colors[j]} />
              ))}
              <g transform={"translate(" + point.x + " " + point.y + ")"}>
                <path stroke="#174eb7" strokeWidth="2.3" d="M-4-4l8 8m0-8l-8 8" />
              </g>
            </g>
          ))}
        </svg>
        <div>
          <Range
            name="인쇄물 가로 이동"
            value={move}
            min={-0.2}
            max={0.2}
            step={0.01}
            format={(a) => f(a, 2)}
            unit="mm"
            onChange={x}
          />
          <Range
            name="사진의 가로 원근 계수"
            value={slope}
            min={-0.04}
            max={0.04}
            step={0.001}
            unit="mm⁻¹"
            format={(a) => f(a, 3)}
            onChange={tilt}
          />
          <Range name="세로 축소율" value={ratio} min={0.7} max={1} step={0.01} onChange={change} />
          <Range name="벽을 따라간 각도" value={lag} min={0} max={30} step={0.1} unit="°" onChange={set} />
        </div>
      </div>
      <Metrics
        items={[
          ["사진 속 거리만", f(qs.direct, 2), "°"],
          ["삼각형 면적비", f(qs.estimate, 2), "°"],
          ["네 색점으로 보정", f(corrected.medianAngle, 2), "°"],
        ]}
      />
      <p className={u.soft}>
        정확한 좌표값을 썼습니다. 가로 이동은 여섯 상을 만들기 전 표적에 적용합니다. 가로 원근과 세로 축소는
        여섯 상 전체에 적용합니다. 회색 선은 네 기준점을 연결한 표시입니다.
      </p>
    </div>
  );
}
export function Monte() {
  const [ppm, size] = useState("15"),
    [err, set] = useState("0.5"),
    [phase, turn] = useState("17.4");
  const item = tags.rows.find(
    (a) => a.ppm === Number(ppm) && a.click === Number(err) && a.beta === Number(phase),
  )!;
  const bare = reading.errors.find((a) => a.theta === 30 && a.beta === 17.4 && a.pixels === 1)!;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>사진에서 점을 조금씩 잘못 읽으면</b>
        <span>손잡이 30° · 조건마다 {item.n.toLocaleString("ko-KR")}회</span>
      </div>
      <Switch<string>
        name="촬영 해상도"
        options={{ 15: "15 px/mm", 30: "30 px/mm", 49: "49 px/mm" }}
        value={ppm}
        change={size}
      />
      <Switch<string>
        name="가상 위치 오차"
        options={{ 0: "오차 없음", "0.25": "0.25 px", "0.5": "0.5 px", 1: "1 px" }}
        value={err}
        change={set}
      />
      <Switch<string>
        name="가상 시편"
        options={{ 0: "즉시 이동", "17.4": "17.4°까지 따라감", 30: "완전히 붙음" }}
        value={phase}
        change={turn}
      />
      <Metrics
        items={[
          ["한 방향의 오차", f(item.one, 3), "°"],
          ["여섯 방향 중앙값", f(item.p95, 3), "°"],
          ["여섯 방향의 폭", f(item.spread, 3), "°"],
        ]}
      />
      <p className={u.soft}>
        각 수치는 결과를 작은 쪽부터 나열해 95% 지점에서 읽었습니다. 첫 두 칸은 실제로 설정한 값과 차이의
        절댓값이고, 마지막 칸은 여섯 추정값 중 최댓값에서 최솟값을 뺀 값입니다.
      </p>
      <p className={u.rule}>
        색점을 사용하지 않는 별도 시험에서는 위치가 정확한 표적을 쓰고 촬영 방향과 크기를 크게 바꿨습니다. 30°
        중 17.4°를 따라가는 조건, 최대 1 px 오차, {bare.n.toLocaleString("ko-KR")}회에서 단순 길이는{" "}
        {f(bare.direct)}°, 면적비는 {f(bare.p95)}°였습니다. 오차 분포를 몰라도 성립하는 보수적 구간의 폭은
        같은 순번에서 {f(bare.width)}°였습니다.
      </p>
    </div>
  );
}
export function Capacity() {
  const [xy, v] = useState("1.5"),
    [t, margin] = useState(0.3),
    [d, dist] = useState("208"),
    [g, space] = useState("2");
  const r = data.cases.find((q) => q.xy === +xy && q.trim === t && q.d === +d && q.gap === +g)!;
  const cap = [
    [r.near, "입구"],
    [r.exit, "출구"],
    [r.edge, "이음매"],
    [r.sector, "구역 경계"],
  ] as const;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>어느 구멍이 먼저 가릴까</b>
        <span>정면에서 오른쪽 6.75 · 위 19 mm</span>
      </div>
      <Switch<string>
        name="종이까지 빈틈"
        value={g}
        options={{ 2: "2 mm", 3: "3 mm", 6: "6 mm" }}
        change={space}
      />
      <Switch<string>
        name="표적까지 거리"
        value={d}
        options={{ 205: "205 mm", 208: "208 mm", 210: "210 mm", 215: "215 mm" }}
        change={dist}
      />
      <Switch<string>
        name="렌즈 위치 오차"
        value={xy}
        options={{ 1: "가로·세로 ±1 mm", "1.5": "±1.5 mm" }}
        change={v}
      />
      <Switch<string>
        name="가장자리 손실"
        value={String(t)}
        options={Object.fromEntries(
          [0.08, 0.15, 0.2, 0.25, 0.3, 0.35].map((q) => [q, "끝 " + f(q, 2) + " mm"]),
        )}
        change={(n) => margin(+n)}
      />
      <div className={b.list}>
        {cap.map(([value, k]) => (
          <div key={k}>
            <label>{k}</label>
            <span>
              <i
                style={{
                  width: Math.max(0, Math.min(100, 100 * value)) + "%",
                  background: value < 0.65 ? "#f3aa69" : "#84daca",
                }}
              />
            </span>
            <b>{f(value, 3)}</b>
          </div>
        ))}
      </div>
      <p className={r.r >= 0.65 ? u.read : u.warn}>
        가려지지 않는다고 계산할 수 있는 반지름은 {f(Math.max(0, r.r), 3)} mm입니다.{" "}
        {r.r >= 0.65
          ? "설계 기준 0.65 mm를 넘습니다."
          : "기준 0.65 mm를 보장할 수 없습니다. 모든 점이 가려진다는 뜻은 아닙니다."}
      </p>
      <p className={s.note}>
        막대 한 칸은 1 mm입니다. 표시값이 음수이면 일부 조건에서는 중심조차 가릴 수 있습니다. 구간 전체에서
        통하는 보수적인 최솟값을 택합니다. 여기서는 가로로 밀리지 않은 파란 표적을 계산합니다.
      </p>
    </div>
  );
}
