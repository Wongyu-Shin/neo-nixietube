"use client";
import { useState, useId } from "react";
import { Choice, Range, Metrics } from "../../study/Controls";
import {
  cases,
  conditions,
  duration,
  F,
  filmArea,
  levels,
  outline,
  stiffAt,
  times,
  type Surface,
} from "./model";
import v from "../orbit/drum.module.css";

const blue = "#68ded7",
  orange = "#ffac66",
  silver = "#bbcde5",
  faint = "#31404c";
const coords = (x: number, y: number) => F(x, 2) + "," + F(y, 2);
const unit = (n: number) => n + " µm";
const transform = (n: number) => Math.log10(Math.max(0.01, n));

function Window({ p, d, li }: { p: Surface; d: number; li: number }) {
  const id = useId().replaceAll(":", "");
  const fac = 159 / d,
    rx = 84 / (d / 2);
  const form = outline(p)
    .map(([r, h]) => coords(113 + fac * r, 203 - fac * h))
    .join(" ");
  const bands = p.bands[li];
  const [outer] = p.lower[p.lower.length - 1];
  return (
    <svg
      viewBox="0 0 430 252"
      className={v.diagram}
      role="img"
      aria-label="방울의 실제 비율과 바닥에서 본 얇은 고리"
    >
      <defs>
        <linearGradient id={id} x2="15%" y2="100%">
          {["#91abc5", "#f7fbff", "#718398", "#2a3543", "#576879", "#f3f5fa", "#3e515a"].map((q, i) => (
            <stop key={i} stopColor={q} offset={i / 6} />
          ))}
        </linearGradient>
      </defs>
      <text x={113} y={22} textAnchor="middle" className={v.name}>
        옆면 · 같은 배율
      </text>
      <text x={321} y={22} textAnchor="middle" className={v.name}>
        밑면 · {unit(levels[li])} 이하
      </text>
      <rect x={12} y={203} width={202} height={11} fill="#416573" />
      <polyline points={form} stroke={silver} strokeWidth={1.15} fill={"url(#" + id + ")"} />
      <path d={"M" + (113 - (fac * d) / 2) + " 226v6h" + fac * d + "v-6"} stroke={silver} fill="none" />
      <text x="113" y={247} textAnchor="middle">
        {d} mm
      </text>
      <g transform="translate(321,125)">
        <circle r={84} fill="#101720" stroke={faint} strokeWidth="2" />
        <circle r={rx * outer} fill="#18343d" stroke={blue} strokeDasharray="4 4" />
        <path d="M-84 0H84M0-84V84" stroke="#586a79" opacity=".56" />
        {bands.map(([a, b], i) => (
          <circle key={i} r={((a + b) * rx) / 2} stroke={orange} strokeWidth={(b - a) * rx} fill="none" />
        ))}
        <circle cx={rx * p.r} r="3.8" fill="white" stroke="#132534" />
      </g>
      <text x="321" y={230} textAnchor="middle" className={v.gold}>
        {bands.length ? F(filmArea(p, li), 4) + " mm²" : "해당 영역 없음"}
      </text>
      <text x="321" y={246} textAnchor="middle" className={v.tiny}>
        흰 점은 최소 두께 위치
      </text>
    </svg>
  );
}

