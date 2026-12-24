"use client";
import { useState } from "react";
import { Metrics, Range } from "../../study/Controls";
import { Switch, Plot, f, warm, cool, purple } from "../tilt/Chart";
import optics from "./gloss.json";
import search from "./warp.json";
import ghosts from "./aperture.json";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";

export function fresnel(degrees: number, n: number) {
  const t = (degrees * Math.PI) / 180;
  const c = Math.cos(t),
    h = Math.sqrt(n ** 2 - Math.sin(t) ** 2);
  const S = ((c - h) / (c + h)) ** 2,
    P = ((n * n * c - h) / (n * n * c + h)) ** 2;
  return { S, P, all: (S + P) / 2 };
}

const pct = (x: number) => f(100 * x, 1) + "%";
const opticalLabels = ["위", "오른쪽 위", "왼쪽 아래", "아래", "오른쪽 아래", "왼쪽 위"];

export function Grazing() {
  const [theta, tilt] = useState(87),
    [ri, set] = useState("1.49");
  const a = Array.from({ length: 901 }, (_, i) => i * 0.1);
  const v = a.map((x) => fresnel(x, +ri));
  const index = Math.round(theta * 10),
    shown = v[index];
  const r = (theta * Math.PI) / 180;
  const x = Math.sin(r) * 109,
    y = Math.cos(r) * 109;
  const psi = Math.asin(Math.sin(r) / +ri);
  return (
    <div className={s.lab} data-bowl="fresnel">
      <div className={s.head}>
        <b>같은 판을 비스듬히 보기</b>
        <span>공기에서 첫 표면으로</span>
      </div>
      <div className={b.aim}>
        <svg
          className={b.diagram}
          viewBox="0 0 304 238"
          role="img"
          aria-label="입사각과 반사각이 같은 광선과 내부로 꺾이는 광선"
        >
          <rect y="145" width="304" height="93" fill="#152830" />
          <path d="M152 20v203" stroke="#526a79" strokeDasharray="3 4" />
          <path d="M0 145H304" stroke="#94b7c1" />
          <path d={`M${152 - x} ${145 - y}L152 145`} stroke={warm} strokeWidth="3" />
          <path
            d={`M152 145L${152 + x} ${145 - y}`}
            stroke={cool}
            strokeWidth="3"
            strokeOpacity={0.08 + 0.92 * shown.all}
          />
          <path
            d={`M152 145L${152 + Math.sin(psi) * 75} ${145 + Math.cos(psi) * 75}`}
            stroke={purple}
            strokeWidth="3"
            strokeOpacity={1 - 0.95 * shown.all}
          />
          <text x="14" y="27">
            입사
          </text>
          <text x="288" y="27" textAnchor="end">
            반사
          </text>
          <text x="13" y="182">
            판 안쪽
          </text>
          <text x="288" y="219" textAnchor="end">
            {f((psi * 180) / Math.PI, 1)}°
          </text>
        </svg>
        <div>
          <Range
            name="수직선에서 잰 입사각"
            min={0}
            max={89.9}
            step={0.1}
            value={theta}
            unit="°"
            onChange={tilt}
          />
          <Switch<string>
            name="판의 굴절률"
            options={{ "1.45": "1.45", "1.49": "1.49", "1.55": "1.55", "1.6": "1.60" }}
            value={ri}
            change={set}
          />
          <p className={s.note}>
            면의 수직선을 기준으로 잰 각도입니다. {theta}°이면 판과 광선 사이에는 {f(90 - theta, 1)}°가
            남습니다. 아래 광선이 나타내는 각도는 굴절각입니다.
          </p>
        </div>
      </div>
      <Metrics
        items={[
          ["두 방향 평균", pct(shown.all)],
          ["s 편광", pct(shown.S)],
          ["p 편광", pct(shown.P)],
        ]}
      />
      <Plot
        title="한 번 반사한 빛의 비율"
        unit="%"
        domain={["0°", "90°"]}
        x={a}
        index={index}
        range={[0, 100]}
        lines={[
          ["s", warm, v.map((r) => 100 * r.S)],
          ["p", purple, v.map((r) => 100 * r.P)],
          ["평균", cool, v.map((r) => 100 * r.all)],
        ]}
      />
    </div>
  );
}

