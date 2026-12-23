"use client";
import { useState, useRef, useEffect } from "react";
import { Range, Choice } from "../../study/Controls";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";
import { f, pct, short } from "../charts";
import css from "./lift.module.css";
import type { Trial } from "./model";
import { rows } from "./model";
import images from "../meridian-maps.json";

const descriptions: Record<string, string> = { bare: "차폐만", all: "가까운 전극", pair: "옆면 두 띠" };
const scenes = images.maps.map((v) => {
  const r = rows[v.i];
  const note =
    r.family === "sharp" ? (r.inner ? "고리 · 세밀" : "원 · 세밀") : r.disk === 1 ? "작은 원" : "원";
  return { ...v, r, label: descriptions[r.name] + " · " + (r.q > 0 ? "+" : "−") + "40 · " + note };
});
const options = Object.fromEntries(scenes.map((t, i) => [i, t.label]));
const tones = [
  [11, 16, 24],
  [24, 53, 82],
  [49, 130, 150],
  [244, 174, 75],
  [255, 245, 206],
];
const h = images.h;
const span = (a: number, log: boolean) => (log ? Math.log1p(100 * a) : a);
function Raster({
  surface,
  t,
  maximum,
  log,
  x,
  z,
  change,
}: {
  surface: number[][];
  t: Trial;
  maximum: number;
  log: boolean;
  x: number;
  z: number;
  change: (x: number, y: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = surface[0].length * 2,
    high = surface.length;
  useEffect(() => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const pixels = ctx.createImageData(w, high);
    surface.forEach((r, j) =>
      r.forEach((v, i) => {
        const c = (4 * span(v, log)) / span(maximum, log),
          a = Math.min(3, Math.floor(c)),
          blend = c - a;
        const rgb = tones[a].map((n, k) => n * (1 - blend) + tones[a + 1][k] * blend);
        for (const col of [w / 2 + i, w / 2 - i - 1])
          pixels.data.set([...rgb, 255], 4 * (w * (high - 1 - j) + col));
      }),
    );
    ctx.putImageData(pixels, 0, 0);
  }, [surface, w, high, maximum, log]);
  const cx = w / 2;
  return (
    <div
      className={css.map}
      onPointerMove={(e) => {
        if (e.pointerType === "touch") return;
        const b = e.currentTarget.getBoundingClientRect();
        change(
          Math.floor(((e.clientX - b.left) / b.width) * w),
          high - 1 - Math.floor(((e.clientY - b.top) / b.height) * high),
        );
      }}
      onPointerDown={(e) => {
        const b = e.currentTarget.getBoundingClientRect();
        change(
          Math.floor(((e.clientX - b.left) / b.width) * w),
          high - 1 - Math.floor(((e.clientY - b.top) / b.height) * high),
        );
      }}
    >
      <canvas
        width={w}
        height={high}
        ref={ref}
        role="img"
        aria-label="방울 주위에서 발생한 전자 충돌의 정면 투영"
      />
      <svg aria-hidden="true" viewBox={"0 0 " + w + " " + high}>
        <circle
          cx={cx}
          cy={high - t.d / h}
          r={0.98 / h}
          strokeDasharray="2 2"
          className={css.cross}
          opacity=".86"
        />
        {[-1, 1].map((d) => (
          <path
            key={d}
            d={"M" + (cx + (d * t.inner) / h) + " " + (high - 0.92) + "H" + (cx + (d * t.disk) / h)}
            strokeWidth="1.85"
            stroke="#f17b76"
          />
        ))}
        <path
          className={css.cross}
          opacity=".72"
          d={"M" + (x + 0.5) + " 0V" + high + " M0 " + (high - z - 0.5) + "H" + w}
        />
        <path className={css.cross} d="M5 8H25M5 7V9M25 7V9" />
      </svg>
    </div>
  );
}

export default function Maps() {
  const get = (i: number) => scenes.findIndex((t) => t.i === i);
  const [l, L] = useState(get(338)),
    [r, R] = useState(get(340)),
    [q, Q] = useState(0),
    [log, on] = useState(true);
  const [[x, z], locate] = useState([101, 13]);
  const current = [scenes[l], scenes[r]];
  const scale = Math.max(...current.map((t) => Math.max(...t.projection[q].flat())));
  const change = (i: number, j: number) =>
    locate([Math.max(0, Math.min(159, i)), Math.max(0, Math.min(99, j))]);
  const reverse = (p: number) => (log ? Math.expm1(p * span(scale, true)) / 100 : p * scale);
  return (
    <div className={s.plot}>
      <div className="picks">
        {[
          [2, 4],
          [338, 340],
          [340, 344],
          [101, 338],
        ].map(([a, b], i) => (
          <button
            key={i}
            aria-pressed={l === get(a) && r === get(b)}
            onClick={() => {
              L(get(a));
              R(get(b));
            }}
          >
            {["전극 이동", "원과 고리", "고리 부호 반전", "원 크기"][i]}
          </button>
        ))}
      </div>
      <div className={p.two}>
        <Choice name="왼쪽 투영" options={options} value={String(l)} onChange={(t) => L(+t)} />
        <Choice name="오른쪽 투영" options={options} value={String(r)} onChange={(t) => R(+t)} />
      </div>
      <div className="picks">
        <button aria-pressed={!q} onClick={() => Q(0)}>
          3p 들뜸
        </button>
        <button aria-pressed={q === 1} onClick={() => Q(1)}>
          양전하 생성
        </button>
        <button aria-pressed={log} onClick={() => on(!log)}>
          약한 부분 확대
        </button>
      </div>
      <div className={css.maps}>
        {current.map((t, i) => {
          const a = t.projection[q],
            k = x < 80 ? 79 - x : x - 80;
          return (
            <div key={i}>
              <h4>{t.label}</h4>
              <Raster surface={a} t={t.r} maximum={scale} log={log} x={x} z={z} change={change} />
              <span className={css.read}>선택점 {short(a[z][k])} /mm²</span>
              <div className="hint">
                전체 {f(q ? t.r.ions : t.r.threeP)}회 상당 · 화면 안 {pct(t.fraction[q])}
              </div>
            </div>
          );
        })}
      </div>
      <div className={css.strip} />
      <div className={css.ticks}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <span key={t}>{short(reverse(t))}</span>
        ))}
      </div>
      <div className={p.two}>
        <Range
          name="투영 가로 위치"
          value={x}
          min={0}
          max={159}
          unit="mm"
          format={(t) => f((t - 79.5) * h, 3)}
          onChange={(t) => change(t, z)}
        />
        <Range
          name="투영 높이"
          value={z}
          min={0}
          max={99}
          unit="mm"
          format={(t) => f((t + 0.5) * h, 3)}
          onChange={(t) => change(x, t)}
        />
      </div>
      <p className="hint">
        전자 한 개를 출발시켰을 때 정면 면적 1 mm²당 사건 수입니다. 위쪽 눈금 1 mm, 점선은 구의 외곽, 아래
        붉은 선은 전하가 놓인 폭입니다. 같은 두 그림에 같은 척도를 적용하며 장면을 바꾸면 최대 눈금도
        바뀝니다. 확대는 log(1 + 100 × 값)입니다. 픽셀 하나의 최대값은 표본 수에 민감합니다.
      </p>
    </div>
  );
}
