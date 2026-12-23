"use client";
import { useEffect, useRef, useState } from "react";
import { base } from "../../lab/ui";
import { Metrics, Range, Choice } from "../../study/Controls";
import { timing, transit } from "../../study/transitTime";
import { F, options } from "../memory/model";
import info from "../transit.json";
import s from "./transit.module.css";
import { pixel, camera } from "./measure/pixels";

const w = 940,
  h = 752;
const c = camera(w, h);
const copper = "#ffb186",
  blue = "#7ee0d0";
const states = [false, true];
const names = ["표면 고정", "표면 자유"];
const frames = timing(false).frames;
const frameOf = (k: number, f: boolean) => Math.min(k, timing(f).frames - 1);

export function Film({
  frame,
  free,
  gates = true,
  edges,
  lines = true,
  report,
}: {
  frame: number;
  free: boolean;
  gates?: boolean;
  lines?: boolean;
  edges?: { top: number; bottom: number };
  report?: (message: string) => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, fail] = useState(false);
  const at = frameOf(frame, free);
  const tag = free ? "free" : "held";
  const src = base + "/optics/transit-" + tag + ".mp4";
  // Static mirrors sometimes ignore byte ranges. A local blob guarantees seeking.
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    let local = "";
    const abort = new AbortController();
    fetch(src, { signal: abort.signal })
      .then(async (r) => {
        if (!r.ok) throw Error("film");
        const blob = await r.blob();
        if (abort.signal.aborted) return;
        local = URL.createObjectURL(blob);
        el.src = local;
        fail(false);
      })
      .catch(() => {
        if (!abort.signal.aborted) fail(true);
      });
    return () => {
      abort.abort();
      el.removeAttribute("src");
      if (local) URL.revokeObjectURL(local);
    };
  }, [src]);
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const set = () => {
      const goal = (at + 0.35) / 25;
      if (Math.abs(el.currentTime - goal) > 0.001) el.currentTime = goal;
    };
    if (el.readyState >= 1) set();
    el.addEventListener("loadedmetadata", set);
    return () => el.removeEventListener("loadedmetadata", set);
  }, [at, tag]);
  const mid = transit(at * 40, free).mid;
  return (
    <div className={s.movie}>
      <video
        ref={video}
        key={tag}
        width={w}
        height={h}
        preload="auto"
        playsInline
        muted
        aria-label={names[+free] + " 측면 영상"}
        onError={() => {
          fail(true);
          report?.("브라우저가 영상을 열 수 없습니다.");
        }}
      />
      {!failed && (
        <svg viewBox={"0 0 " + w + " " + h} aria-hidden>
          {gates &&
            [3, 6, 7].map((z) => (
              <g key={z} transform={"translate(0 " + pixel(z, c) + ")"}>
                <path d="M70 0H910" stroke="#fcfcfc" strokeOpacity=".62" strokeWidth={3} strokeDasharray="10 13" />
                <text x={40} y={12} textAnchor="middle" fill="#fff" fontSize={42}>
                  {z}
                </text>
              </g>
            ))}
          {edges &&
            [edges.top, edges.bottom].map((y) => (
              <path key={y} d={"M305 " + y + "h330"} stroke="#ffcf8c" strokeWidth="3" />
            ))}
          {lines && (
            <g transform={"translate(0 " + (edges ? (edges.top + edges.bottom) / 2 : pixel(mid, c)) + ")"}>
              <path d="M80 0H330M610 0H860" stroke={free ? blue : copper} strokeWidth="6" />
            </g>
          )}
        </svg>
      )}
      {failed && (
        <a href={src} className={s.err}>
          영상 파일 열기
        </a>
      )}
    </div>
  );
}

function Traces({ frame, option }: { frame: number; option: string }) {
  const velocity = option === "velocity",
    gaps = option === "lower";
  const Y = (n: number) => (velocity ? 240 - n * 48 : gaps ? 240 - n * 43 : 20 + n * 27);
  const X = (n: number) => 58 + n * 0.092;
  return (
    <svg
      viewBox="0 0 638 306"
      className={s.plot}
      role="img"
      aria-label={
        velocity
          ? "속도는 가운데서 가장 빠르고 바닥에서 줄어든다"
          : gaps
            ? "바닥과 남은 거리가 줄어든다"
            : "자유 표면 방울이 더 빨리 기준선을 지난다"
      }
    >
      <g fill="#aeb6c0" fontSize={16}>
        {(velocity || gaps ? [0, 1, 2, 3, 4] : [0, 3, 6, 7, 9]).map((z) => (
          <g key={z}>
            <path stroke="#2a3941" d={"M51 " + Y(z) + "H615"} />
            <text x={38} textAnchor="end" y={Y(z) + 5}>
              {z}
            </text>
          </g>
        ))}
        {[0, 1, 2, 3, 4, 5, 6].map((n) => (
          <g key={n}>
            <path stroke="#253039" d={"M" + X(n * 1000) + " 18V264"} />
            <text x={X(n * 1000)} y={290} textAnchor="middle">
              {n}
              {n === 6 ? " s" : ""}
            </text>
          </g>
        ))}
      </g>
      <path stroke="#c9d4dd" strokeWidth={1} strokeDasharray="4 5" d={"M" + X(frame * 40) + " 17V265"} />
      {states.map((free, i) => {
        const data = timing(free).series,
          color = free ? blue : copper;
        const time = frameOf(frame, free) * 40;
        const a = transit(time, free);
        return (
          <g key={i}>
            <polyline
              fill="none"
              stroke={color}
              points={data.map((p) => F(X(p[0])) + "," + F(Y(p[velocity ? 6 : gaps ? 3 : 4]))).join(" ")}
              strokeWidth={3}
            />
            <circle
              r={6}
              cx={X(time)}
              cy={Y(velocity ? a.velocity : gaps ? a.lower : a.mid)}
              fill={color}
              stroke="#15191c"
              strokeWidth={2}
            />
          </g>
        );
      })}
    </svg>
  );
}

