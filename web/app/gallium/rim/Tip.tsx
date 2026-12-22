"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, short, f, inks, num, pct } from "../charts";
import { inspect, travel, exponent, slides } from "./model";

export function Tip() {
  const [a, angle] = useState(121.5),
    [k, glass] = useState(4.6),
    [n, pick] = useState(10);
  const g = ((180 - a) * Math.PI) / 180;
  const l = exponent(a, k);
  const x = 148 + 148 * Math.cos(g),
    y = 168 - 148 * Math.sin(g);
  return (
    <div className={s.plot}>
      <h3>같은 양의 전하를 가장자리로 옮기면</h3>
      <div className={p.two}>
        <svg
          viewBox="0 0 360 248"
          role="img"
          className={p.drawing}
          aria-label="세 물질이 만나는 곳과 유리 위 전하의 거리"
        >
          <path d="M0 168H360V242H0Z" fill="#20566a" />
          <path d={`M0 168H148L${x} ${y}H0Z`} fill="#414e5b" />
          <path d={`M0 168H148L${x} ${y}M148 168H358`} stroke="#a6c0d1" fill="none" />
          <path
            d={`M105 168A43 43 0 0 1 ${148 + 43 * Math.cos(g)} ${168 - 43 * Math.sin(g)}`}
            fill="none"
            stroke={inks[1]}
            strokeWidth="2"
          />
          <text x="24" y="145">
            금속
          </text>
          <text x="278" y="100">
            기체
          </text>
          <text x="24" y="216">
            유리
          </text>
          <text x="78" y="110">
            {f(a, 1)}°
          </text>
          <g fill={inks[0]}>
            <circle cx="148" cy="168" r="3" />
            <circle cx={148 + 180 / n} cy="168" r="5" />
            <circle cx="328" cy="168" r="3" />
          </g>
          <path
            d={`M148 174V219M328 177V219M148 210H328M${148 + 180 / n} 177V202`}
            stroke={inks[0]}
            fill="none"
          />
          <text x="230" y="235" textAnchor="middle">
            기준 거리
          </text>
        </svg>
        <div>
          <Range name="금속 안쪽 각도" min={90} max={160} step={0.5} value={a} onChange={angle} unit="°" />
          <Range name="유리 상대유전율" min={2} max={10} step={0.1} value={k} onChange={glass} />
          <Range
            name="접촉선까지의 거리"
            min={1}
            max={40}
            value={n}
            onChange={pick}
            format={(i) => "기준의 1/" + i}
          />
        </div>
      </div>
      <Metrics
        items={[
          ["감도의 지수", f(l, 4)],
          ["한 점의 감도", pct(n ** -l)],
          ["띠까지 좁아지면", pct(n ** (-l - 1), 2)],
        ]}
      />
      <p className={s.quiet}>
        주황점은 전하 한 묶음입니다. 모서리 바로 옆에서 한 묶음을 옮기는 경우와, 밀도가 같은 띠 전체의 폭까지
        함께 줄이는 경우를 따로 계산했습니다. 그림의 거리는 상대값입니다.
      </p>
    </div>
  );
}

export function Signal() {
  const [mask, choose] = useState("sheet"),
    [at, step] = useState(6),
    [v, speed] = useState(50);
  const { t, rows } = inspect(mask),
    r = rows[at];
  const sets = [0, 7, 10, 12].map((x) => inspect(mask, x).rows[at]);
  const bands = [
    ["유리에 남은 전하", r.free],
    ["고정 전위에서 바깥 전극 전체", r.external],
    ["떠 있는 금속에서 전극 묶음", r.best],
    ["기준 원판으로 보정한 고리", r.ring],
  ] as const;
  return (
    <div className={s.plot}>
      <h3>이상적인 가장자리와 실제 폭의 고리 비교</h3>
      <div className={s.panes}>
        <Choice name="전극을 놓을 위치" value={mask} onChange={choose} options={slides} />
        <Range name="판 속도 환산" value={v} onChange={speed} min={5} max={50} step={5} unit="mm/s" />
      </div>
      <Range
        name="처음의 37%가 될 때까지 움직인 거리"
        value={at}
        onChange={step}
        min={0}
        max={travel.length - 1}
        format={(i) => travel[i] + " µm"}
      />
      <p className={s.quiet}>
        판을 {f(t.h)} mm까지 벌렸을 때입니다. 처음에 닿은 반지름 {f(t.r0, 3)} mm, 지금 반지름 {f(t.r1, 3)} mm,
        아래 고리 {f(t.mask[3])}~{f(t.mask[4])} mm입니다. 현재 기울기로 환산한 접촉선 속도는{" "}
        {f(v * t.speed, 1)} mm/s이고, 시간은 {short(r.travel / v)} ms입니다.
      </p>
      <div className={p.two}>
        <div className={p.result}>
          <strong>계산한 신호</strong>
          <output>{short(r.ring)} pC</output>
          <span>아래 면만 −6 µC/m²로 시작</span>
        </div>
        <div className={p.result} data-side="1">
          <strong>모서리 근사</strong>
          <output>{short(r.approximate)} pC</output>
          <span>근사값의 상대 차이 {pct((r.approximate - r.ring) / r.ring)}</span>
        </div>
      </div>
      <Grid
        heads={["비교하는 범위", "크기 (pC)", "남은 양 대비"]}
        rows={bands.map(([key, y]) => [key, short(y), pct(y / r.free, 2)])}
      />
      <Trace
        x={travel.map((v) => Math.log10(v))}
        series={[
          { name: "보정 고리", values: rows.map((x) => x.ring) },
          { name: "모서리 근사", values: rows.map((x) => x.approximate) },
        ]}
        label="판 이동 거리와 센서 신호의 로그 관계"
        logarithm
        floor={1e-6}
        marker={at}
        cursor={step}
        ticks={[-1, 0, 1, 2, 3]}
        unit="pC"
        dots
      />
      <p className={s.quiet}>
        가로와 세로 모두 한 단계에 10배씩 커지는 눈금입니다. 가로의 −1, 0, 1, 2, 3은 0.1, 1, 10, 100, 1,000
        µm입니다. 가로 위치를 바꾸면 위 표도 바뀝니다.
      </p>
      <details>
        <summary>같은 조건을 계산점 크기 네 가지로 풀면</summary>
        <Grid
          heads={["세분 횟수", "첫 구간 (µm)", "삼각형 수", "감도 지수", "신호 (pC)"]}
          rows={sets.map((z) => [
            z.depth,
            short(z.first_um),
            num(z.cells),
            z.fit === null ? "점 부족" : f(z.fit, 4),
            short(z.ring),
          ])}
        />
        <p>
          접촉선에서 0.04~0.20 µm 구간의 전기장 계산으로 감도 지수를 맞춥니다. 계산 격자의 각도{" "}
          {f(t.angle, 3)}°에서 예상한 지수는 {f(t.exp, 5)}, 지정한 121.5°에서는 {f(r.ideal, 5)}입니다. 이
          거리는 수식에 맞게 계산되는지 확인하는 범위입니다. 산화막 두께와 유리의 거칠기는 이 좁은 영역의 실제
          결과를 바꿀 수 있습니다.
        </p>
      </details>
    </div>
  );
}