function Radial({ p, li }: { p: Surface; li: number }) {
  const [end] = p.lower[p.lower.length - 1];
  const X = (x: number) => 44 + (330 * x) / end;
  const Y = (h: number) => 235 - 40 * (2 + transform(h));
  const Z = (z: number) => 235 - (200 * z) / Math.max(1, p.peak);
  return (
    <svg
      className={v.diagram}
      viewBox="0 0 430 288"
      role="img"
      aria-label="유리 바닥에서 중심부터 바깥으로 이동할 때 두께와 오일 압력"
    >
      <text x={44} y={19} className={v.blue}>
        막 두께 µm
      </text>
      <text x={374} textAnchor="end" y={19} fill={silver}>
        압력 Pa
      </text>
      {[0.01, 0.1, 1, 10, 100, 1000].map((h, i) => (
        <g key={h}>
          <text x="37" y={Y(h) + 4} textAnchor="end">
            {h}
          </text>
          <path d={"M44 " + Y(h) + "H374"} stroke={faint} />
          <text x={381} y={Y(h) + 4}>
            {Math.round((p.peak * i) / 5)}
          </text>
        </g>
      ))}
      {p.bands[li].map(([a, b], i) => (
        <rect key={i} x={X(a)} y={35} width={X(b) - X(a)} height={200} fill={orange} opacity=".16" />
      ))}
      <polyline
        points={p.lower.map(([r, , z]) => coords(X(r), Z(z))).join(" ")}
        stroke="#becade"
        strokeWidth="2"
        strokeDasharray="4 4"
        fill="none"
      />
      <polyline
        points={p.lower.map(([r, h]) => coords(X(r), Y(h))).join(" ")}
        stroke={blue}
        strokeWidth="2.75"
        fill="none"
      />
      <path d={"M44 " + Y(levels[li]) + "H374"} stroke={orange} strokeDasharray="6 4" />
      <circle cx={X(p.r)} cy={Y(p.min)} r="4" fill={orange} stroke="#fff" />
      {[0, 0.25, 0.5, 0.75, 1].map((n) => (
        <text key={n} x={X(end * n)} y={254} textAnchor="middle">
          {F(end * n)}
        </text>
      ))}
      <text className={v.name} x="209" y="279" textAnchor="middle">
        중심에서 떨어진 거리 mm
      </text>
    </svg>
  );
}

function History({ id, ti, li }: { id: number; ti: number; li: number }) {
  const q = cases[id];
  const X = (t: number) => 47 + (359 * (2 + transform(t))) / 7,
    Y = (h: number) => 222 - 44 * (2 + Math.log10(Math.max(1e-5, h)));
  const pt = q.profiles[ti];
  const cross = q.threshold[li].time;
  const clip = useId().replaceAll(":", "");
  return (
    <svg
      className={v.diagram}
      viewBox="0 0 430 273"
      role="img"
      aria-label="경과 시간에 따라 달라지는 가운데와 가장자리의 두께, 단단한 구와 비교"
    >
      <defs>
        <clipPath id={clip}>
          <rect x="45" y="28" width="365" height="195" />
        </clipPath>
      </defs>
      <text x="47" y="20" className={v.name}>
        두께 µm
      </text>
      {[0.01, 0.1, 1, 10, 100].map((h) => (
        <g key={h}>
          <path d={"M47 " + Y(h) + "H406"} stroke={faint} />
          <text x={41} y={Y(h) + 4} textAnchor="end">
            {h}
          </text>
        </g>
      ))}
      {[0.01, 0.1, 1, 10, 60, 600, 3600, 28800].map((t) => (
        <g key={t}>
          <path d={"M" + X(t) + " 45V222"} stroke={faint} />
          <text x={X(t)} y={241} textAnchor="middle" className={v.tiny}>
            {duration(t)}
          </text>
        </g>
      ))}
      <path stroke={orange} d={"M47 " + Y(levels[li]) + "H406"} strokeDasharray="5 4" />
      <g clipPath={"url(#" + clip + ")"}>
        {[1, 2, 3].map((i) => (
          <polyline
            key={i}
            points={q.curve
              .slice(1)
              .map(([t, m, c]) => coords(X(t), Y(i === 1 ? m : i === 2 ? c : stiffAt(t, q))))
              .join(" ")}
            stroke={i === 1 ? blue : i === 2 ? silver : "#d89bdc"}
            fill="none"
            strokeWidth={i === 1 ? 3 : 2}
            strokeDasharray={i === 3 ? "5 4" : undefined}
          />
        ))}
      </g>
      <path d={"M" + X(pt.t) + " 35V222"} stroke="white" opacity={0.55} />
      <circle cx={X(pt.t)} cy={Y(pt.center)} r={4.3} fill={silver} stroke="#121a23" />
      <circle cx={X(pt.t)} cy={Y(pt.min)} r={3.6} fill={blue} stroke="#121a23" />
      {cross !== null && <circle cx={X(cross)} cy={Y(levels[li])} r={4.2} fill={orange} stroke="white" />}
      <text x={224} textAnchor="middle" y={264} className={v.name}>
        경과 시간 · 양쪽 축 모두 로그 눈금
      </text>
    </svg>
  );
}

