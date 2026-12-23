"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import motion from "./motion.json";
import shapes from "./shapes.json";
import { profile, type Profile, type Trace } from "./solid";
import type { World, Stage } from "./display";
import { Switch, cool, warm, purple, f, Plot } from "../tilt/Chart";
import s from "../loupe/loupe.module.css";
import c from "./peel.module.css";
import d from "../core/slate.module.css";

export type Movie = "1" | "2" | "3";
export const movies = { "2": "② 접촉부 축소", "3": "③ 가는 목", "1": "① 빠른 인장" };
export const records = (j: Movie) => motion[Number(j) - 1].records;
export const trace = (j: Movie, i: number, bright = false) =>
  (shapes[j === "3" && bright ? "bright" : j] as Record<string, Trace>)[String(i)];
const defaultI = { "1": 149, "2": 245, "3": 1025 };
const first = { "1": 130, "2": 80, "3": 250 };
const last = { "1": 165, "2": 274, "3": 1150 };
const path = (p: Profile, side: boolean, scale: number, x: number, y: number) => {
  const radius = side ? p.b : p.r;
  const r = radius.map((v, i) => f(x + scale * (v + (side ? 0 : p.x[i])), 2) + " " + f(y - scale * p.z[i]));
  const l = radius
    .map((v, i) => f(x + scale * (-v + (side ? 0 : p.x[i])), 2) + " " + f(y - scale * p.z[i]))
    .reverse();
  return "M" + [...r, ...l].join("L") + "Z";
};
export function Cross({
  p,
  other,
  side = false,
  scale = 74,
  compare = false,
}: {
  p: Profile;
  other?: Profile;
  side?: boolean;
  scale?: number;
  compare?: boolean;
}) {
  const y = 282,
    x = 260,
    base = p.z[0];
  return (
    <svg
      viewBox="0 0 520 326"
      role="img"
      className={c.cross}
      aria-label="유리 위의 액체 단면과 반 밀리미터 간격 눈금"
    >
      {Array.from({ length: 15 }, (_, j) => (
        <g key={j}>
          <path d={"M" + (x + scale * 0.5 * (j - 7)) + " 0 V" + y} stroke="#23303a" />
          <path d={"M0 " + (y - scale * 0.5 * j) + " H520"} stroke="#23303a" />
        </g>
      ))}
      <rect x={0} y={y} width={520} height={44} fill="#20353e" />
      <path d={path(p, side, scale, x, y)} fill="#8ddfcc25" stroke={cool} strokeWidth={2.2} />
      {other && (
        <path
          d={path(other, side, scale, x, y)}
          strokeWidth={2}
          strokeDasharray="6 4"
          fill="none"
          stroke={compare ? warm : purple}
        />
      )}
      {!base && (
        <path
          d={
            "M" +
            (x + scale * ((side ? 0 : p.x[0]) - (side ? p.b : p.r)[0])) +
            " " +
            y +
            "h" +
            2 * scale * (side ? p.b : p.r)[0]
          }
          stroke={warm}
          strokeWidth={5}
        />
      )}
      <path d={"M12 307 h" + scale} stroke="#d7dee3" strokeWidth={3} />
      <text x={24 + scale} y={313}>
        1 mm
      </text>
      <text x={505} textAnchor="end" y={313}>
        {side ? "가정한 깊이" : "정면 폭"}
      </text>
    </svg>
  );
}

