"use client";
import { useState, useId, useMemo, useEffect } from "react";
import { Choice, Range, Metrics, Motion, saveText } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import {
  atTime,
  captions,
  flight,
  materials,
  policy,
  presets,
  rpm,
  type Snapshot,
  type Trial,
} from "./model";
import study from "../orbit.json";
import cycle from "../orbit-cycle.json";
import v from "./drum.module.css";

const fmt = (x: number, n = 2) => x.toFixed(n);
const gold = "#ffb46f",
  blue = "#73dfd5",
  grid = "#283a49",
  red = "#f58479",
  pale = "#849aae";
const x = (a: number) => Number((145 + 5 * a).toFixed(3)),
  y = (a: number) => Number((155 - 5 * a).toFixed(3)),
  z = (a: number) => Number((358 + 5 * a).toFixed(3));
const trace = (rows: Snapshot[], side = false) =>
  rows.map((a) => [side ? z(a.z) : x(a.x), y(a.y)].join(",")).join(" ");
export function OrbitFilm() {
  return (
    <Motion kind="orbit" title="옆빛을 반사하며 한 바퀴 도는 은색 방울" rate={20} count={147}>
      {(i) => {
        const [x, y] = cycle[i];
        return (
          <Metrics
            items={[
              ["출발 후", fmt(7.5 + i / 20), "s"],
              ["오른쪽", fmt(x), "mm"],
              ["위쪽", fmt(y), "mm"],
              ["목표 중심과 거리", fmt(Math.hypot(x - 8, y)), "mm"],
            ]}
          />
        );
      }}
    </Motion>
  );
}
function Views({
  rows,
  t,
  d,
  comparison,
}: {
  rows: Snapshot[];
  t: number;
  d: number;
  comparison: Snapshot[];
}) {
  const id = useId();
  const now = atTime(rows, t);
  const r = 2.5 * d;
  const curve = useMemo(() => trace(rows), [rows]);
  const back = useMemo(() => trace(rows, true), [rows]);
  const base = useMemo(() => trace(comparison), [comparison]);
  const trail = rows.filter((a) => a.time > t - 1.6 && a.time < t).concat(now);
  const danger = now.side <= 3 || now.end <= 3;
  const limit = 5 * (21 - d / 2);
  return (
    <svg
      className={v.diagram}
      viewBox="0 0 450 315"
      role="img"
      aria-label="왼쪽 정면과 오른쪽 측면 궤도. 주황 점선이 방울 중심에 허용한 경계입니다."
    >
      <defs>
        <radialGradient id={id + "glint"} cx=".33" cy=".23" r=".77">
          <stop stopColor="white" />
          <stop offset=".23" stopColor="#f4f6fb" />
          <stop offset=".54" stopColor="#607487" />
          <stop offset=".77" stopColor="#172736" />
          <stop offset="1" stopColor="#ccc6b4" />
        </radialGradient>
        <radialGradient id={id + "liquid"}>
          <stop stopColor="#172f3d" />
          <stop offset="1" stopColor="#111a24" />
        </radialGradient>
      </defs>
      <text x={145} y={19} textAnchor="middle" className={v.name}>
        정면
      </text>
      <text x={358} y={19} textAnchor="middle" className={v.name}>
        옆에서
      </text>
      <circle cx={145} cy={155} r={124} fill="none" stroke="#716149" strokeWidth="6" />
      <circle cx={145} cy={155} r={120} fill={"url(#" + id + "liquid)"} stroke="#59462d" />
      <rect x="293" y="35" width="130" height="240" fill="#101e28" stroke="#716149" strokeWidth="4" rx="3" />
      <path d="M25 155 H265 M145 35V275 M293 155H423 M358 35V275" stroke="#374c5f" />
      <g stroke={gold} strokeDasharray="2 6" strokeWidth="1.3" opacity=".82" fill="none">
        <circle cx={145} cy={155} r={limit} />
        <rect x={z(-10 + d / 2)} y={y(21 - d / 2)} width={5 * (20 - d)} height={2 * limit} />
      </g>
      <circle cx={185} cy={155} r={30} stroke={blue} strokeWidth="20" opacity=".12" fill="none" />
      <circle cx={185} cy={155} r={30} fill="none" stroke={blue} opacity=".55" strokeDasharray="4 4" />
      <circle cx="185" cy="155" r="2.5" fill={blue} />
      <polyline
        points={base}
        stroke={pale}
        strokeWidth="1.4"
        fill="none"
        strokeDasharray="3 5"
        opacity=".83"
      />
      <g stroke={blue} fill="none">
        <polyline points={curve} strokeWidth="1.35" opacity=".67" />
        <polyline points={back} strokeWidth="1.5" opacity=".67" />
        <polyline points={trace(trail)} strokeWidth="3" />
        <polyline points={trace(trail, true)} strokeWidth="3" />
      </g>
      {[x(now.x), z(now.z)].map((a, i) => (
        <g key={i}>
          <circle cx={a} cy={y(now.y)} r={r + 4} fill="none" stroke={danger ? red : "#ffedc8"} opacity=".7" />
          <circle
            cx={a}
            cy={y(now.y)}
            r={r}
            stroke={danger ? red : "#d0e3ea"}
            fill={"url(#" + id + "glint)"}
          />
        </g>
      ))}
      <text x={145} y="300" textAnchor="middle">
        Ø 48 mm
      </text>
      <text x={293} y="300">
        뒤
      </text>
      <text x={358} y="300" textAnchor="middle">
        26 mm
      </text>
      <text x={423} y="300" textAnchor="end">
        앞
      </text>
    </svg>
  );
}
function Speed({ points, time }: { points: Snapshot[]; time: number }) {
  const tx = (t: number) => 42 + (380 * t) / points.at(-1)!.time;
  const ty = (w: number) => 65 - 3.9 * Math.abs(rpm(w));
  return (
    <svg
      viewBox="0 0 450 101"
      className={v.diagram}
      role="img"
      aria-label="목표 회전수와 지연된 실제 모형 각속도 크기"
    >
      {[0, 6, 12].map((n) => (
        <g key={n}>
          <text x="32" y={69 - n * 3.9} textAnchor="end">
            {n}
          </text>
          <path d={"M42 " + (65 - 3.9 * n) + "H422"} stroke={grid} />
        </g>
      ))}
      {(["cmd", "w"] as const).map((key) => (
        <polyline
          key={key}
          fill="none"
          stroke={key === "w" ? blue : gold}
          strokeWidth={1.9}
          points={points.map((a) => fmt(tx(a.time)) + "," + fmt(ty(a[key]))).join(" ")}
        />
      ))}
      <path d={"M" + tx(time) + " 9V65"} stroke="white" strokeDasharray="3 3" />
      <text x="40" y="90">
        0 s
      </text>
      <text x="422" y="90" textAnchor="end">
        {fmt(points.at(-1)!.time)} s
      </text>
      <text x={220} y={90} textAnchor="middle">
        분당 회전 수
      </text>
    </svg>
  );
}

