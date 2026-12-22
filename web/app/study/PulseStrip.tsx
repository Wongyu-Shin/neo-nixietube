"use client";
import { useEffect, useState } from "react";
import pulse from "../gallium/pulse-light.json";
import { Range } from "./Controls";
import s from "./study.module.css";

export default function PulseStrip({
  frame,
  change,
  locked,
}: {
  frame: number;
  change: (i: number) => void;
  locked: boolean;
}) {
  const [playing, play] = useState(false);
  useEffect(() => {
    if (!playing || locked) return;
    const id = window.setTimeout(() => {
      if (frame < 15) change(frame + 1);
      else play(false);
    }, 340);
    return () => window.clearTimeout(id);
  }, [playing, frame, change, locked]);
  const current = pulse[frame];
  return (
    <div>
      <div className={s.toolbar}>
        <button
          type="button"
          disabled={locked}
          aria-pressed={playing && !locked}
          onClick={() => {
            if (!playing && frame === 15) change(0);
            play(!playing);
          }}
        >
          {playing && !locked ? "멈춤" : "느리게 재생"}
        </button>
        {[0, 5, 15].map((i, k) => (
          <button
            type="button"
            key={i}
            aria-pressed={frame === i && !locked}
            onClick={() => {
              play(false);
              change(i);
            }}
          >
            {["처음", "가장 밝을 때", "마지막"][k]}
          </button>
        ))}
      </div>
      <div className={s.panes}>
        <Range
          name="관찰 구간"
          value={frame}
          min={0}
          max={15}
          format={(i) => pulse[i].start + " ~ " + pulse[i].end}
          unit="µs"
          onChange={(v) => {
            play(false);
            change(v);
          }}
        />
      </div>
      <svg
        viewBox="0 0 640 64"
        width="100%"
        role="img"
        aria-label="16구간의 평균 광속. 세로 길이는 제곱근에 비례합니다."
      >
        {pulse.map((p, i) => {
          const h = Math.max(1, Math.sqrt(p.micro_lm / pulse[5].micro_lm) * 60);
          return (
            <rect
              key={i}
              x={i * 40 + 2}
              y={62 - h}
              height={h}
              rx="2"
              width="35"
              fill={frame === i ? "#ffc384" : "#97532d"}
            />
          );
        })}
      </svg>
      <p className="hint">
        해당 구간의 3p 직접 들뜸 {current.events.toLocaleString("ko-KR")}회 · 평균 광속{" "}
        {current.micro_lm.toPrecision(3)} µlm. 막대 높이는 광속의 제곱근입니다. 320 µs를 약 5.4초로
        늘렸습니다. 같은 노출로 상대 분포를 비교합니다.
      </p>
    </div>
  );
}