export function Travel() {
  const [frame, set] = useState(22),
    [run, play] = useState(false),
    [speed, rate] = useState("1"),
    [lines, mark] = useState(true),
    [metric, choose] = useState("mid");
  const initial = useRef(0);
  useEffect(() => {
    if (!run) return;
    const start = performance.now();
    const timer = window.setInterval(() => {
      const k = initial.current + Math.floor(((performance.now() - start) * Number(speed)) / 40);
      set(Math.min(k, frames - 1));
      if (k >= frames - 1) play(false);
    }, 20);
    return () => clearInterval(timer);
  }, [run, speed]);
  function go(k: number) {
    play(false);
    set(k);
  }
  function start() {
    if (!run) {
      initial.current = frame === frames - 1 ? 0 : frame;
      set(initial.current);
    }
    play(!run);
  }
  const title =
    metric === "mid" ? "윤곽의 중간 높이 · mm" : metric === "lower" ? "바닥에 남은 틈 · mm" : "질량중심 속도 · mm/s";
  return (
    <div className={s.bench}>
      <div className="picks">
        <button onClick={start} aria-pressed={run}>
          {run ? "멈춤" : frame === frames - 1 ? "처음부터 재생" : "두 장면 재생"}
        </button>
        {["0.25", "1"].map((a) => (
          <button
            key={a}
            aria-pressed={speed === a}
            onClick={() => {
              initial.current = frame;
              rate(a);
            }}
          >
            {a}배속
          </button>
        ))}
        <button onClick={() => mark(!lines)} aria-pressed={lines}>
          눈금과 위치
        </button>
      </div>
      <div className={s.frames}>
        {states.map((free, i) => {
          const last = frameOf(frame, free),
            m = transit(last * 40, free);
          return (
            <figure key={i}>
              <div className={s.eyeline}>
                <b className={free ? s.blue : s.orange}>{names[i]}</b>
                <span>
                  {F(m.t * 0.001)} s{last < frame ? " · 끝" : ""}
                </span>
              </div>
              <Film free={free} frame={frame} gates={lines} lines={lines} />
              <figcaption>
                <span className={s.digits}>{F(m.mid)} mm</span> 지점
                <br />
                중심 속도 <span className={s.digits}>{F(m.velocity)} mm/s</span>
              </figcaption>
            </figure>
          );
        })}
      </div>
      <Range
        name="두 영상의 시각"
        min={0}
        max={frames - 1}
        value={frame}
        onChange={go}
        format={(i) => F(i / 25) + " s · " + (i + 1) + " / " + frames}
      />
      <div className={s.actions}>
        {[
          ["출발", 0],
          ["0.6초", 15],
          ["1.44초", 36],
          ["2.08초", 52],
          ["마지막", frames - 1],
        ].map(([label, f]) => (
          <button key={label} className="btn" onClick={() => go(+f)}>
            {label}
          </button>
        ))}
      </div>
      <div className={s.stage}>
        <Choice
          name="그래프 세로축"
          value={metric}
          options={{ mid: "윤곽의 중간 높이 · mm", velocity: "질량중심 속도 · mm/s", lower: "바닥에 남은 틈 · mm" }}
          onChange={choose}
        />
        <Traces frame={frame} option={metric} />
      </div>
      <div className={s.legend}>
        <span className={s.orange}>표면 고정</span>
        <span className={s.blue}>표면 자유</span>
      </div>
      <div className={s.caption}>
        {title}. 가로축은 출발 후 흐른 초입니다. 영상은 초당 25장으로 렌더링했습니다. 각 계산이 끝나기 전 마지막
        프레임을 유지합니다. 색 막대는 계산한 위끝과 아래끝의 중간입니다.
      </div>
    </div>
  );
}

