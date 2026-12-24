"use client";
import { useEffect, useRef, useState } from "react";
import { Metrics } from "../../study/Controls";
import { Switch, Plot, f, warm, cool, purple } from "../tilt/Chart";
import b from "./bowl.module.css";
import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";
import c from "../peel/peel.module.css";
import { base } from "../../lab/ui";
import { Hardware } from "./Studio";
import type { Rig } from "./viewer";
import type { Mode } from "./geometry";
import drive from "./drive.json";
import { reel } from "./frames";

const names = ["이동할 때만 풀림", "멈춰도 풀림"];
const curves = (speed: number) =>
  ["past", "combined", "speed"].map(
    (k) => drive.scenarios.find((q) => q.mode === k && q.speed === speed)!.values,
  );
const steps: [[string, number], ...[string, number][]] = [
  ["출발", 0],
  ["15°", 50],
  ["30°", 100],
  ["기다린 뒤", 150],
  ["되돌림", 200],
  ["원위치", 250],
  ["마지막", 300],
];
function RigView({ row, mode, camera }: { row: number[]; mode: Mode; camera: number }) {
  const api = useRef<Rig | null>(null);
  return (
    <Hardware
      api={api}
      p={{
        i: 99,
        lag: 0,
        film: false,
        rotate: row[1],
        beta: row[2],
        mode,
        spread: 0,
        windows: false,
        reset: 0,
        camera,
      }}
    />
  );
}
type Pair = Awaited<ReturnType<typeof reel>>[];
export default function Drive() {
  const [style, select] = useState("photons"),
    [duration, seconds] = useState("1"),
    [step, set] = useState(150),
    [play, start] = useState(false),
    [speed, motion] = useState("1");
  const [ready, ok] = useState<"still" | "loading" | "error" | "ready">("still"),
    [seen, render] = useState(150),
    [active, load] = useState(false),
    [retry, again] = useState(0),
    [warn, flag] = useState(false);
  const [mode, view] = useState<Mode>("well"),
    [dir, look] = useState(0);
  const a = useRef<HTMLCanvasElement>(null),
    b2 = useRef<HTMLCanvasElement>(null);
  const pair = useRef<Pair | null>(null),
    current = useRef(step);
  const ph = style === "photons",
    full = active && ph;
  const frames = curves(1 / Number(duration));
  const t = frames[0].map((q) => q[0]),
    rest = t[150],
    end = t.at(-1)!;
  const index = ph ? Math.round(step / 2) * 2 : step;
  const states = frames.map((x) => x[index]);
  const pause = (n: number) => {
    if (ph) load(true);
    start(false);
    set(n);
    current.current = n;
  };
  useEffect(() => {
    const c = new AbortController();
    pair.current = null;
    render(150);
    flag(false);
    if (full) {
      ok("loading");
      Promise.all([reel("past", base, c.signal), reel("combined", base, c.signal)])
        .then((r) => {
          if (!c.signal.aborted) {
            pair.current = r;
            ok("ready");
          }
        })
        .catch(() => {
          if (!c.signal.aborted) {
            ok("error");
            start(false);
          }
        });
    } else ok("still");
    return () => c.abort();
  }, [full, retry]);
  useEffect(() => {
    if (play && (!ph || ready === "ready")) {
      let id = 0,
        startTime = -1;
      const k = current.current === 300 ? 0 : current.current,
        t0 = t[k];
      const update = (now: number) => {
        if (startTime < 0) startTime = now;
        const when = t0 + ((now - startTime) * 0.001) / Number(speed);
        const n = when >= end ? 300 : t.findLastIndex((q) => q <= when + 1e-8);
        set(n);
        current.current = n;
        if (n === 300) start(false);
        else id = requestAnimationFrame(update);
      };
      id = requestAnimationFrame(update);
      return () => cancelAnimationFrame(id);
    }
  }, [play, ph, ready, speed, duration]);
  useEffect(() => {
    if (!full || !pair.current || ready !== "ready") return;
    let alive = true;
    Promise.all(pair.current.map((read) => read(index / 2)))
      .then((images) => {
        if (!alive) return;
        [a.current, b2.current].forEach((el, i) => {
          if (!el) return;
          const img = images[i];
          if (el.width !== img.width || el.height !== img.height) {
            el.width = img.width;
            el.height = img.height;
          }
          el.getContext("2d")!.drawImage(img, 0, 0);
        });
        render(index);
        flag(true);
      })
      .catch(() => {
        if (alive) {
          ok("error");
          start(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [index, ready, full]);
  const phase =
    index < 100
      ? "돌리는 중"
      : index < 150
        ? "기다리는 중"
        : index < 250
          ? "반대로 돌리는 중"
          : "다시 기다리는 중";
  return (
    <div className={s.lab} data-bowl="drive">
      <div className={b.badge}>
        <span>0° → 30° → 0°</span>
        <strong>
          {phase} · {f(t[index], 3)} s
        </strong>
      </div>
      <Switch<string>
        name="두 장면 비교"
        value={style}
        change={(q) => {
          select(q);
          start(false);
          if (q === "photons") {
            seconds("1");
            if (index !== 150) load(true);
          }
        }}
        options={{ photons: "거울 속", body: "3D로 속 보기" }}
      />
      {!ph && (
        <>
          <Switch<string>
            name="돌리는 데 걸리는 시간"
            options={{ "2": "2초", "1": "1초", "0.5": "0.5초", "0.25": "0.25초" }}
            value={duration}
            change={(q) => {
              start(false);
              seconds(q);
            }}
          />
          <div className={c.actions}>
            {(
              [
                ["well", "둥근 홈", 0],
                ["bead", "방울만", 1],
                ["light", "조명", 1],
                ["rear", "뒤판", 4],
              ] as const
            ).map(([k, tag, d]) => (
              <button
                key={tag}
                aria-pressed={mode === k}
                onClick={() => {
                  view(k);
                  look(d);
                }}
              >
                {tag}
              </button>
            ))}
          </div>
        </>
      )}
      <div className={b.stage + " " + b.pair}>
        {(["past", "combined"] as const).map((modeName, i) => (
          <div key={modeName}>
            <div className={b.badge}>
              <span style={{ color: i ? cool : warm }}>{names[i]}</span>
              <strong>β {f(states[i][2], 2)}°</strong>
            </div>
            {ph ? (
              <div className={b.picture}>
                <img
                  src={base + "/optics/bowl-" + modeName + "-75.webp"}
                  style={{ display: warn ? "none" : "block" }}
                  alt={names[i] + " · 1.50초"}
                />
                <canvas
                  ref={i ? b2 : a}
                  style={{ visibility: warn ? "visible" : "hidden" }}
                  role="img"
                  aria-label={names[i] + " · " + f(t[seen], 2) + "초"}
                />
                <span>
                  {ready === "loading"
                    ? "1.50초 · 영상 준비 중"
                    : ready === "error"
                      ? "영상 오류"
                      : f(t[seen], 2) + " s"}
                </span>
              </div>
            ) : (
              <RigView row={states[i]} mode={mode} camera={dir} />
            )}
          </div>
        ))}
      </div>
      <div className={b.band}>
        <button
          type="button"
          onClick={() => {
            if (ph) load(true);
            start((r) => !r);
          }}
          disabled={ph && (ready === "loading" || ready === "error")}
        >
          {play ? "정지" : index === 300 ? "다시 재생" : "재생"}
        </button>
        <input
          aria-label="두 방울 관찰 시각"
          aria-valuetext={f(t[index], 3) + "초"}
          type="range"
          min="0"
          max="300"
          step={ph ? 2 : 1}
          value={index}
          onChange={(e) => pause(+e.target.value)}
        />
        <output>{f(states[0][1], 1)}°</output>
      </div>
      {ph && ready === "error" && (
        <p className={u.warn} role="alert">
          두 영상을 끝까지 읽지 못했습니다. 표시된 시각에서 멈췄습니다.{" "}
          <button onClick={() => again((v) => v + 1)}>다시 불러오기</button>
        </p>
      )}
      <div className={c.actions}>
        {steps.map(([label, n]) => (
          <button key={label} onClick={() => pause(n)} aria-pressed={n === index}>
            {label}
          </button>
        ))}
      </div>
      <Switch<string>
        name="좌우 비교 재생 속도"
        options={{ "1": "실제 시간", "3": "3배 느리게", "12": "12배 느리게" }}
        value={speed}
        change={motion}
      />
      <p className={s.note}>
        막대 오른쪽에는 손잡이 각도가 나옵니다.{" "}
        {ph
          ? "거울 속 장면은 1초에 30° 움직이는 조건을 20 ms마다 계산했습니다. 두 영상은 처음 조작할 때 받습니다."
          : "재생을 멈추고 각 장면을 끌어 보세요. 거울 속 장면으로 가면 1초에 30°를 돌리는 조건으로 바뀝니다."}
      </p>
      <Plot
        x={t}
        unit="°"
        title="손잡이와 방울의 방향 · 시간(s)"
        index={index}
        digits={2}
        lines={[
          ["손잡이", purple, frames[0].map((q) => q[1])],
          [names[0], warm, frames[0].map((q) => q[2])],
          [names[1], cool, frames[1].map((q) => q[2])],
        ]}
        band={[Number(duration), rest]}
      />
      <Plot
        x={t}
        unit="mm"
        title="가장 가까운 두 상의 중심 거리 · 시간(s)"
        index={index}
        digits={3}
        lines={frames.slice(0, 2).map((v, i) => [names[i], i ? cool : warm, v.map((q) => q[5])])}
        band={[Number(duration), rest]}
      />
      <Metrics
        items={[
          ["방울 중심의 가로 차이", f(Math.abs(states[1][3] - states[0][3]), 3), "mm"],
          ["각도 차이", f(Math.abs(states[1][2] - states[0][2]), 2), "°"],
          ["속도 저항만 쓴 β", f(states[2][2], 3), "°"],
        ]}
      />
      <p className={u.read}>
        옅은 배경은 손잡이가 30°에서 멈춘 0.5초입니다. {f(rest, 2)}초에 두 모형의 방향이{" "}
        {f(Math.abs(frames[0][150][2] - frames[1][150][2]), 2)}° 벌어집니다.
      </p>
    </div>
  );
}
