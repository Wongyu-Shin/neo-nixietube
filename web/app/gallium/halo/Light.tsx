"use client";
import { useEffect, useRef, useState } from "react";
import { Choice, Metrics, Range } from "../../study/Controls";
import {
  angles,
  ext,
  choices,
  scenesText,
  scenes,
  F,
  pct,
  prismRay,
  factor,
  scan,
  step,
  view,
  reading,
} from "./model";
import { capture } from "./raster";
import v from "../orbit/drum.module.css";
import s from "./halo.module.css";

const blue = "#7adfdf",
  gold = "#ffae69";
const positions = choices(angles.map((x) => x + "°"));

export function Spectrum() {
  const [angle, turn] = useState(0),
    [gap, move] = useState(300);
  const X = (h: number) => 43 + (h * 367) / 1500,
    Y = (r: number) => 234 - r * 198;
  const light = reading(angle, gap);
  const all = scan[angle];
  const peak = all.indexOf(Math.max(...all)) * step;
  const matches = all.slice(1).flatMap((y, i) => {
    const first = 1 - all[i],
      last = 1 - y;
    if (first === last || light < Math.min(first, last) || light > Math.max(first, last)) return [];
    const q = (i + (light - first) / (last - first)) * step;
    return Math.abs(q - gap) < 1 ? [] : [q];
  });
  return (
    <div className={v.lab}>
      <div className={v.pair}>
        <Choice name="유리 안 입사각" value={String(angle)} options={positions} onChange={(q) => turn(+q)} />
        <Range name="오일 틈" min={0} max={1500} step={1} value={gap} onChange={move} unit="nm" />
      </div>
      <div className="picks">
        {[
          [0, "오일 0"],
          [peak, "가장 어둡게"],
          [561, "8시간 기준"],
          [1000, "1 µm"],
        ].map(([n, t]) => (
          <button key={n} onClick={() => move(+n)} aria-pressed={gap === n}>
            {t}
          </button>
        ))}
      </div>
      <div className={v.chart}>
        <svg
          className={v.diagram}
          viewBox="0 0 430 290"
          role="img"
          aria-label="오일막 두께에 따른 붉은 편광의 반사율"
        >
          <text x={43} y={21} className={v.name}>
            반사율 %
          </text>
          {[0, 0.25, 0.5, 0.75, 1].map((z) => (
            <g key={z}>
              <path d={"M43 " + Y(z) + "H410"} stroke="#30404e" />
              <text x="37" y={Y(z) + 4} textAnchor="end">
                {z * 100}
              </text>
            </g>
          ))}
          {[0, 300, 600, 900, 1200, 1500].map((h) => (
            <text key={h} x={X(h)} y="254" textAnchor="middle">
              {h}
            </text>
          ))}
          {scan.map((p, i) => (
            <polyline
              key={i}
              points={p.map((r, j) => F(X(j * step), 2) + "," + F(Y(1 - r), 2)).join(" ")}
              fill="none"
              stroke={i === angle ? blue : "#667887"}
              opacity={i === angle ? 1 : 0.47}
              strokeWidth={i === angle ? 2.65 : 1}
            />
          ))}
          <path
            d={"M43 " + Y(light) + "H410M" + X(gap) + " 234V" + Y(light)}
            stroke={gold}
            strokeWidth="1.4"
            strokeDasharray="5 4"
          />
          <circle cx={X(gap)} cy={Y(light)} fill={gold} stroke="#fff" r="4.5" />
          {matches.map((q) => (
            <circle key={q} cx={X(q)} cy={Y(light)} fill="#0f141b" stroke={gold} strokeWidth="2" r="5" />
          ))}
          <text x="218" y="279" className={v.name} textAnchor="middle">
            오일 두께 nm
          </text>
        </svg>
      </div>
      <Metrics
        items={[
          ["선택한 반사율", pct(light, 2)],
          ["최소점", peak, "nm"],
          ["그때 반사율", pct(reading(angle, peak), 2)],
          ["오일 0일 때", pct(reading(angle, 0), 2)],
        ]}
      />
      <p className={v.note}>
        {matches.length
          ? "빈 원의 약 " + F(matches[0], 1) + " nm에서도 같은 밝기입니다."
          : "선택한 밝기에서는 그림에 멀리 떨어진 두 번째 교점이 없습니다."}{" "}
        청록색은 {angles[angle]}°, 가는 회색은 나머지 각도의 계산입니다.
      </p>
    </div>
  );
}