const studies = [
  "ref",
  "standard",
  "inner",
  "outer",
  "early",
  "sphere",
  "light",
  "high",
  "short",
  "half",
  "first",
  "coarse",
  "dense",
  "volume",
];
const studyNames = [
  "기준 · 세밀한 계산",
  "표준 격자",
  "옆벽을 좁게",
  "옆벽을 넓게",
  "틈 61 µm부터",
  "완전한 구부터",
  "형상 14차",
  "형상 36차",
  "시간 10 ms",
  "시간 5 ms",
  "시간 1차",
  "성긴 격자",
  "조밀한 격자",
  "적분점 추가",
];
const hints = [
  "회전에 대칭인 원통으로 바꿉니다. 원통 밑면의 면적은 원래 직사각형과 같습니다.",
  "한 가지씩 조건을 바꿀 때 비교할 기본값입니다. 계산량을 줄인 격자입니다.",
  "직사각형 안에 꼭 들어가는 원통입니다. 기름이 위로 지나갈 통로가 좁습니다.",
  "모서리를 모두 감싸는 원통입니다. 실제 네모난 용기의 오차 범위를 보증하는 두 값은 아닙니다.",
  "원래 단면을 앞선 시점에서 가져왔습니다. 시간을 비교할 때는 표준 격자의 3~6 mm 구간을 보세요. 격자와 형상 차수도 달라집니다.",
  "처음 질량중심만 맞춘 구입니다. 천장 쪽 끝이 더 짧아 처음부터 0.4 mm 이상 비어 있습니다.",
  "늘어난 끝의 가파른 곡률이 제대로 표현되는지 살핍니다.",
  "같은 격자에서 형상에만 더 많은 자유도를 줍니다.",
  "처음 작은 간격으로 출발한 뒤 한 번에 갈 수 있는 최대 시간을 줄입니다.",
  "표준 격자를 유지하고 최대 시간 간격을 4분의 1로 줄입니다.",
  "직전의 한 단계만 쓰는 방식입니다. 이때 비율이 얼마나 움직이는지 보세요.",
  "유체와 방울 표면을 모두 적은 수의 변수로 계산합니다.",
  "표준보다 유체의 격자 수와 방울 형상의 차수를 함께 늘립니다.",
  "각 사각형에서 4×4개 대신 5×5개의 점으로 적분합니다.",
];
export function Trials() {
  const [which, set] = useState("0"),
    [temp, T] = useState("3");
  const ref = info.temps[+temp],
    stretch = ref.mu / info.scale.mu;
  const selected = states.map((f) => info.trials.find((v) => v.key === studies[+which] + (f ? "-free" : "-held"))!);
  const a = selected[0];
  return (
    <div className={s.bench}>
      <div className={s.duo}>
        <Choice name="계산 조건" value={which} options={options(studyNames)} onChange={set} />
        <Choice
          name="오일 점도에 적용할 온도"
          value={temp}
          options={options(info.temps.map((t) => t.t + " °C"))}
          onChange={T}
        />
      </div>
      <div className={s.caption}>
        {hints[+which]} 반지름 {F(a.R_mm)} mm, 격자 {a.nr} × {a.nt}, 형상 {a.modes}차, 최대 간격 {a.step * 1000} ms.
      </div>
      <Metrics
        items={[
          ["점도", F(ref.mu), "Pa·s"],
          ["시간 배수", F(stretch, 3), "×"],
          ["국소 발산 지표", F(Math.max(...selected.map((r) => r.divergence)), 4)],
        ]}
      />
      {selected.map((r, i) => (
        <div key={r.key} className={s.stage}>
          <div className={s.eyeline}>
            <b className={i ? s.blue : s.orange}>{names[i]}</b>
            <span>비율 {F(r.ratio, 4)}</span>
          </div>
          <div className={s.ruler}>
            {["중앙까지", "3 → 6 mm", "6 → 7 mm", "바닥 0.1 mm 앞"].map((k, j) => {
              const v = [r.centre, r.sweep, r.tail, r.close][j] * stretch;
              return (
                <div style={{ display: "contents" }} key={k}>
                  <span>{k}</span>
                  <div>
                    <div className={s.track}>
                      <div
                        className={s.ribbon}
                        style={{ background: i ? blue : copper, width: Math.min(100, (100 * v) / 8) + "%" }}
                      />
                    </div>
                    <span className={s.digits}>{F(v, 3)} s</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
      <div className={s.caption}>
        모든 막대의 끝은 8초입니다. 중앙은 질량중심으로, 두 부분 구간은 윤곽의 중간으로 잽니다. 점도만 변경합니다.
        밀도·계면장력·산화막·응고 이력은 고정했습니다. 실제로 18 °C에서도 액체인지 별도로 확인해야 합니다.
      </div>
    </div>
  );
}
