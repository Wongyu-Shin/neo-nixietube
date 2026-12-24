"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Switch, Plot, f, warm, cool, purple, pale } from "../tilt/Chart";
import { rad, ball, copies, sweep, contact, D, E, P } from "./geometry";
import stripes from "./stripes.json";
import touch from "./touch.json";
import spec from "./aperture.json";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";

const title = ["오른쪽 위", "왼쪽", "오른쪽 아래"];
const chord = [
  [0, 1],
  [2, 5],
  [3, 4],
];
const unit = (d: number) => f(d, 2);

function Rings({
  x,
  z,
  d,
  p,
  theta,
  scores,
  index = false,
}: {
  x: number;
  z: number;
  d: number;
  p: number;
  theta: number;
  scores?: number[];
  index?: boolean;
}) {
  const r = 17.6;
  const pos = copies(x, z).map((q) => q.map((t) => +t.toFixed(7)));
  const rot = theta * rad;
  const xx = +(142 + r * E * Math.sin(rot)).toFixed(6),
    yy = +(174 - r * (p + E * Math.cos(rot))).toFixed(6);
  return (
    <svg
      className={b.diagram}
      viewBox="0 0 284 332"
      role="img"
      aria-label="위에 놓인 원과 거울에 비친 다섯 원의 위치"
    >
      <circle
        cx="142"
        cy="174"
        fill="none"
        stroke="#30465a"
        strokeDasharray="3 5"
        r={f(r * Math.hypot(x, z), 6)}
      />
      {[0, 60, 120].map((i) => (
        <path key={i} d="M7 174H277" stroke="#243541" transform={"rotate(" + i + " 142 174)"} />
      ))}
      {!scores && (
        <>
          <path
            d={`M142 ${174 - p * r}L${xx} ${yy}L${142 + pos[0][0] * r} ${174 - pos[0][1] * r}`}
            stroke={warm}
            strokeWidth="1.6"
            fill="none"
          />
          <circle cx={xx} cy={yy} r="3" fill={warm} />
          <circle cx={xx} cy={yy} r={r / 0.3} fill="#83cdd008" stroke="#4f848c" />
          <circle cx="142" cy={174 - p * r} r="3" fill={pale} />
        </>
      )}
      <path d="M69 47.56L142 174L215 47.56" stroke="#6b8399" strokeWidth="1.4" fill="none" />
      {pos.map(([a, h], j) => (
        <g key={j} transform={"translate(" + (142 + r * a) + " " + (174 - r * h) + ")"}>
          <circle
            r={(r * d) / 2}
            fill={j ? cool : warm}
            opacity={scores?.[j] ?? 0.23}
            stroke={j ? cool : warm}
          />
          <circle r={(r * d) / 2} fill="none" stroke={j ? cool : warm} strokeWidth="1.3" />
          {scores ? (
            <text
              textAnchor="middle"
              y="4"
              style={{ fontSize: 12, fill: scores[j] > 0.5 ? "#081c28" : pale }}
            >
              {f(100 * scores[j], 0)}
            </text>
          ) : (
            <circle r="1.7" fill={j ? cool : warm} />
          )}
        </g>
      ))}
      {!scores &&
        chord.map(([j, k], i) => {
          const a = pos[j],
            d = pos[k];
          const x = 142 + r * (a[0] + d[0]) * 0.5,
            z = 174 - r * (a[1] + d[1]) * 0.5;
          return (
            <g key={j}>
              <line
                x1={142 + a[0] * r}
                y1={174 - a[1] * r}
                x2={142 + d[0] * r}
                y2={174 - d[1] * r}
                stroke={pale}
                strokeWidth=".9"
                strokeDasharray="3 2"
              />
              {index && (
                <text x={x + (x < 142 ? -39 : 38)} y={z + 5} data-bold="" textAnchor="middle">
                  {i + 1}
                </text>
              )}
            </g>
          );
        })}
      <circle cx="142" cy="174" r="2.6" fill={pale} />
      <path d="M17 303v6m0-3h35.2m0-3v6" stroke="#abb4bf" />
      <text x="60" y="310" data-small="">
        2 mm
      </text>
    </svg>
  );
}