export function Bench() {
  const [i, set] = useState(4);
  const X = (x: number) => 215 + 7 * x,
    Y = (y: number) => 75 + 7 * y;
  const pt = (x: number, y: number) => F(X(x), 2) + "," + F(Y(y), 2);
  const q = prismRay(i);
  const ray = (d: number) => {
    const right = prismRay(i, 25, d),
      left = prismRay(i, 25, -d);
    return [
      pt(-left.outerX, left.outerY),
      pt(-left.x, left.y),
      pt(d, 0),
      pt(right.x, right.y),
      pt(right.outerX, right.outerY),
    ].join(" ");
  };
  return (
    <div className={v.lab}>
      <Choice name="측정 프리즘 각도" value={String(i)} options={positions} onChange={(n) => set(+n)} />
      <svg
        className={v.diagram}
        viewBox="0 0 430 238"
        role="img"
        aria-label="직각 프리즘의 두 빗면으로 들어오고 나가는 광선의 각도"
      >
        <polygon
          points={[pt(-q.half, 0), pt(q.half, 0), pt(0, q.half)].join(" ")}
          stroke="#72bdec"
          fill="#243b51"
          strokeWidth="1.6"
        />
        <path d={"M" + X(-10) + " 42V75H" + X(10) + "V42"} stroke="#86d2dd" fill="#17353d" strokeWidth="2" />
        <path d="M204 74 Q198 72 202 62 C206 46 224 46 228 62 Q232 72 226 74Z" fill="#c4cfda" />
        <path d="M215 75V156" strokeDasharray="3 5" stroke="#b0bdca" />
        <path d="M204 75H226" stroke={gold} strokeWidth="3.1" />
        {[-1.5, 1.5].map((d) => (
          <polyline key={d} points={ray(d)} stroke={gold} strokeWidth=".9" opacity=".56" fill="none" />
        ))}
        <polyline points={ray(0)} fill="none" stroke="#ff7656" strokeWidth="1.8" />
        <text x="23" y={Y(q.outerY) - 12} className={v.gold}>
          입사
        </text>
        <text x="407" textAnchor="end" y={Y(q.outerY) - 12} className={v.gold}>
          검출
        </text>
        <text x="215" y={28} textAnchor="middle" className={v.name}>
          창 폭 3 mm
        </text>
        <text x="191" y={114} textAnchor="end">
          {angles[i]}°
        </text>
        <text x="238" y={114}>
          {angles[i]}°
        </text>
        <text x="215" y={223} textAnchor="middle" className={v.name}>
          두 직각변이 각각 25 mm
        </text>
      </svg>
      <Metrics
        items={[
          ["입구 면의 법선 기준", F(ext[i], 2), "°"],
          ["출구에서 빛의 폭", F(view * factor[i], 3), "mm"],
          ["끝에서 최근접 광선", F(prismRay(i, 25, 1.5).side, 2), "mm"],
          ["수평을 기준으로", F(ext[i] - 45, 2), "°"],
        ]}
      />
      <p className={v.caption}>
        마지막 값은 나오는 빛의 방향입니다. 양수면 위로 향합니다. 빛이 지나가는 꼭짓점 부근에서 모따기와
        고정틀이 광선을 가리는지 확인합니다.
      </p>
    </div>
  );
}

function Slice({ scene, index, crop }: { scene: number; index: number; crop: number[][] }) {
  const q = scenes[scene],
    values = q.image[index];
  const source = values
    .map((x, j) => [1000 * (q.start + q.dr * j), x])
    .filter(([r]) => r >= 810 && r <= 1050);
  const x = (r: number) => 36 + (r - 810) * 1.55;
  const y = (p: number) => 144 - 104 * p;
  const line = (data: number[][]) => data.map(([r, p]) => F(x(r), 2) + "," + F(y(p), 2)).join(" ");
  return (
    <div className={v.chart}>
      <svg
        viewBox="0 0 430 192"
        className={v.diagram}
        role="img"
        aria-label="방울 중심에서 위로 향하는 반경의 원래 반사광 감소와 촬영 후 값 비교"
      >
        <text x="36" y="22" className={v.blue}>
          원래 감소율 %
        </text>
        <text x="407" y="22" textAnchor="end" className={v.gold}>
          촬영한 값
        </text>
        {[0, 0.5, 1].map((k) => (
          <g key={k}>
            <text x={31} textAnchor="end" y={y(k) + 4} className={v.tiny}>
              {k * 100}
            </text>
            <path d={"M36 " + y(k) + "H408"} stroke="#334451" />
          </g>
        ))}
        <polyline points={line(source)} stroke={blue} fill="none" strokeWidth="2.6" />
        <polyline points={line(crop)} stroke={gold} strokeWidth="2" strokeDasharray="4 4" fill="none" />
        {[810, 870, 930, 990, 1050].map((k) => (
          <text key={k} x={x(k)} y={162} textAnchor="middle" className={v.tiny}>
            {k}
          </text>
        ))}
        <text x="220" y={182} textAnchor="middle">
          위쪽 고리까지의 거리 µm
        </text>
      </svg>
    </div>
  );
}

