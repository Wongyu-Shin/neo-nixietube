"use client";
import { useState, useEffect, useRef, type MouseEvent } from "react";
import { Metrics, Range, Choice } from "../../study/Controls";
import { base } from "../../lab/ui";
import { measure, type Observation, type Point, type Mode } from "./model";
import { detect } from "./pixel";
import { Analysis, labels, f, msg } from "./Analysis";
import pix from "../orbit-pixels.json";
import v from "../orbit/drum.module.css";
import s from "./track.module.css";
const blue = "#73e1e0",
  gold = "#ffb375";

export function Eyes() {
  const [index, choose] = useState(0),
    [i, set] = useState(0),
    [dots, show] = useState(true);
  const video = useRef<HTMLVideoElement>(null);
  const data = pix[index],
    row = data.values[i];
  const { w, h } = data.cam,
    r = index ? 67 : 29.5;
  const select = (j: number) => {
    set(j);
    const el = video.current;
    if (el?.readyState) el.currentTime = (j + 0.25) / 20;
  };
  const [err, alert] = useState(false);
  return (
    <div className={v.lab}>
      <div className={s.control}>
        {["2 mm · 글리세롤", "4 mm · 오일"].map((q, j) => (
          <button
            key={q}
            aria-pressed={index === j}
            onClick={() => {
              if (index !== j) {
                set(0);
                choose(j);
                alert(false);
              }
            }}
          >
            {q}
          </button>
        ))}
        <button aria-pressed={dots} onClick={() => show(!dots)}>
          검출선
        </button>
      </div>
      <div className={s.photo} style={{ aspectRatio: w + "/" + h }}>
        <video
          src={base + "/optics/" + data.name + "-flow.mp4"}
          key={index}
          ref={video}
          playsInline
          muted
          preload="auto"
          aria-label="금속 방울의 검출 장면"
          onLoadedMetadata={() => select(i)}
          onError={() => alert(true)}
        />
        {dots && (
          <svg viewBox={"0 0 " + w + " " + h} role="img" aria-label="밝은 호에서 추정한 방울의 중심과 윤곽">
            <polyline
              points={data.values
                .slice(0, i + 1)
                .map((q) => f(q[2]) + "," + f(q[3]))
                .join(" ")}
              fill="none"
              stroke={blue}
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            <circle cx={row[2]} cy={row[3]} r={r + 7} fill="none" stroke={gold} strokeWidth="3" />
            <path
              d={"M" + (row[2] - 11) + " " + row[3] + "h22M" + row[2] + " " + (row[3] - 11) + "v22"}
              stroke="black"
              strokeWidth="6"
            />
            <path
              d={"M" + (row[2] - 11) + " " + row[3] + "h22M" + row[2] + " " + (row[3] - 11) + "v22"}
              stroke={blue}
              strokeWidth="3"
            />
          </svg>
        )}
        <div className={s.frame}>
          #{i} · {f(row[1])} s
        </div>
      </div>
      {err && (
        <p className={v.note} data-bad="true" role="alert">
          영상을 열지 못했습니다. 아래 수치는 미리 검출한 좌표입니다.
        </p>
      )}
      <Range name="검출 장면" min={0} max={data.values.length - 1} value={i} onChange={select} />
      <div className={s.control}>
        <button disabled={!i} onClick={() => select(i - 1)}>
          이전 장면
        </button>
        <button disabled={i === data.values.length - 1} onClick={() => select(i + 1)}>
          다음 장면
        </button>
      </div>
      <Metrics
        items={[
          ["화면 좌표", f(row[2], 1) + " · " + f(row[3], 1), "px"],
          ["중앙 가정 위치", f(row[6]) + " · " + f(row[7]), "mm"],
          ["원래 위치", f(row[10]) + " · " + f(row[11]), "mm"],
          ["둘 사이 거리", f(row[13], 3), "mm"],
        ]}
      />
      <p className={v.caption}>
        청록색 십자가는 밝기 경계에서 추정한 중심입니다. 주황색 원은 찾기 쉽게 윤곽보다 7픽셀 크게 그렸습니다.
        화면 좌표 원점은 왼쪽 위, 밀리미터 좌표 원점은 회전축입니다.
      </p>
    </div>
  );
}

