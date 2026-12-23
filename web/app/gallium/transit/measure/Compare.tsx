"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../../study/Controls";
import { F } from "../../memory/model";
import { camera, locate, type Technique } from "./pixels";
import s from "../transit.module.css";
import { Film } from "../Transit";
import { Estimate } from "./Readout";
import { techniques } from "./measure";
import set from "../../transit-pixels.json";

const cfg = camera(940, 752);
export function Compare() {
  const [free, select] = useState(true),
    [idx, frame] = useState(37),
    [method, change] = useState("snell");
  const [rate, S] = useState(0),
    [cy, C] = useState(0),
    [visible, show] = useState(true);
  const c = { ...cfg, pitch: cfg.pitch * (1 + rate / 100), cy: cfg.cy + cy };
  const t = set[+free].points;
  const pts = t.map((p) => {
    const mid = locate(p, c, method as Technique).mid;
    return { ms: p.ms, mid, err: mid - p.ref };
  });
  const p = pts[idx];
  const max = Math.max(...pts.map((a) => Math.abs(a.err))),
    rms = Math.sqrt(pts.reduce((s, a) => s + a.err * a.err, 0) / pts.length);
  const Y = (v: number) => 130 - (98 * v) / Math.max(max, 0.04);
  const X = (i: number) => 72 + (540 * i) / (t.length - 1);
  function reset() {
    S(0);
    C(0);
    change("snell");
  }
  return (
    <div className={s.bench}>
      <div className="picks">
        {["고정 영상", "자유 영상"].map((v, i) => (
          <button
            key={v}
            aria-pressed={!!i === free}
            onClick={() => {
              select(!!i);
              frame(i ? 37 : 96);
            }}
          >
            {v}
          </button>
        ))}
        <button aria-pressed={visible} onClick={() => show(!visible)}>
          검출선
        </button>
      </div>
      <div className={s.two}>
        <div>
          <Film free={free} frame={idx} edges={visible ? t[idx] : undefined} lines={visible} gates={visible} />
          <div className={s.caption}>
            얇은 노란 선은 위끝·아래끝, 두꺼운 선은 중간입니다. 흰 점선은 기준 카메라에서 계산한 고정 눈금입니다.
          </div>
        </div>
        <div>
          <Range
            name="검출 프레임"
            min={0}
            value={idx}
            onChange={frame}
            max={t.length - 1}
            format={(n) => n + " · " + F(n / 25) + " s"}
          />
          <Metrics
            items={[
              ["읽은 중간 높이", F(p.mid, 3), "mm"],
              ["계산에 쓴 위치", F(t[idx].ref, 3), "mm"],
              ["선택한 장의 차이", F(p.err * 1e3, 1), "µm"],
            ]}
          />
        </div>
      </div>
      <div className={s.stage}>
        <Choice name="픽셀을 거리로 바꾸는 법" value={method} onChange={change} options={techniques} />
        <div className={s.duo}>
          <Range name="앞면 자 배율 오차" min={-3} max={3} value={rate} step={0.05} onChange={S} unit="%" />
          <Range name="용기 중앙의 설정 오차" min={-10} max={10} value={cy} step={0.25} onChange={C} unit="px" />
        </div>
        <div className="picks">
          <button onClick={reset}>보정값 초기화</button>
          {[3, 6, 7].map((k) => (
            <button
              key={k}
              onClick={() =>
                frame(
                  Math.max(
                    0,
                    t.findIndex((a) => a.ref >= k),
                  ),
                )
              }
            >
              {k} mm 부근
            </button>
          ))}
        </div>
        <svg
          className={s.plot}
          viewBox="0 0 640 288"
          role="img"
          aria-label="전체 프레임에서 영상의 중간 위치와 계산 위치의 차이"
        >
          {[-1, 0, 1].map((n) => (
            <g key={n}>
              <path
                d={"M69 " + Y(n * Math.max(max, 0.04)) + "H616"}
                stroke={n === 0 ? "#71808d" : "#2e3e49"}
                strokeDasharray="4 4"
              />
              <text x={58} textAnchor="end" fill="#bfcadb" fontSize={16} y={Y(n * Math.max(max, 0.04)) + 6}>
                {F(n * Math.max(max, 0.04) * 1e3, 0)}
              </text>
            </g>
          ))}
          <polyline
            fill="none"
            stroke="#8cded0"
            strokeWidth={2.5}
            points={pts.map((a, i) => F(X(i)) + "," + F(Y(a.err))).join(" ")}
          />
          <path d={"M" + X(idx) + " 26V246"} stroke="#ffbc8c" strokeWidth={1.5} />
          <circle cx={X(idx)} cy={Y(p.err)} r={5.5} fill="#ffc394" />
          {Array.from({ length: 5 }, (_, i) => (i * (t.length - 1)) / 4).map((v) => (
            <text key={v} x={X(v)} y={268} fontSize={16} fill="#bfccd4" textAnchor="middle">
              {F(v / 25)}
            </text>
          ))}
        </svg>
        <div className={s.caption}>
          가로는 초, 세로는 읽은 위치에서 계산 위치를 뺀 값(µm)입니다. {pts.length}장에서 최대 절댓값 {F(max * 1e3, 1)}{" "}
          µm, 평균 제곱근 오차(RMSE)는 {F(rms * 1e3, 1)} µm입니다. 카메라 설정을 바꾸면 세로축이 바뀝니다.
        </div>
      </div>
      <Estimate rows={pts} name="예제" caption="세 눈금으로 표면 조건 비교" />
    </div>
  );
}