export function Ghost() {
  const [t, size] = useState("1"),
    [j, tilt] = useState(5);
  const rows = ghosts.ghost.filter((r) => r.t === +t);
  const row = rows[j];
  return (
    <div className={s.lab} data-bowl="ghost">
      <div className={s.head}>
        <b>뒷면에 은색 코팅을 놓으면</b>
        <span>손실 없는 투명판 · 뒷면 반사율 90%</span>
      </div>
      <Switch<string>
        name="투명한 판 두께"
        value={t}
        options={{ "0.5": "0.5 mm", "0.75": "0.75 mm", "1": "1 mm", "1.5": "1.5 mm" }}
        change={size}
      />
      <Range
        name="두 상을 만드는 각도"
        min={0}
        max={rows.length - 1}
        value={j}
        unit="°"
        format={(i) => String(rows[i].theta)}
        onChange={tilt}
      />
      <Metrics
        items={[
          ["앞면에서 바로", pct(row.first)],
          ["뒷면 한 번", pct(row.back)],
          ["반복 포함 합계", pct(row.total)],
        ]}
      />
      <Metrics
        items={[
          ["판에서 옆으로", f(row.slide, 3), "mm"],
          ["두 평행광 사이", f(row.split * 1e3, 1), "µm"],
          ["두 번째와 첫 번째의 비", f(row.back / row.first, 3), "배"],
        ]}
      />
      <Plot
        title="비스듬히 볼수록 앞면에서 먼저 돌아오는 빛이 커집니다."
        x={rows.map((r) => r.theta)}
        unit="%"
        domain={["65°", "89°"]}
        lines={[
          ["앞면", cool, rows.map((r) => 100 * r.first)],
          ["뒷면 한 번", warm, rows.map((r) => 100 * r.back)],
          ["전체", purple, rows.map((r) => 100 * r.total)],
        ]}
        index={j}
        range={[0, 100]}
        markers
      />
    </div>
  );
}

const option = {
  base: "설계 위치",
  new: "유광판에 맞춘 위치",
  seam: "모서리 손실 0.30",
  polish: "모서리 손실 0.025",
};
export function Return() {
  const [mode, select] = useState("new"),
    [i, angle] = useState(6),
    [method, set] = useState("black");
  const t = optics.cases.find((x) => x.mode === mode)!;
  const p = t.points[i],
    sheet = t.spec;
  const k = method as "black" | "reference" | "profile" | "weak" | "strong";
  const power = p[k];
  return (
    <div className={s.lab} data-bowl="powers">
      <div className={s.head}>
        <b>여섯 점 가운데 가장 어두운 곳</b>
        <span>원판 한 개에 1,024개 광선</span>
      </div>
      <Switch<string> name="두 판을 보는 위치" options={option} value={mode} change={select} />
      <p className={s.note}>
        가로 {sheet.x} mm · 높이 {sheet.h} mm · 거리 {sheet.dist} mm · 모서리 손실 {sheet.trim} mm
      </p>
      <Switch<string>
        name="반사 비교"
        options={{
          profile: "가림만",
          reference: "90% 거울",
          black: "검은 유광판",
          weak: "편광 하한",
          strong: "편광 상한",
        }}
        value={method}
        change={set}
      />
      <Range
        name="방울을 돌려 본 방향"
        min={0}
        max={t.points.length - 1}
        value={i}
        unit="°"
        format={(j) => String(t.points[j].angle)}
        onChange={angle}
      />
      <div className={b.list}>
        {power.map((q, j) => (
          <div key={j}>
            <label>{opticalLabels[j]}</label>
            <span>
              <i style={{ width: q * 100 + "%", background: q === Math.min(...power) ? warm : cool }} />
            </span>
            <b>{pct(q)}</b>
          </div>
        ))}
      </div>
      <Metrics
        items={[
          ["지금 가장 낮은 값", pct(Math.min(...power))],
          ["13개 각도 중 최저", pct(Math.min(...t.points.flatMap((v) => v[k])))],
          ["지금의 평균", pct(power.reduce((a, b) => a + b) / 6)],
        ]}
      />
      <Plot
        title="각 회전에서 여섯 방향의 최저값"
        x={t.points.map((v) => v.angle)}
        unit="%"
        domain={["−30°", "30°"]}
        lines={[
          ["90% 거울", cool, t.points.map((q) => 100 * Math.min(...q.reference))],
          ["검은 유광판", warm, t.points.map((q) => 100 * Math.min(...q.black))],
        ]}
        range={[0, 100]}
        index={i}
        markers
      />
      <p className={s.note}>
        같은 밝기의 흰 원판을 직접 보는 경우를 100%로 정했습니다. 세로 막대 위치가 선택한 각도입니다.
        그래프에는 두 재료를 항상 함께 표시합니다.
      </p>
    </div>
  );
}