type Mark = Observation & { via: string };
const warn = "브라우저가 이 영상을 읽지 못했습니다. H.264 MP4나 브라우저에서 재생되는 파일을 선택하세요.";
function Clip({ src, demo }: { src: string; demo: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [size, view] = useState({ w: 0, h: 0, len: 0 }),
    [time, set] = useState(0),
    [err, alert] = useState("");
  const [step, move] = useState(0.25),
    [mode, choose] = useState<Mode>(demo ? "orbit" : "drop");
  const [unit, enter] = useState(demo ? "8" : "40"),
    [a, left] = useState<Point | null>(demo ? { x: 259.8, y: 314.1 } : null),
    [b, right] = useState<Point | null>(demo ? { x: 496, y: 314.1 } : null);
  const [radius, change] = useState(5);
  const [what, pick] = useState(demo ? "auto" : "first"),
    [points, record] = useState<Mark[]>([]);
  const [ready, allow] = useState(false);
  const clock = useRef<number | null>(null);
  const meta = (el: HTMLVideoElement) => {
    if (!Number.isFinite(el.duration) || !el.videoWidth || el.duration <= 0 || el.duration > 86400) {
      alert(warn);
      return;
    }
    view({ w: el.videoWidth, h: el.videoHeight, len: el.duration });
    if (el.readyState >= 2 && !el.seeking) allow(true);
  };
  const { w, h, len } = size;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // A cached video can be decoded before hydration attaches the handlers.
    if (el.readyState >= 1) meta(el);
    if (el.error) alert(warn);
    if (!el.requestVideoFrameCallback) return;
    let seq = 0;
    const frame: VideoFrameRequestCallback = (_, meta) => {
      clock.current = meta.mediaTime;
      seq = el.requestVideoFrameCallback(frame);
    };
    seq = el.requestVideoFrameCallback(frame);
    return () => el.cancelVideoFrameCallback(seq);
  }, []);
  function seek(t: number) {
    if (!ref.current || !len) return;
    const at = Math.max(0, Math.min(len, Number(t.toFixed(5))));
    if (at === time && ready) return;
    allow(false);
    clock.current = null;
    ref.current.currentTime = at;
    set(at);
  }
  function fail(x: unknown) {
    alert(msg(x));
  }
  function put(p: Point) {
    if (!ready || !ref.current) return;
    try {
      alert("");
      if (what === "first") {
        left(p);
        pick("second");
        return;
      }
      if (what === "second") {
        right(p);
        pick("mark");
        return;
      }
      if (!a || !b) throw new RangeError("눈금의 두 점을 먼저 찍어 주세요.");
      const scale = { a, b, mm: Number(unit), vertical: mode === "drop" };
      measure(p, scale);
      const video = ref.current;
      const at = clock.current ?? video.currentTime;
      let point = p;
      if (what === "auto") {
        const canvas = document.createElement("canvas");
        const ratio = Math.min(1, 1920 / Math.max(w, h));
        const width = (canvas.width = Math.round(w * ratio)),
          height = (canvas.height = Math.round(h * ratio));
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) throw new Error("픽셀을 읽을 수 없습니다.");
        ctx.drawImage(video, 0, 0, width, height);
        const { data } = ctx.getImageData(0, 0, width, height);
        const gray = new Uint8Array(width * height);
        for (let i = 0; i < gray.length; i++)
          gray[i] = data[4 * i] * 0.299 + data[4 * i + 1] * 0.587 + data[4 * i + 2] * 0.114;
        const seed = { x: (p.x * width) / w, y: (p.y * height) / h };
        const r = (radius * Math.min(width, height)) / 100;
        const q = detect(width, height, gray, r, seed);
        if (Math.hypot(q.x - seed.x, q.y - seed.y) > r * 0.75)
          throw new RangeError("선택점과 검출 위치가 너무 멉니다. 반지름을 바꾸거나 직접 선택하세요.");
        point = { x: (q.x * w) / width, y: (q.y * h) / height };
      }
      const repeated = points.some((u) => Math.abs(at - u.t) < 1e-5);
      if (!repeated && points.length >= 10000) throw new RangeError("최대 10,000점입니다.");
      const fresh = { ...point, t: at, via: clock.current === null ? "seek" : "frame" };
      record((items) => [...items.filter((u) => Math.abs(at - u.t) >= 1e-5), fresh]);
    } catch (e) {
      fail(e);
    }
  }
  function mark(e: MouseEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    put({ x: (w * (e.clientX - r.left)) / r.width, y: (h * (e.clientY - r.top)) / r.height });
  }
  let data: Observation[] = [],
    mistake = "";
  if (a && b)
    try {
      const scale = { a, b, mm: Number(unit), vertical: mode === "drop" };
      measure(a, scale);
      data = points.map((q) => ({ ...measure(q, scale), t: q.t })).sort((r, s) => r.t - s.t);
    } catch (e) {
      mistake = msg(e);
    }
  const font = Math.min(w, h) / 33;
  return (
    <>
      <div className={s.panel}>
        <Choice
          name="영상 속 움직임"
          options={labels}
          value={mode}
          onChange={(m) => {
            choose(m as Mode);
            left(null);
            right(null);
            pick("first");
          }}
        />
        <div className={s.control}>
          <label>
            기준 길이{" "}
            <input
              aria-label="기준 길이"
              type="number"
              value={unit}
              min=".001"
              max="10000"
              step="any"
              onChange={(e) => enter(e.currentTarget.value)}
            />{" "}
            mm
          </label>
        </div>
      </div>
      <p className={v.caption}>
        {mode === "orbit"
          ? "A는 회전축, B는 축의 오른쪽에 있는 기준점입니다."
          : "A는 아래쪽 눈금, B는 그 위에 있는 눈금입니다."}{" "}
        {demo && mode === "orbit" ? "예제는 축과 오른쪽 8 mm 지점을 미리 넣었습니다." : ""} A·B를 옮기면 기록
        전체가 다시 계산됩니다.
      </p>
      <div className={s.control}>
        {[
          ["first", "A 지정"],
          ["second", "B 지정"],
          ["mark", "중심 찍기"],
          ["auto", "윤곽으로 보정"],
        ].map(([k, t]) => (
          <button key={k} aria-pressed={what === k} onClick={() => pick(k)}>
            {t}
          </button>
        ))}
      </div>
      {what === "auto" && (
        <Range
          name="짧은 화면 변 대비 반지름"
          min={1}
          max={25}
          step={0.25}
          unit="%"
          value={radius}
          onChange={change}
        />
      )}
      <div
        className={s.photo}
        style={{ aspectRatio: w ? w + "/" + h : "1.6", width: w ? Math.min(1200, (600 * w) / h) : undefined }}
      >
        <video
          aria-label="분석할 영상"
          src={src}
          ref={ref}
          playsInline
          muted
          preload="auto"
          onLoadedMetadata={(e) => meta(e.currentTarget)}
          onLoadedData={() => allow(true)}
          onSeeked={() => allow(true)}
          onError={() => alert(warn)}
        />
        {!!w && (
          <svg
            className={s.dots}
            viewBox={"0 0 " + w + " " + h}
            aria-label="영상에서 기준점과 방울 위치 지정"
            role="img"
            onClick={mark}
          >
            {a && b && (
              <path
                d={"M" + a.x + " " + a.y + "L" + b.x + " " + b.y}
                stroke={gold}
                strokeWidth={font / 10}
                strokeDasharray={font / 2 + " " + font / 3}
              />
            )}
            {[
              [a, "A"],
              [b, "B"],
            ].map(([p, c]) =>
              typeof p === "object" && p ? (
                <g key={String(c)}>
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={font * 0.37}
                    stroke={gold}
                    fill="none"
                    strokeWidth={font * 0.13}
                  />
                  <text
                    x={p.x + (p.x < w * 0.9 ? font * 0.6 : -font * 1.4)}
                    y={p.y + (p.y < h * 0.9 ? font : -font * 0.55)}
                    fill={gold}
                    fontSize={font * 1.15}
                  >
                    {String(c)}
                  </text>
                </g>
              ) : null,
            )}
            {points.map((q) => (
              <circle
                cx={q.x}
                cy={q.y}
                key={q.t}
                r={font * 0.31}
                fill={blue}
                stroke="#112734"
                opacity={Math.abs(q.t - time) < 0.06 ? 1 : 0.7}
                strokeWidth={font * 0.09}
              />
            ))}
          </svg>
        )}
        <span className={s.frame}>{ready ? f(time, 3) + " s" : "불러오는 중"}</span>
      </div>

      {len > 0 && (
        <>
          <Range
            name="영상 시간"
            min={0}
            max={len}
            step={0.001}
            unit="s"
            value={time}
            format={(v) => f(v, 3)}
            onChange={seek}
          />
          <div className={s.control}>
            <button disabled={!ready || time <= 0} onClick={() => seek(time - step)}>
              이전 시각
            </button>
            <button disabled={!ready || time >= len} onClick={() => seek(time + step)}>
              다음 시각
            </button>
            <button disabled={!points.length} onClick={() => record((p) => p.slice(0, -1))}>
              마지막 점 취소
            </button>
          </div>
          <Choice
            name="시각 이동 간격"
            value={String(step)}
            options={{ "0.05": "0.05초", "0.1": "0.10초", "0.25": "0.25초", "0.5": "0.50초", "1": "1초" }}
            onChange={(n) => move(+n)}
          />
          <p className={v.caption} role="status">
            {!a
              ? "아래 눈금 또는 축 A를 지정하세요."
              : !b
                ? "두 번째 기준점 B를 지정하세요."
                : what === "auto"
                  ? "방울 중심 부근을 누르면 주변 윤곽으로 위치를 보정합니다."
                  : "같은 시각을 다시 찍으면 기록을 바꿉니다."}{" "}
            {points.length > 0 && "마지막 기록 " + f(points[points.length - 1].t, 4) + "초."}{" "}
            {points.some((p) => p.via === "seek") &&
              "표시 프레임 시각을 얻지 못한 점은 재생기의 이동 시각을 썼습니다."}
          </p>
        </>
      )}
      {(mistake || err) && (
        <p role="alert" className={v.note} data-bad="true">
          {mistake || err}
        </p>
      )}
      <Analysis rows={data} mode={mode} filename="video-positions.csv" />
    </>
  );
}
export function Video() {
  const [url, set] = useState("");
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return (
    <div className={v.lab}>
      <div className={s.control}>
        <label className={s.file}>
          휴대폰이나 PC 영상 선택
          <input
            type="file"
            accept="video/*"
            aria-label="측정할 영상"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) set(URL.createObjectURL(file));
              e.target.value = "";
            }}
          />
        </label>
        <button disabled={!url} onClick={() => set("")}>
          기본 예제로 돌아가기
        </button>
      </div>
      <p className={v.caption}>
        파일은 이 탭 안에서만 읽습니다. 다른 영상으로 바꾸면 지금 찍은 점은 사라집니다. 먼저 위치 CSV를
        저장하세요.
      </p>
      <Clip key={url} src={url || base + "/optics/orbit-flow.mp4"} demo={!url} />
    </div>
  );
}