export function Model({ stage }: { stage: Stage }) {
  const el = useRef<HTMLDivElement | null>(null);
  const engine = useRef<World | undefined>(undefined);
  const [status, setStatus] = useState<"load" | "ready" | "lost">("load");
  const [zoom, setZoom] = useState(1);
  const [busy, setBusy] = useState(false);
  const [warn, setWarn] = useState("");
  const [angle, rotate] = useState(-18),
    [film, coat] = useState(3),
    [reflect, show] = useState(true);
  useEffect(() => {
    if (status === "ready") engine.current?.lighting(angle, film, reflect);
  }, [status, angle, film, reflect]);
  useEffect(() => {
    let active = true;
    import("./display")
      .then(({ create }) => {
        if (!active || !el.current) return;
        engine.current = create(el.current, () => setStatus("lost"));
        setStatus("ready");
      })
      .catch(() => {
        if (active) setStatus("lost");
      });
    return () => {
      active = false;
      engine.current?.dispose();
      engine.current = undefined;
    };
  }, []);
  useEffect(() => {
    if (status === "ready") engine.current?.change(stage);
  }, [status, stage]);
  useEffect(() => {
    if (status === "ready") engine.current?.zoom(zoom);
  }, [zoom, status]);
  async function save() {
    setBusy(true);
    setWarn("");
    try {
      const { encodeDrop } = await import("./display");
      const data = await encodeDrop(stage.p);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([data], { type: "model/gltf-binary" }));
      a.download = "egain-m" + stage.movie + "-frame-" + stage.index + ".glb";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    } catch {
      setWarn("이 브라우저에서 GLB를 저장할 수 없습니다. 윤곽 CSV를 이용하세요.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div ref={el} className={c.stage} hidden={status === "lost"}>
        {status === "load" && <span>3D 형상을 계산하고 있습니다</span>}
      </div>
      {status === "lost" ? (
        <>
          <Cross p={stage.p} scale={Math.min(88, 245 / stage.p.z[stage.p.z.length - 1])} />
          <p>3D를 열 수 없어 단면을 표시합니다.</p>
        </>
      ) : (
        <>
          <div className={c.actions}>
            <button onClick={() => engine.current?.aim(0)}>정면</button>
            <button onClick={() => engine.current?.aim(Math.PI / 2)}>옆면</button>
            <button
              onClick={() => {
                setZoom(1);
                engine.current?.aim(-0.54);
              }}
            >
              처음 시점
            </button>
            <button onClick={() => setZoom((x) => Math.max(0.55, x - 0.18))} aria-label="축소">
              −
            </button>
            <button onClick={() => setZoom((x) => Math.min(2.8, x + 0.18))} aria-label="확대">
              ＋
            </button>
            <button onClick={save} disabled={busy}>
              {busy ? "저장 중" : "방울 GLB 저장"}
            </button>
          </div>
          <details className={c.expand}>
            <summary>광원과 유리 반사 조절</summary>
            <label>
              조명의 수평 방향 · {angle}°
              <input
                type="range"
                aria-label="조명의 수평 방향"
                min={-180}
                max={180}
                value={angle}
                onChange={(e) => rotate(+e.target.value)}
              />
            </label>
            <label>
              얇은 막 두께 가정 · {film} nm
              <input
                type="range"
                aria-label="광학 산화막 두께"
                min={0}
                max={10}
                step={0.5}
                value={film}
                onChange={(e) => coat(+e.target.value)}
              />
            </label>
            {!stage.bare && (
              <div className={c.actions}>
                <button type="button" aria-pressed={reflect} onClick={() => show(!reflect)}>
                  {reflect ? "유리 반사상 숨기기" : "유리 반사상 켜기"}
                </button>
              </div>
            )}
            <div className={s.note}>
              공기와 막, 금속 사이에서 세 파장의 반사율을 계산합니다. 막 굴절률은 1.82로 가정합니다. 두께는
              빛에만 영향을 주며 표면의 파단이나 전하를 바꾸지 않습니다.
            </div>
          </details>
        </>
      )}
      {warn && <span role="alert">{warn}</span>}
    </>
  );
}
export default function Gallery() {
  const [movie, setMovie] = useState<Movie>("2");
  const [index, setIndex] = useState(245);
  const [bright, setBright] = useState(true);
  const [smooth, setSmooth] = useState(true);
  const [style, setStyle] = useState<"metal" | "cut" | "stack" | "open">("stack");
  const [shift, setShift] = useState(0.05);
  const [speed, setSpeed] = useState("screen");
  const [play, setPlay] = useState(false);
  const rows = records(movie);
  const tick = rows.findIndex((v) => v.i === index);
  const row = rows[tick];
  const from = first[movie],
    to = last[movie],
    start = rows[0],
    stop = rows[rows.length - 1];
  const step = movie === "3" ? 5 : 1;
  const p = useMemo(() => profile(trace(movie, index, bright), smooth), [movie, index, smooth, bright]);
  const stage = useMemo(
    () => ({
      p,
      index,
      movie,
      pads: movie === "2",
      open: style === "open",
      bare: style === "metal",
      shift,
      center: trace("2", 80).mid,
    }),
    [p, index, movie, style, shift],
  );
  const current = useRef(index);
  function go(i: number) {
    setPlay(false);
    setIndex(i);
    current.current = i;
  }
  function select(j: Movie) {
    setMovie(j);
    go(defaultI[j]);
    setStyle("stack");
  }
  useEffect(() => {
    if (!play) return;
    let id = 0;
    const firstFrame = current.current >= stop.i ? start.i : current.current;
    const rate = movie === "1" || speed === "actual" ? 1 : 20;
    let frame = rows.findIndex((v) => v.i === firstFrame);
    const t0 = rows[frame].time;
    const origin = performance.now();
    function draw(now: number) {
      const t = t0 + (Math.max(0, now - origin) * rate) / 1000;
      while (frame + 1 < rows.length && rows[frame + 1].time <= t) frame++;
      const i = rows[frame].i;
      setIndex(i);
      current.current = i;
      if (frame + 1 < rows.length) id = requestAnimationFrame(draw);
      else setPlay(false);
    }
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [play, start.i, stop.i, rows, movie, speed]);
  const firstTime = rows[0].time;
  return (
    <div className={s.lab + " " + c.labcontrol} data-testid="peel-gallery">
      <div className={s.head}>
        <b>드래그해서 회전하기</b>
        <span>
          영상 {movie} · {row.i}번 · {f(row.time, 2)}초
        </span>
      </div>
      <Switch name="액체 영상" value={movie} change={select} options={movies} />
      <Switch
        name="보기 방식"
        value={style}
        change={setStyle}
        options={
          movie === "2"
            ? { stack: "조립 상태", open: "전극 분리", metal: "방울만", cut: "윤곽 비교" }
            : ({ stack: "조립 상태", metal: "방울만", cut: "윤곽 비교" } as Record<typeof style, string>)
        }
      />
      {style === "cut" ? (
        <Cross p={p} other={profile(trace(movie, from, bright), smooth)} scale={movie === "1" ? 57 : 92} />
      ) : (
        <Model stage={stage} />
      )}
      {style === "cut" && (
        <div className={s.note}>청록색은 현재, 보라색 점선은 {from}번입니다. 주황색은 유리 쪽 폭입니다.</div>
      )}
      <div className={c.timeline}>
        <button
          type="button"
          aria-label={play ? "재생 정지" : "동작 재생"}
          aria-pressed={play}
          onClick={() => setPlay((v) => !v)}
        >
          {play ? "정지" : "재생"}
        </button>
        <input
          type="range"
          min={start.i}
          max={stop.i}
          step={step}
          value={index}
          onChange={(e) => go(+e.target.value)}
          aria-label="복원 프레임"
        />
        <output>
          {index} / {stop.i}
        </output>
      </div>
      <div className={c.actions}>
        <button onClick={() => go(from)}>비교 시작</button>
        <button onClick={() => go(to)}>끝에 가깝게</button>
        {movie === "2" && <button onClick={() => go(276)}>분리 직후</button>}
        {movie !== "1" && (
          <button onClick={() => setSpeed((x) => (x === "screen" ? "actual" : "screen"))}>
            {speed === "screen" ? "20배속 → 실시간" : "실시간 → 20배속"}
          </button>
        )}
      </div>
      <div className={c.metrics}>
        <div>
          <span>{row.gap ? "유리와의 틈" : "접촉부 폭"}</span>
          <b>{f(row.gap || row.diameter, 3)} mm</b>
        </div>
        <div>
          <span>고정부 높이</span>
          <b>{f(row.h, 2)} mm</b>
        </div>
        <div>
          <span>추정 부피</span>
          <b>{f(row.volume, 2)} µL</b>
        </div>
      </div>
      <details className={c.expand}>
        <summary>반사광과 정렬 조건</summary>
        <label>
          표면 표현
          <select value={smooth ? "smooth" : "raw"} onChange={(e) => setSmooth(e.target.value === "smooth")}>
            <option value="smooth">반사용 표면 · 높이 방향으로 다듬음</option>
            <option value="raw">97개 측정 단면 연결</option>
          </select>
        </label>
        {movie === "3" && (
          <label>
            목 부분 밝기 기준
            <select value={bright ? "b" : "p"} onChange={(e) => setBright(e.target.value === "b")}>
              <option value="b">밝은 경계까지 · 244</option>
              <option value="p">수치표의 기준 · 230</option>
            </select>
          </label>
        )}
        {movie === "2" && (
          <label>
            80번 방울 중심에서 전극을 옮긴 거리 · {f(shift, 2)} mm
            <input
              type="range"
              aria-label="고리 중심 이동"
              min={-0.15}
              max={0.15}
              step={0.01}
              value={shift}
              onChange={(e) => setShift(+e.target.value)}
            />
          </label>
        )}
        <p className={s.note}>
          전극은 ②에만 표시합니다. ③의 목에 강한 반사광이 있어 두 가지 판독을 제공합니다. 수치와 그래프는 밝기
          230에서 읽은 원래 윤곽, 입체 표면은 현재 선택한 윤곽을 씁니다. 브라우저에서 입사각에 따른 반사와
          전극 위치를 비교할 수 있습니다. 본문 정지 장면은 유리와 금속 사이에서 빛이 여러 번 오가는 경우까지
          계산합니다.
        </p>
      </details>
      <Plot
        title="위아래 폭의 차이"
        unit="mm"
        lines={[
          ["유리 쪽 폭", warm, rows.map((r) => r.diameter)],
          ["위쪽 폭", purple, rows.map((r) => r.grip)],
          ["높이", cool, rows.map((r) => r.h)],
        ]}
        x={rows.map((r) => r.time)}
        index={tick}
        domain={[f(firstTime, 1) + "초", f(stop.time, 1) + "초"]}
      />
      <p className={s.note}>
        각 점의 시각은 영상 배속으로 환산했습니다.{" "}
        {movie === "1"
          ? "빠른 영상의 125~167번을 보여 줍니다. 175번에서는 위아래가 떨어지고 유리에 금속이 남습니다."
          : movie === "3"
            ? "5장 간격입니다. 위쪽 고정부가 화면 안에 남아 있는 1,250번까지 복원했습니다. 두 부분이 갈라진 것은 1,545번에서 확인됩니다."
            : "마지막 접촉은 274번, 유리와 떨어진 첫 장면은 275번입니다. 0.67초 사이에 일어난 더 빠른 변화는 이 영상에서 분해할 수 없습니다."}
      </p>
    </div>
  );
}