export function Fly() {
  const [s, set] = useState<Trial>(presets[0]);
  const [time, seek] = useState(7.5);
  const [play, start] = useState(false);
  const result = useMemo(() => flight(s), [s]);
  const fixed = useMemo(() => flight({ ...s, release: 0 }), [s]);
  const { points, m, stop, last, turns, rms, band } = result;
  const t = Math.min(time, last.time);
  const point = atTime(points, t);
  const change = (o: Partial<Trial>) => {
    start(false);
    set((a) => ({ ...a, ...o }));
  };
  const range = (
    key: keyof Omit<Trial, "kind" | "name">,
    name: string,
    min: number,
    max: number,
    step: number,
    unit: string,
  ) => <Range {...{ name, min, max, step, unit }} value={s[key]} onChange={(n) => change({ [key]: n })} />;
  const report =
    stop === "time"
      ? result.complete
        ? "60초 통과"
        : "궤도 조건 미달"
      : stop === "side"
        ? "옆벽 경계"
        : "앞뒤 창 경계";
  useEffect(() => {
    if (!play) return;
    let prev = performance.now(),
      id = 0;
    const tick = (stamp: number) => {
      const dt = Math.min(Math.max(stamp - prev, 0), 150) / 1000;
      prev = stamp;
      seek((p) => Math.min(p + dt, last.time));
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [play, last.time]);
  useEffect(() => {
    if (play && time >= last.time) start(false);
  }, [time, play, last.time]);
  const choose = (o: Trial) => {
    set(o);
    start(false);
    seek(o.name === "incline" ? 41 : 7.5);
  };
  const select = presets.find((o) => (Object.keys(s) as (keyof Trial)[]).every((k) => s[k] === o[k]))?.name;
  return (
    <div className={v.lab}>
      <div className="picks">
        {presets.map((o) => (
          <button key={o.name} aria-pressed={o.name === select} onClick={() => choose(o)}>
            {captions[o.name]}
          </button>
        ))}
      </div>
      <div className={v.pair}>
        {range("temperature", "액체 온도", 15, 30, 1, "°C")}
        {range("angle", "축 기울기", -2, 2, 0.05, "°")}
        {range("diameter", "방울 지름", 1, 5, 0.05, "mm")}
        {range("release", "위치 보정 유지 시간", 0, 60, 1, "s")}
      </div>
      <div className={v.legend}>
        {[
          [blue, "선택한 조건"],
          [pale, "같은 출발 · 일정 속도"],
          [gold, "3 mm 여유 경계"],
        ].map(([c, l]) => (
          <span key={l}>
            <i style={{ background: c }} />
            {l}
          </span>
        ))}
      </div>
      <div className={v.chart}>
        <Views rows={points} t={t} d={s.diameter} comparison={fixed.points} />
      </div>
      <div className={v.clock}>
        <button
          className="btn"
          aria-pressed={play}
          onClick={() => {
            if (t >= last.time) seek(0);
            start(!play);
          }}
        >
          {play ? "정지" : t >= last.time ? "처음부터" : "재생"}
        </button>
        <Range
          name="흐른 시간"
          min={0}
          max={last.time}
          step={0.01}
          value={+t.toFixed(2)}
          format={(n) => fmt(n)}
          unit="초"
          onChange={(n) => {
            start(false);
            seek(n);
          }}
        />
      </div>
      <Metrics
        items={[
          ["옆벽까지", fmt(point.side), "mm"],
          ["가까운 창까지", fmt(point.end), "mm"],
          ["현재 회전", fmt(rpm(point.w)), "rpm"],
        ]}
      />
      <p className={v.note} role="status" data-bad={!result.complete}>
        <b>{report}</b> · {fmt(last.time)}초까지 최소 간격은 {fmt(result.smallest)} mm입니다.{" "}
        {rms !== null && turns !== null && band !== null ? (
          <>
            후반 30초 동안 목표 띠에 {fmt(band * 100, 1)}% 머물렀고 {fmt(turns)}바퀴 돌았습니다. 반경 오차의
            제곱평균제곱근은 {fmt(rms, 3)} mm입니다.
          </>
        ) : (
          "표시한 마지막 점에서 계산을 멈췄습니다. 접촉할 때까지 남은 시간은 구하지 않습니다."
        )}
      </p>
      <p className={v.caption}>
        작은 점은 회전축에서 오른쪽으로 {policy.x} mm 옮긴 목표 중심입니다. 그 둘레의 반투명 띠는 반지름{" "}
        {policy.radius} ± 2 mm입니다. 기포는 위로 떠서 반대 방향으로 회전합니다. 정면의 오른쪽이 +x, 위쪽이
        +y, 앞창 쪽이 +z입니다.
      </p>
      <details>
        <summary>출발 위치와 추정 오차 조정</summary>
        <div className={v.pair}>
          {range("x0", "시작 x", -4, 4, 0.25, "mm")}
          {range("y0", "시작 y", -4, 4, 0.25, "mm")}
          {range("lag", "회전 응답 시간", 0.05, 0.35, 0.01, "s")}
          {range("delay", "카메라 지연", 0, 8, 1, "칸")}
          {range("scale", "추정 속도 ÷ 기준 속도", 0.8, 1.2, 0.01, "배")}
          {range("shrink", "벽 근처 감속 계수", 0, 0.3, 0.01, "")}
          {s.kind !== "steel" && (
            <Choice
              name="표면 움직임"
              options={{ "0": "고정된 표면", "1": "자유롭게 흐르는 표면" }}
              value={String(s.clean)}
              onChange={(n) => change({ clean: +n })}
            />
          )}
        </div>
        <p className={v.caption}>
          한 칸은 0.1초입니다. 감속 계수에 (회전축과의 거리 ÷ 24 mm)²을 곱한 만큼 수직 속도를 줄입니다. ‘느린
          응답’에는 위치 측정에 각 축 최대 0.18 mm의 변화가 추가됩니다. 위치 보정을 끝내면 속도는 추정값에
          맞춰 유지됩니다.
        </p>
      </details>
      <Metrics
        items={[
          ["점도", fmt(m.mu, 3), "Pa·s"],
          [m.u < 0 ? "상승 속도" : "침강 속도", fmt(Math.abs(m.u)), "mm/s"],
          ["부력을 뺀 힘", fmt(m.weight, 1), "µN"],
        ]}
      />
      <div className={v.legend}>
        <span>
          <i style={{ background: gold }} />
          회전 명령
        </span>
        <span>
          <i style={{ background: blue }} />
          액체의 응답
        </span>
      </div>
      <Speed points={points} time={t} />
      <p className={v.caption}>
        {materials[s.kind]} {fmt(m.mass, 3)} mg · 방울 레이놀즈 수 {fmt(m.Re, 3)} · 목표 기본 회전수{" "}
        {fmt(rpm(result.feed))} rpm. 허용 최고 회전수는 12 rpm입니다. 그래프에는 부호를 뺀 크기만 표시합니다.
      </p>
      <button
        className="btn"
        onClick={() =>
          saveText(
            "orbit.csv",
            [
              "time_s,x_mm,y_mm,z_mm,fluid_rad_s,command_rad_s,side_mm,end_mm",
              ...points.map((o) =>
                [o.time, o.x, o.y, o.z, o.w, o.cmd, o.side, o.end].map((t) => t.toFixed(7)).join(","),
              ),
            ].join("\r\n"),
          )
        }
      >
        이 조건의 경로 저장
      </button>
    </div>
  );
}

export function Judge() {
  const [a, set] = useState("grid");
  const [dy, shift] = useState("0");
  const subset = a === "grid" ? 1 : 0;
  const options = subset
    ? { "0": "−1, +1 mm", "1": "0, +2 mm", "2": "+1, +3 mm" }
    : { "0": "−1.5~+1.5 mm", "2": "+0.5~+3.5 mm" };
  const rows = study.audits.filter((d) => d.set === a && d.dy === +dy);
  return (
    <div className={v.lab}>
      <div className={v.pair}>
        <Choice
          name="조건 집합"
          value={a}
          options={{ grid: "1,152개 조합", sobol: "4,096개 분산점" }}
          onChange={(q) => {
            set(q);
            shift("0");
          }}
        />
        <Choice name="시작 높이" value={dy} options={options as Record<string, string>} onChange={shift} />
      </div>
      <Grid
        heads={["보정 시간", "측정 지연", "간격 유지", "모두 통과", "비율"]}
        rows={rows.map((o) => [
          o.stop === 0 ? "일정" : o.stop + "초",
          o.lagFrames * 100 + " ms",
          o.safe,
          o.passed,
          <div key={o.lagFrames + "-" + o.stop}>
            {(100 * o.rate).toFixed(1)}%
            <div className={v.bar}>
              <span style={{ width: o.rate * 100 + "%" }} />
            </div>
          </div>,
        ])}
      />
      <p className={v.caption}>
        분모는 같은 시작 높이에서 시험한 {rows[0].n.toLocaleString("ko-KR")}개 조건입니다.{" "}
        {rows.length === 1 && "이 높이에서는 100 ms 지연과 60초 보정만 시험했습니다."} 위치 보정이 끝나도
        회전은 이어집니다.
      </p>
    </div>
  );
}
