"use client";
import { useMemo, useState } from "react";
import depth from "./depth.json";
import { trace, Model, Cross, records } from "./Gallery";
import { profile } from "./solid";
import { Switch, f, Plot, cool, warm, purple } from "../tilt/Chart";
import s from "../loupe/loupe.module.css";
import c from "./peel.module.css";
import d from "../core/slate.module.css";

const picks = { "2": "② 깨끗한 분리", "3": "③ 금속 잔류" } as const;
const cuts = { "2": [80, 260], "3": [250, 1150] };
export function Budget() {
  const [m, select] = useState<"2" | "3">("2"),
    [at, set] = useState(260);
  const [lo, hi] = cuts[m],
    step = m === "2" ? 1 : 5;
  const seq = records(m).filter((r) => r.i >= lo && r.i <= hi);
  const a = seq[0],
    j = seq.findIndex((x) => x.i === at),
    b = seq[j];
  const growth = b.side - a.side,
    detached = a.base - b.base,
    balance = growth - detached;
  const scale = (b.total / a.total) * (a.volume / b.volume) ** (2 / 3);
  const size = Math.max(...seq.flatMap((v) => [Math.abs(v.side - a.side), Math.abs(a.base - v.base)]));
  return (
    <div className={s.lab + " " + c.labcontrol}>
      <Switch
        name="표면적 비교"
        value={m}
        options={picks}
        change={(x) => {
          select(x);
          set(cuts[x][1]);
        }}
      />
      <svg
        viewBox="0 0 580 168"
        className={c.figure}
        role="img"
        aria-label="유리에서 줄어든 넓이와 늘어난 옆면의 넓이 비교"
      >
        {[
          [detached, cool, "아래 면 감소"],
          [growth, warm, "옆면 증가"],
        ].map(([val, color, title], k) => {
          const y = k * 72 + 14,
            v = Number(val);
          return (
            <g key={k}>
              <text x={30} y={y + 15}>
                {title}
              </text>
              <text x={550} textAnchor="end" y={y + 15}>
                {f(v, 3)} mm²
              </text>
              <rect x={30} y={y + 27} rx={4} width={520} height={21} fill="#24323c" />
              <rect
                x={60 + (Math.min(0, v) * 485) / size}
                y={y + 27}
                rx={3}
                width={(Math.abs(v) * 485) / size}
                height={21}
                fill={String(color)}
              />
              <path d={"M60 " + (y + 24) + "v27"} stroke="#e4f2f4" />
            </g>
          );
        })}
      </svg>
      <label>
        {lo}번부터 {at}번까지 · {f(b.time - a.time, 1)}초
        <input
          type="range"
          aria-label="넓이를 읽는 프레임"
          min={lo}
          max={hi}
          step={step}
          value={at}
          onChange={(e) => set(+e.target.value)}
        />
      </label>
      <div className={d.result} data-alert={balance > 0}>
        <strong>
          아래 면과 옆면의 합이 {f(Math.abs(balance), 3)} mm²{" "}
          {balance > 0 ? "증가" : balance < 0 ? "감소" : "변화"}
        </strong>
        처음을 100으로 두면 지금의 겉넓이는 {f((100 * b.total) / a.total, 1)}, 부피는{" "}
        {f((100 * b.volume) / a.volume, 1)}입니다. 같은 부피가 되도록 가로·세로·높이를 함께 조정하면 겉넓이는{" "}
        {f(100 * scale, 1)}입니다.
      </div>
      <Plot
        x={seq.map((q) => q.i)}
        index={j}
        title="비교 구간 시작에서 달라진 넓이"
        unit="mm²"
        domain={[lo + "번", hi + "번"]}
        lines={[
          ["아래 면 감소", cool, seq.map((q) => a.base - q.base)],
          ["옆면 증가", warm, seq.map((q) => q.side - a.side)],
          ["합계 변화", purple, seq.map((q) => q.total - a.total)],
        ]}
      />
    </div>
  );
}

