"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { base } from "../../lab/ui";
import s from "../../study/study.module.css";

import css from "./field.module.css";
import { short, f } from "../charts";
import { useEffect, useMemo, useRef } from "react";
import { metadata, boundary, raster, evaluate, signs, steps } from "./model";

type Pos = [number, number];
const shape = 1.52;
const ranges = [0.5, 0.025, 0.005];
const colors = [
  [194, 251, 255],
  [22, 136, 220],
  [13, 20, 33],
  [230, 108, 34],
  [255, 247, 177],
];
function draw(el: HTMLCanvasElement, at: (u: number, v: number) => number | null, peak: number) {
  const ctx = el.getContext("2d");
  if (!ctx) return;
  const { width: w, height: h } = el;
  const img = ctx.createImageData(w, h);
  const col = img.data;
  let j = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = at((x + 0.5) / w, (y + 0.5) / h);
      if (a === null) {
        const g = (x + y) % 22 < 2 ? 73 : 57;
        col[j++] = g - 9;
        col[j++] = g;
        col[j++] = g + 12;
      } else {
        const t = peak ? 2 + 2 * Math.sign(a) * Math.sqrt(Math.min(1, Math.abs(a / peak))) : 2;
        const i = Math.min(3, Math.floor(t)),
          r = t - i;
        for (let k = 0; k < 3; k++) col[j++] = colors[i][k] * (1 - r) + colors[i + 1][k] * r;
      }
      col[j++] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}