export default function Profile() {
  const [id, choose] = useState(0),
    [li, select] = useState(3),
    [ti, move] = useState(12);
  const q = cases[id],
    p = q.profiles[ti],
    cut = q.threshold[li],
    small = p.min < 0.1;
  const ranges = p.bands[li].map(([a, b]) => [F(a, 3) + "~" + F(b, 3) + " mm", F((b - a) * 1000, 1) + " µm"]);
  return (
    <div className={v.lab}>
      <div className={v.pair}>
        <Choice
          name="시험할 방울"
          value={String(id)}
          options={Object.fromEntries(conditions.map((c, i) => [i, c]))}
          onChange={(v) => choose(+v)}
        />
        <Choice
          name="비교 두께"
          value={String(li)}
          options={Object.fromEntries(levels.map((x, i) => [i, unit(x)]))}
          onChange={(v) => select(+v)}
        />
      </div>
      <p className={v.caption}>
        {q.oil ? (q.oil === 10 ? "10,000 cSt 오일" : "1,000 cSt 오일") : "순수 글리세롤"} · {q.t}°C ·{" "}
        {F(q.mu)} Pa·s · 계면장력 {F(q.gamma)} N/m · {q.mobile ? "접선 응력 0" : "미끄럼 없음"} · 순하중{" "}
        {F(q.force * 1e3, 3)} mN
      </p>
      <Range
        name="정지 후 시간"
        min={0}
        max={times.length - 1}
        value={ti}
        onChange={move}
        format={(i) => duration(times[i])}
      />
      <div className="picks">
        {[0, 2, 6, 10, 12, 13].map((i) => (
          <button key={i} onClick={() => move(i)} aria-pressed={i === ti}>
            {duration(times[i])}
          </button>
        ))}
      </div>
      <Metrics
        items={[
          ["가운데", F(p.center, 2), "µm"],
          ["최소 두께", F(p.min, 3), "µm"],
          ["최소점 반경", F(p.r, 3), "mm"],
          ["높이", F(p.height, 3), "mm"],
        ]}
      />
      <div className={v.chart}>
        <Window p={p} d={q.d} li={li} />
      </div>
      <p className={v.note} data-bad={small} aria-live="polite">
        {ranges.length
          ? "주황색 영역은 " +
            ranges.map(([r, w]) => "중심에서 " + r + " 구간으로 폭은 " + w).join(", ") +
            "입니다."
          : "계산한 범위 전체가 비교 두께보다 두껍습니다."}
        {small
          ? " 0.1 µm 아래까지 식을 연장했습니다. 표면 힘이나 파열이 앞설 수 있습니다."
          : " 표시한 두께는 관측 기준입니다. 고체가 직접 닿는 시점은 따로 확인해야 합니다."}
      </p>
      <div className={v.chart}>
        <Radial p={p} li={li} />
      </div>
      <p className={v.caption}>
        청록색 선은 왼쪽 축의 두께입니다. 위로 한 칸 갈 때마다 10배입니다. 회색 점선은 오른쪽 축의 압력입니다.
        방울 밖의 같은 깊이를 0으로 둡니다. 점선의 세로 범위는 시점마다 바뀝니다.
      </p>
      <div className={v.legend}>
        {[
          [blue, "가장 얇은 곳"],
          [silver, "가운데"],
          ["#d89bdc", "단단한 구"],
          [orange, unit(levels[li])],
        ].map(([color, key]) => (
          <span key={key}>
            <i style={{ background: color }} />
            {key}
          </span>
        ))}
      </div>
      <div className={v.chart}>
        <History id={id} li={li} ti={ti} />
      </div>
      <Metrics
        items={[
          ["구가 도달할 때", duration(cut.fixed)],
          ["방울이 도달할 때", duration(cut.time)],
        ]}
      />
      <p className={v.caption}>
        첫 세로선은 0.01초입니다. 0초를 고르면 최초 상태를 맨 왼쪽에 표시합니다. 주황색 점은 최소 두께가
        비교선까지 내려온 첫 시점입니다.{" "}
        {cut.time !== null
          ? "단단한 구의 " + Math.round(cut.time / cut.fixed).toLocaleString("ko-KR") + "배가 걸립니다."
          : "24시간 이후는 계산하지 않았습니다."}
      </p>
    </div>
  );
}