export function Path() {
  const [type, select] = useState("base"),
    [i, tilt] = useState(3),
    [j, which] = useState("3");
  const data = optics.cases.find((t) => t.mode === type)!;
  const result = data.center[i],
    p = result.paths[+j],
    spec = data.spec;
  const ax = (q: number) => 35 + 340 * (1 - q / spec.dist);
  const loc = (z: number) => 173 - 12 * z;
  const steps = [[spec.dist, spec.x, spec.h], ...p.segments.map((q) => [q.axial, q.point[0], q.point[1]])];
  if (p.visible) steps.push([0, ...p.final]);
  return (
    <div className={s.lab} data-bowl="path">
      <div className={s.head}>
        <b>광선 한 줄이 지나간 곳</b>
        <span>원판 한가운데</span>
      </div>
      <Switch<string>
        name="빛을 추적할 위치"
        options={{ base: option.base, new: option.new }}
        value={type}
        change={select}
      />
      <Switch<string>
        name="한 점의 방향"
        value={j}
        options={Object.fromEntries(opticalLabels.map((name, i) => [i, name]))}
        change={which}
      />
      <Range
        name="한 점의 회전각"
        value={i}
        min={0}
        max={4}
        format={(q) => String(data.center[q].deg)}
        unit="°"
        onChange={tilt}
      />
      <svg
        className={b.diagram}
        viewBox="0 0 412 260"
        role="img"
        aria-label="눈에서 인쇄면 방향으로 진행한 광선의 높이와 좌우 좌표"
      >
        <rect x={ax(166)} y="20" height="196" width={ax(6) - ax(166)} fill="#1b2d3a" />
        <path d="M35 173H375" stroke="#608299" strokeDasharray="4 3" />
        <path d={"M" + ax(166) + " 20v196M" + ax(6) + " 20v196"} stroke="#456373" fill="none" />
        {[
          [2, cool],
          [1, warm],
        ].map(([k, color]) => (
          <g key={k}>
            <polyline
              points={steps.map((q) => ax(q[0]) + "," + loc(q[+k])).join(" ")}
              fill="none"
              stroke={String(color)}
              strokeWidth="2.3"
            />
            {steps.map((q, r) => (
              <circle key={r} r="3.4" cx={ax(q[0])} cy={loc(q[+k])} fill={String(color)} />
            ))}
          </g>
        ))}
        <text x="35" y="236">
          눈
        </text>
        <text x={ax(166)} y="236" textAnchor="middle">
          입구
        </text>
        <text x="376" y="236" textAnchor="end">
          표적
        </text>
        <text x="247" y="43" style={{ fill: cool }}>
          높이
        </text>
        <text x="302" y="43" style={{ fill: warm }}>
          좌우
        </text>
      </svg>
      <p className={s.note}>
        왼쪽부터 눈, 거울에 닿은 지점, 물체가 있는 면입니다. 높이와 좌우를 한 그림에 겹쳤습니다. 세로는
        확대했고 두 창을 지나는 짧은 구간을 직선으로 연결했습니다.
      </p>
      <p className={p.visible ? u.read : u.warn}>
        {p.visible
          ? "반사 " + p.segments.length + "번을 거쳐 흰 표적의 빛 " + pct(p.fraction) + "가 남습니다."
          : "중심 광선이 먼저 가려집니다. 그 주위의 다른 광선은 여전히 들어올 수 있습니다."}
      </p>
      {p.segments.map((q, r) => (
        <p key={r} className={u.soft}>
          {r + 1} · {q.panel === 0 ? "오른판" : "왼판"} / 물체에서 축 방향 {f(q.axial)} mm / 입사각{" "}
          {f(q.angle)}° / 위치 ({f(q.point[0])}, {f(q.point[1])}) mm
        </p>
      ))}
    </div>
  );
}

const sides = [0, 0.025, 0.05, 0.1, 0.15, 0.2, 0.3, 0.5];
const spread = [-2, -1, -0.5, -0.25, 0, 0.25, 0.5, 1, 2];
export function Bend() {
  const [i, bow] = useState(1),
    [j, open] = useState(4),
    [how, sign] = useState("1"),
    [other, align] = useState("0");
  const rows = sides.map(
    (r) => search.rows.find((q) => q.right === r * +how && q.left === r * +other && q.angle === spread[j])!,
  );
  const p = rows[i];
  return (
    <div className={s.lab} data-bowl="bend">
      <div className={s.head}>
        <b>가장자리를 맞췄는데 가운데가 휘면</b>
        <span>160 mm · 흰 종이의 검은 원</span>
      </div>
      <Switch<string>
        name="오른쪽으로 휘는 방향"
        value={how}
        change={sign}
        options={{ 1: "오른판 안으로", "-1": "오른판 밖으로" }}
      />
      <Switch<string>
        name="다른 판의 방향"
        value={other}
        change={align}
        options={{ 0: "왼판은 곧게", 1: "왼판 안으로", "-1": "왼판 밖으로" }}
      />
      <Range
        name="오른판 휨의 크기"
        min={0}
        max={7}
        value={i}
        format={(a) => f(sides[a], 3)}
        unit="mm"
        onChange={bow}
      />
      <Range
        name="판이 벌어진 각도"
        min={0}
        max={8}
        value={j}
        format={(a) => f(60 + spread[a], 2)}
        unit="°"
        onChange={open}
      />
      <Metrics
        items={[
          ["도착 위치 오차 · 95%", f(p.p95, 3), "mm"],
          ["검은 점에 남은 비율", pct(p.mark)],
          ["0.10 mm 안쪽", pct(p.sharp)],
        ]}
      />
      <Plot
        title="의도한 도착점과 실제 도착점 사이의 거리"
        x={sides}
        domain={["0 mm", "0.5 mm"]}
        unit="mm"
        index={i}
        markers
        lines={[["위치 오차의 95% 지점", warm, rows.map((q) => q.p95)]]}
      />
      <p className={u.rule}>
        남은 비율은 여섯 방향과 회전각 13조건에서 가장 낮은 값입니다. 위치 오차는 판에 실제로 반사되어
        종이까지 간 광선만 모아 계산합니다. 판이 휘어 빛이 사라질 때는 두 지표를 같이 확인하세요.
      </p>
    </div>
  );
}