export function Field() {
  const [pose, go] = useState(1),
    [idx, change] = useState(7),
    [sign, mode] = useState("opposite");
  const [side, which] = useState("lower"),
    [zoom, pick] = useState("all");
  const [pos, point] = useState<Pos>([0.55, 0.85]);
  const [image, load] = useState<{ name: string; bytes: ArrayBuffer } | null>(null);
  const [err, fail] = useState("");
  const row = metadata.rows[pose],
    H = row.gap;
  const active = useRef<HTMLCanvasElement>(null);
  const [visible, ready] = useState(false);
  useEffect(() => {
    const el = active.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (e) => {
        if (e.some((i) => i.isIntersecting)) ready(true);
      },
      { rootMargin: "450px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!visible) return;
    const abort = new AbortController();
    fetch(base + "/optics/" + row.name, { signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) throw Error("map");
        const bytes = await response.arrayBuffer();
        raster(bytes, pose, 0, "lower", 6);
        if (!abort.signal.aborted) {
          load({ name: row.name, bytes });
          fail("");
        }
      })
      .catch(() => {
        if (!abort.signal.aborted) fail(row.name);
      });
    return () => abort.abort();
  }, [row, pose, visible]);
  const test = evaluate("thin", sign, "outside", idx, 6).find((r) => r.h === H)!;
  const peak = Math.max(test.hi, -test.lo);
  const full = zoom === "all",
    lower = side === "lower";
  const height = full ? H : ranges[Number(zoom)];
  const right = height * shape,
    left = full
      ? Math.min(1.92, boundary(row, H) + metadata.reach - 0.001 - right)
      : boundary(row, lower ? 0 : H) - right * 0.18;
  const top = full || !lower ? H : height;
  const at = useMemo(() => {
    if (!image || image.name !== row.name) return null;
    const volts = raster(image.bytes, pose, idx, sign, 6);
    return (u: number, v: number) => volts(left + u * right, top - v * height);
  }, [image, row, pose, idx, sign, left, right, top, height]);
  useEffect(() => {
    if (at && active.current) draw(active.current, at, peak);
  }, [at, peak]);
  const [u, v] = pos,
    a = at?.(u, v),
    z = top - v * height,
    r = left + u * right,
    unit = full ? 1 : 1000;
  const move = (x: number, y: number) => point([Math.max(0, Math.min(x, 1)), Math.max(0, Math.min(y, 1))]);
  const mark = full ? 1 : [0.2, 0.01, 0.002][Number(zoom)];
  return (
    <div className={s.plot}>
      <div className={s.panes}>
        <Choice
          name="지도에 표시할 간격"
          options={Object.fromEntries(metadata.rows.map(({ gap }, i) => [i, f(gap) + " mm"]))}
          value={String(pose)}
          onChange={(x) => go(+x)}
        />
        <Choice name="유리의 전하" value={sign} options={signs} onChange={mode} />
        <Choice
          name="확대 범위"
          value={zoom}
          options={{ all: "두 판 사이", "0": "높이 500 µm", "1": "높이 25 µm", "2": "높이 5 µm" }}
          onChange={pick}
        />
        {!full && (
          <Choice
            name="확대할 모서리"
            value={side}
            options={{ lower: "아래 유리", upper: "위 유리" }}
            onChange={which}
          />
        )}
      </div>
      <Range
        name="37%가 남을 때까지 판이 움직인 거리"
        value={idx}
        min={0}
        max={steps.length - 1}
        onChange={change}
        format={(i) => (steps[i] === null ? "계속 남음" : steps[i] + " µm")}
      />
      <div className={css.map}>
        <canvas
          width={836}
          height={550}
          tabIndex={0}
          aria-label="금속을 0 V로 둔 기체 전위 분포. 방향키로 탐침을 이동합니다."
          ref={active}
          onKeyDown={(e) => {
            const d = e.shiftKey ? 0.1 : 0.005;
            if (!e.key.startsWith("Arrow")) return;
            e.preventDefault();
            move(
              u + (e.key === "ArrowRight" ? d : e.key === "ArrowLeft" ? -d : 0),
              v + (e.key === "ArrowUp" ? -d : e.key === "ArrowDown" ? d : 0),
            );
          }}
          onPointerMove={(e) => {
            const b = e.currentTarget.getBoundingClientRect();
            move((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
          }}
          onPointerDown={(e) => {
            const b = e.currentTarget.getBoundingClientRect();
            move((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height);
          }}
        />
        {at ? (
          <>
            <span className={css.target} style={{ top: v * 100 + "%", left: u * 100 + "%" }} />
            <span className={css.scale} style={{ width: (mark / right) * 100 + "%" }}>
              {mark * unit} {full ? "mm" : "µm"}
            </span>
          </>
        ) : (
          <span className={css.cover} role="status">
            {err === row.name
              ? "전위 지도를 가져올 수 없습니다. 아래 계산값은 그대로 볼 수 있습니다."
              : "전위 지도를 불러오고 있습니다."}
          </span>
        )}
      </div>
      <div className={css.ramp} />
      <div className={css.key}>
        <span>{short(-peak)} V</span>
        <span>{short(-peak * 0.25)}</span>
        <span>0</span>
        <span>{short(peak * 0.25)}</span>
        <span>+{short(peak)} V</span>
      </div>
      <div className={css.note}>
        <span>
          중심에서 {f(r, 5)} mm · 바닥에서 {f(z, 5)} mm
        </span>
        <output className={css.readout}>
          {a === undefined ? "…" : a === null ? "금속 안 · 0 V" : short(a) + " V"}
        </output>
      </div>
      <Metrics
        items={[
          ["기체 최저", short(test.lo), "V"],
          ["기체 최고", short(test.hi), "V"],
          ["두 점의 최대 차이", short(test.span), "V"],
        ]}
      />
      <p className={s.quiet}>
        왼쪽 빗금이 액체 금속입니다. 전체 보기의 위아래 경계는 유리입니다. 마우스나 터치로 전위를 읽거나
        지도에서 방향키로 이동하세요. Shift를 함께 누르면 크게 이동합니다. 작은 값도 보이게 색의 위치는 전위
        크기의 제곱근에 비례하며, 조건마다 눈금이 달라집니다.
      </p>
      <p className={s.quiet}>
        각 면에서 처음 6 µC/m², 유리 0.10 mm, 뒷면 공간 5 mm입니다. 지도는 계산점을 보간한 값이고 세 요약
        수치는 기체 계산점 전체에서 직접 구했습니다. 지도 밖의 기체도 포함합니다.
      </p>
    </div>
  );
}