export function Ambiguity() {
  const [m, choose] = useState<"2" | "3">("3"),
    [u, start] = useState(0),
    [v, end] = useState(0),
    [mult, scale] = useState(1);
  const [view, change] = useState<"early" | "late">("late");
  const [lo, hi] = cuts[m];
  const row = depth.find((r) => r.movie === +m && r.depth === mult && r.u === u && r.v === v)!;
  const a = useMemo(() => profile(trace(m, lo), false, u, row.volume), [m, lo, u, row.volume]);
  const b = useMemo(() => profile(trace(m, hi), false, v, row.volume), [m, hi, v, row.volume]);
  const stage = useMemo(
    () => ({
      p: view === "late" ? b : a,
      index: view === "late" ? hi : lo,
      movie: m,
      pads: false,
      open: false,
      bare: true,
      shift: 0,
      center: 0,
    }),
    [a, b, view, lo, hi, m],
  );
  return (
    <div className={s.lab + " " + c.labcontrol} data-testid="peel-depth">
      <Switch name="깊이 비교 영상" options={picks} value={m} change={choose} />
      <div className={c.actions}>
        <button
          onClick={() => {
            scale(1);
            start(0);
            end(0);
          }}
        >
          높이에 따라 일정한 비
        </button>
        <button
          onClick={() => {
            scale(1);
            start(-0.2);
            end(0.2);
          }}
        >
          아래가 두꺼웠다가 위가 두꺼워짐
        </button>
        <button
          onClick={() => {
            scale(1);
            start(0.2);
            end(-0.2);
          }}
        >
          반대로 분배
        </button>
      </div>
      <div className={s.two}>
        <label>
          처음 깊이 기울기 · {Math.round(100 * u)}%
          <input
            type="range"
            min={-20}
            max={20}
            step={5}
            aria-label="처음 깊이 기울기"
            value={Math.round(100 * u)}
            onChange={(e) => start(+e.target.value / 100)}
          />
        </label>
        <label>
          나중 깊이 기울기 · {Math.round(100 * v)}%
          <input
            type="range"
            min={-20}
            max={20}
            step={5}
            aria-label="나중 깊이 기울기"
            value={Math.round(100 * v)}
            onChange={(e) => end(+e.target.value / 100)}
          />
        </label>
      </div>
      <label>
        보존할 부피 · {f(row.volume, 3)} µL
        <select value={mult} onChange={(e) => scale(+e.target.value)}>
          {[0.8, 1, 1.2].map((k) => (
            <option key={k} value={k}>
              첫 원형 추정치의 {100 * k}%
            </option>
          ))}
        </select>
      </label>
      <div className={s.two}>
        <Cross p={b} other={a} scale={95} />
        <Cross p={b} other={a} scale={95} side />
      </div>
      <div className={s.note}>
        보라색 점선은 처음, 청록색은 나중입니다. 정면 폭은 그대로입니다. 오른쪽에는 카메라에 찍히지 않았던
        방향의 두께를 그렸습니다.
      </div>
      <div className={d.result} data-alert={row.need > 0} data-testid="depth-balance">
        <strong>
          겉넓이 변화 {row.need > 0 ? "+" : ""}
          {f(row.need, 3)} mm² · {f((row.total - 1) * 100, 2)}%
        </strong>
        아래 면은 {f(Math.abs(row.released), 3)} mm² {row.released >= 0 ? "줄고" : "늘고"} 옆면은{" "}
        {f(Math.abs(row.side), 3)} mm² {row.side >= 0 ? "늘어납니다" : "줄어듭니다"}. 고정부에 가려진 윗면까지
        포함하면 합계가 {f((row.with_top - 1) * 100, 2)}% 변합니다.
      </div>
      <Switch
        name="회전할 방울"
        options={{ early: "처음 모양", late: "나중 모양" }}
        value={view}
        change={change}
      />
      <Model stage={stage} />
      <div className={s.note}>
        저장할 입체는 화면 표시용 97개 단면으로 같은 부피에 맞췄습니다. 위 수치에는 촘촘한 원래 측정점과
        비스듬히 이동한 중심을 썼습니다.
      </div>
    </div>
  );
}