export function Meeting() {
  const [theta, turn] = useState(30),
    [lag, hold] = useState(0),
    [diameter, size] = useState(100),
    [p, height] = useState(P);
  const d = (diameter / 100) * D;
  const { x, z, phase, q } = ball(theta, lag, p);
  const ideal = contact(lag, d, p);
  const goal = ideal === null || ideal > 60;
  return (
    <div className={s.lab} data-bowl="meeting">
      <div className={s.head}>
        <b>손잡이와 방울을 따로 움직이기</b>
        <span>첫 회전 · 원으로 단순화</span>
      </div>
      <Switch<string>
        name="표면에 붙어 있는 구간"
        value={String(lag)}
        options={{ 0: "곧장 내려감", 15: "15°", "17.4": "17.4°", 25: "25°", 60: "계속 붙음" }}
        change={(n) => hold(+n)}
      />
      <div className={b.aim}>
        <Rings x={x} z={z} d={d} p={p} theta={theta} />
        <div>
          <Range
            name="처음 돌리는 각도"
            min={0}
            max={60}
            step={0.25}
            value={theta}
            onChange={turn}
            unit="°"
          />
          <Range
            name="최대로 따라가는 각도"
            min={0}
            max={60}
            step={0.1}
            value={lag}
            onChange={hold}
            unit="°"
          />
          <Range
            name="원 지름"
            min={90}
            max={110}
            step={1}
            value={diameter}
            onChange={size}
            format={(n) => f((n * D) / 100, 3)}
            unit="mm"
          />
          <Range
            name="회전축의 높이"
            min={4.1}
            max={4.5}
            step={0.01}
            value={p}
            onChange={height}
            format={unit}
            unit="mm"
          />
          <div className={b.band}>
            <button
              disabled={goal}
              onClick={() => {
                if (ideal !== null) turn(Math.round(ideal * 4) / 4);
              }}
            >
              닿는 곳으로
            </button>
            <button
              onClick={() => {
                turn(30);
                hold(0);
                size(100);
                height(P);
              }}
            >
              기준값
            </button>
          </div>
        </div>
      </div>
      <Metrics
        items={[
          ["벽을 따라간 각도", f(phase, 2), "°"],
          ["중심 사이", f(Math.abs(q), 3), "mm"],
          ["처음 닿는 각도", goal ? "60° 안에 없음" : f(ideal!, 2), goal ? "" : "°"],
        ]}
      />
      <p className={q > 0 ? u.read : u.warn}>
        {q <= 0
          ? "접근하던 두 상의 중심이 서로 자리를 바꿨습니다. 어느 쪽이 원본인지 이 그림만으로는 정할 수 없습니다."
          : q <= d
            ? "위에서 본 두 원은 " +
              f(d - q, 3) +
              " mm만큼 겹칩니다. 실제 관에서 같은 폭이 보이는지 아래에서 비교하세요."
            : "두 원 가장자리 사이의 빈틈은 " + f(q - d, 3) + " mm입니다."}{" "}
        꼭짓점 위에서 돌기 시작한 원본이 오른쪽으로 {f(x, 3)} mm, 높이 {f(z, 3)} mm에 있습니다.
      </p>
      <p className={s.note}>
        주황색 점은 둥근 홈의 중심, 흰 점은 손잡이의 축입니다. 색이 다른 원 다섯 개는 거울에 비친 상입니다. 원
        지름만 바꾸는 조작은 영상 크기의 오차를 보기 위한 것입니다. 실제 방울이 커지면 중심 높이도 달라집니다.
      </p>
    </div>
  );
}