export function Camera() {
  const [scene, change] = useState(1),
    [a, choose] = useState(0),
    [sigma, blur] = useState(8),
    [dx, slide] = useState(0),
    [boost, scale] = useState(1);
  const [result, set] = useState<{ loss: number; peak: number; crop: number[][] } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const task = requestAnimationFrame(() => {
      const ctx = canvas.current?.getContext("2d");
      if (!ctx) return;
      const { n, data, peak, loss } = capture(scene, a, sigma, dx);
      const picture = ctx.createImageData(n, n);
      for (let i = 0; i < n * n; i++) {
        const x = Math.max(0, 1 - boost * data[i]);
        // The display uses sRGB. The integrals always use linear power.
        const grey = Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055));
        picture.data.set([grey, grey, grey, 255], 4 * i);
      }
      ctx.putImageData(picture, 0, 0);
      const x = Math.floor(n * (0.5 + dx / view));
      const crop = Array.from({ length: n }, (_, j) => [
        1000 * view * (0.5 - (j + 0.5) / n),
        data[j * n + x],
      ]).filter(([r]) => r >= 810 && r <= 1050);
      set({ loss, peak, crop });
    });
    return () => cancelAnimationFrame(task);
  }, [scene, a, sigma, dx, boost]);
  const q = scenes[scene],
    loss = q.loss[a],
    changePct = result ? result.loss / loss - 1 : 0;
  return (
    <div className={v.lab}>
      <div className={v.pair}>
        <Choice
          name="바닥 단면"
          value={String(scene)}
          options={choices(scenesText)}
          onChange={(n) => change(+n)}
        />
        <Choice name="촬영 입사각" value={String(a)} options={positions} onChange={(n) => choose(+n)} />
        <Range name="렌즈 흐림" value={sigma} min={0} max={24} unit="µm" onChange={blur} />
        <Range
          name="가로 치우침"
          value={dx}
          min={0}
          max={0.8}
          step={0.01}
          unit="mm"
          format={(n) => F(n, 2)}
          onChange={slide}
        />
      </div>
      <div className="picks">
        <button
          onClick={() => {
            change(1);
            choose(0);
            blur(0);
            slide(0);
            scale(1);
          }}
        >
          선명한 고리
        </button>
        <button
          onClick={() => {
            change(1);
            choose(0);
            blur(24);
            slide(0);
            scale(1);
          }}
        >
          흐린 고리
        </button>
        <button
          onClick={() => {
            change(1);
            choose(0);
            blur(8);
            slide(0.7);
            scale(1);
          }}
        >
          잘린 고리
        </button>
        <button
          onClick={() => {
            change(5);
            choose(0);
            blur(0);
            slide(0);
            scale(1);
          }}
        >
          고리 두 줄
        </button>
      </div>
      <div className={s.maps}>
        <canvas
          ref={canvas}
          className={s.camera}
          width="384"
          height="384"
          role="img"
          aria-label="광량 손실 분포를 유리면으로 환산한 3 mm 정사각형 시야"
        />
        <Metrics
          items={[
            ["국소 최대 감소", result ? pct(result.peak, 2) : "…"],
            ["전체 시야의 감소", result ? pct(result.loss / 9, 4) : "…"],
            ["합계 환산 넓이", result ? F(result.loss, 6) : "…", "mm²"],
            ["원래 넓이와 차이", result ? pct(changePct, 4) : "…"],
          ]}
        />
      </div>
      <div className="picks">
        {[1, 5, 25, 100].map((x) => (
          <button key={x} onClick={() => scale(x)} aria-pressed={x === boost}>
            대비 {x}배
          </button>
        ))}
      </div>
      <Slice scene={scene} index={a} crop={result?.crop ?? []} />
      <p className={v.caption}>
        고리 위쪽을 가로지르는 밝기를 확대했습니다. ‘고리 두 줄’에서 청록색 봉우리는 약 908 µm와 953 µm에
        있습니다. 렌즈 흐림을 높이면 두 봉우리가 어떻게 보이는지 확인해 보세요.
      </p>
      <p className={v.note} data-bad={Math.abs(changePct) > 0.02}>
        {Math.abs(changePct) > 0.02
          ? "중심과 테두리를 먼저 점검하세요. 현재 합계는 기준에서 2% 넘게 벗어납니다."
          : "합계와 화면에서 가장 어두운 점은 흐림에 다르게 반응합니다."}{" "}
        대비 조절은 화면에만 적용합니다.
      </p>
      <p className={v.caption}>
        위에서 본 길이로 환산하면 흐림의 표준편차는 가로 {F(sigma / factor[a], 1)} µm, 세로 {sigma} µm입니다.
        3 mm 영역을 가로세로 384칸으로 그렸습니다. 광학 표의 정밀 검사는 별도 640칸 계산입니다.
      </p>
    </div>
  );
}