const profiles = ["paper", "metal"] as const;
const where = {
  main: "기본 위치",
  left: "왼쪽 2.8 mm",
  shifted: "오른쪽 2.8 mm",
  seam: "이음매 0.30 mm",
  far: "거리 370 mm",
};
export function Chord() {
  const [id, choose] = useState("0"),
    [slot, at] = useState(28),
    [cfg, eye] = useState("main");
  const row = stripes.demo[+id];
  const n = Math.min(slot, row.steps.length - 1),
    t = row.steps[n];
  const { x, z } = ball(t.theta, row.lag);
  const other = touch.cases.find((q) => q.case === cfg && q.lag === row.lag)!;
  return (
    <div className={s.lab} data-bowl="stripes">
      <div className={s.head}>
        <b>세 쌍의 중심을 잇는 광선</b>
        <span>각 선분을 {stripes.n}칸으로 나눔</span>
      </div>
      <Switch<string>
        name="끌려가는 한계"
        options={{ 0: "0°", 1: "15°", 2: "17.4°", 3: "25°" }}
        value={id}
        change={(k) => {
          choose(k);
          at(k === "2" ? 32 : 28);
        }}
      />
      <div className={b.aim}>
        <Rings x={x} z={z} d={D} p={P} theta={t.theta} index />
        <div>
          <Range
            name="세 쌍 사이를 보는 각도"
            value={n}
            min={0}
            max={row.steps.length - 1}
            onChange={at}
            format={(q) => f(row.steps[q].theta, 2)}
            unit="°"
          />
          <div className={b.band}>
            {[
              ["종이", row.paper],
              ["금속", row.metal],
            ].map(([k, a]) => (
              <button key={k} onClick={() => at(row.steps.findIndex((o) => o.theta === a))}>
                {k} {a}°
              </button>
            ))}
          </div>
          <p className={s.note}>
            번호와 흰 점선이 아래 막대에 해당합니다. 그림은 중심과 같은 부피의 원만 표시합니다. 각 막대는 현재
            거리 {f(t.spacing, 3)} mm를 같은 너비로 늘려 보여 줍니다.
          </p>
        </div>
      </div>
      {profiles.map((key) => (
        <div key={key}>
          <div className={b.badge}>
            <span>{key === "paper" ? "인쇄한 검은 원" : "창 안에 놓인 방울"}</span>
            <strong>{t[key].all ? "세 쌍 모두 30 µm 이내" : "빈틈 또는 가림"}</strong>
          </div>
          <div className={b.list}>
            {t[key].parts.map((blocks, i) => (
              <div key={i}>
                <label>
                  {i + 1} {title[i]}
                </label>
                <span style={{ display: "flex", background: "#49596a" }}>
                  {blocks.map(([a, e, v]) => (
                    <i
                      key={a}
                      style={{
                        background: v === 1 ? (key === "metal" ? warm : cool) : v === 2 ? purple : "#2d4357",
                        width: ((e - a) / stripes.n) * 100 + "%",
                      }}
                    />
                  ))}
                </span>
                <b>{f(1000 * t[key].g[i], 0)} µm</b>
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className={s.note}>
        청록은 종이의 검은 점, 주황은 금속에 닿은 광선입니다. 짙은 바탕은 아무것도 만나지 않은 곳, 보라는
        모서리에 가린 곳입니다. 오른쪽은 물체에 닿지 못한 길이를 더한 값입니다.
      </p>
      <Metrics
        items={[
          ["이상적인 원", f(row.ideal), "°"],
          ["종이 표적", f(row.paper), "°"],
          ["실제 윤곽으로 만든 입체", f(row.metal), "°"],
        ]}
      />
      <p className={u.rule}>
        위 값은 기본 위치에서 세 막대가 모두 처음 기준을 만족한 각도입니다. 아래에서 관찰 조건을 바꿔 금속
        윤곽 결과만 다시 비교합니다. 아래 표본은 256칸을 씁니다.
      </p>
      <Switch<string> name="눈 위치와 모서리" options={where} value={cfg} change={eye} />
      <Metrics items={other.pairs.map((a, i) => [title[i], f(a), "°"])} />
      <p className={u.read}>
        세 쌍이 한꺼번에 기준을 만족하는 첫 회전은 {f(other.threshold)}°입니다. 각 쌍이 먼저 닿아도 손잡이를
        더 돌리면 다시 벌어지거나 끝점이 가려질 수 있습니다.
      </p>
    </div>
  );
}

const conditions = {
  reference: "설계값",
  center: "정중앙",
  left: "왼쪽 2.8",
  right: "오른쪽 2.8",
  far: "거리 370",
  close: "거리 186",
  high: "높이 16",
  low: "높이 6",
  seam: "손실 0.30",
  thin: "손실 0.025",
  short: "길이 125",
  wider: "폭 30",
  longerGap: "간격 10",
};
export function Aperture() {
  const [theta, turn] = useState(3),
    [test, choose] = useState("reference");
  const series = spec.points.filter((t) => t.setting === test);
  const shown = series[theta],
    { x, z } = ball(shown.deg, 0);
  return (
    <div className={s.lab} data-bowl="aperture">
      <div className={s.head}>
        <b>같은 부분이 얼마나 보일까</b>
        <span>반지름 0.80 mm · 단위 mm</span>
      </div>
      <Switch<string> name="관과 눈의 조건" options={conditions} value={test} change={choose} />
      <div className={b.aim}>
        <Rings x={x} z={z} d={1.6} p={P} theta={shown.deg} scores={shown.profile} />
        <div>
          <Range
            name="가림을 검사할 각도"
            min={0}
            max={6}
            value={theta}
            format={(q) => String(series[q].deg)}
            unit="°"
            onChange={turn}
          />
          <p className={s.note}>
            숫자는 보이는 비율입니다. 방향마다 원판의 같은 2,048점을 봤습니다. 검은 틈, 다른 지점에 도달한 빛,
            내부 벽에 걸린 빛을 모두 뺍니다.
          </p>
        </div>
      </div>
      <Metrics
        items={[
          ["가장 덜 보이는 방향", f(100 * shown.minimum, 1), "%"],
          ["여섯 방향 평균", f(100 * shown.mean, 1), "%"],
          ["모서리와 차광판에 가림", f(100 * shown.obstructed, 1), "%"],
        ]}
      />
      <Plot
        lines={[
          ["가장 작은 비율", warm, series.map((v) => 100 * v.minimum)],
          ["평균", cool, series.map((v) => 100 * v.mean)],
        ]}
        x={series.map((v) => v.deg)}
        title="첫 회전에서 중력 방향을 바로 찾는 방울"
        unit="%"
        range={[0, 100]}
        index={theta}
        markers
      />
    </div>
  );
}
export function Loop() {
  const [lag, change] = useState(17.4),
    [i, at] = useState(120);
  const data = sweep(lag),
    saw = data[i];
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>돌아올 때도 같은 곳에 있을까</b>
        <span>0° → 60° → −60° → 0°</span>
      </div>
      <Range
        name="방향을 바꿀 때의 한계"
        min={0}
        max={35}
        step={0.1}
        value={lag}
        onChange={change}
        unit="°"
      />
      <Plot
        lines={[
          ["손잡이", warm, data.map((v) => v.theta)],
          ["벽과 같이 간 각도", cool, data.map((v) => v.phase)],
        ]}
        unit="°"
        title="1°씩 움직인 순서"
        index={i}
        domain={["출발", "복귀"]}
      />
      <Plot
        lines={[["방울 중심의 좌우 위치", pale, data.map((v) => v.x)]]}
        unit="mm"
        title="방향을 바꾼 뒤에도 중앙에서 벗어날 수 있습니다."
        index={i}
      />
      <Range name="돌렸다 돌아오는 순서" min={0} max={240} step={1} value={i} onChange={at} />
      <Metrics
        items={[
          ["손잡이", saw.theta, "°"],
          ["방울 방향", f(saw.phase, 1), "°"],
          ["가로 위치", f(saw.x, 3), "mm"],
        ]}
      />
    </div>
  );
}
