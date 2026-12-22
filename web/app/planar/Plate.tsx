"use client";

import { useState } from "react";
import s from "../study/study.module.css";
import { Range, Metrics } from "../study/Controls";
import plate from "./p10.json";
import { percentage, viewAt } from "./model";

export function Numerals({ digit, select }: { digit: number; select: (i: number) => void }) {
  return (
    <div role="group" className={s.numbers} aria-label="숫자 선택">
      {plate.faces.map((_, i) => (
        <button key={i} type="button" aria-pressed={digit === i} onClick={() => select(i)}>
          {i}
        </button>
      ))}
    </div>
  );
}

const operations = [
  [
    "일체형 판",
    "한 장에 열 개의 숫자가 달려 있습니다. 가장자리의 둥근 구멍 네 곳이 바닥의 구멍과 맞아야 합니다.",
  ],
  [
    "누름대 고정",
    "받침과 절연 누름대를 먼저 맞춥니다. 각 발은 누름대 뒤에 남고, 누름대 바깥에 좁은 연결부가 드러납니다.",
  ],
  [
    "테두리 분리",
    "제작사가 주황색 두 띠를 따라 연결부를 분리한 상태입니다. 회색 테두리를 빼면 열 개의 서로 독립된 전극이 남습니다.",
  ],
  [
    "양극 정렬",
    "양극을 숫자 면보다 1.5 mm 앞에 둡니다. 가로 보강대는 두 줄 사이에, 전기 접점은 왼쪽에 있습니다.",
  ],
].map(([label, text]) => ({ label, text }));

function Bars() {
  return (
    <g>
      {[-21, 21].map((y) => (
        <g key={y}>
          <rect
            x={-31}
            y={y - 3}
            width={62}
            height={6}
            rx={0.32}
            fill="#6a939c"
            stroke="#a2cfda"
            fillOpacity={0.79}
            strokeWidth={0.14}
          />
          {[-29.4, 29.4].map((x) => (
            <g key={x}>
              <circle cx={x} cy={y} r={1.15} fill="#0e1c23" stroke="#bddce9" strokeWidth={0.12} />
              <path d={"M" + (x - 0.6) + " " + (y - 0.6) + "l1.2 1.2"} stroke="#a8bec4" strokeWidth={0.23} />
            </g>
          ))}
        </g>
      ))}
    </g>
  );
}

export function Carrier() {
  const [stage, choose] = useState(1);
  return (
    <div className={s.plot}>
      <div className={s.toolbar} role="group" aria-label="고정 순서">
        {operations.map(({ label }, i) => (
          <button key={label} aria-pressed={stage === i} onClick={() => choose(i)}>
            {i + 1} · {label}
          </button>
        ))}
      </div>
      <div className={s.plate}>
        <svg viewBox="-47 -36 94 72" role="img" aria-label={operations[stage].text}>
          <path stroke="#728197" d="M-40 -31.5v-2h80v2 M41.3 -30h1.8v60h-1.8" fill="none" strokeWidth={0.1} />
          <g fontSize={2.5} textAnchor="middle">
            <rect x="-7" y="-35.5" width="14" height="4.5" fill="#090b0f" />
            <text y="-32.5">80 mm</text>
            <g transform="translate(43 0) rotate(90)">
              <rect x="-7" y="-2.5" width="14" height="4.5" fill="#090b0f" />
              <text y=".9">60 mm</text>
            </g>
          </g>
          <path d="M-40 -30h80v60h-80z M-30 -17.5h60v35h-60z" fillRule="evenodd" fill="#1a2730" />
          {stage < 3 && (
            <path d={plate.carrier} fillRule="evenodd" fill={stage === 2 ? "#34434e" : "#a2aeaf"} />
          )}
          {plate.paths.map((p, i) => (
            <path
              key={i}
              d={p}
              fillRule="evenodd"
              fill={stage === 3 && i === 8 ? "#ff9c63" : stage > 1 ? "#d1dde1" : "#a2aeaf"}
            />
          ))}
          {stage > 0 && <Bars />}
          {[1, 2].includes(stage) &&
            [-26.14, 26.14].map((y) => (
              <path
                key={y}
                d={"M-31 " + y + "h62"}
                stroke="#ff7b41"
                strokeWidth=".32"
                strokeDasharray="1.4 .38"
              />
            ))}
          {stage === 3 && <path d={plate.screen} fillRule="evenodd" fill="#52606b" />}
        </svg>
      </div>
      <p className={s.status} aria-live="polite">
        {operations[stage].text}
      </p>
      <Metrics
        items={[
          ["고정 띠", stage > 0 ? "2" : "0", "개"],
          ["테두리에 남은 연결", stage > 1 ? "0" : "10", "곳"],
          ["독립 숫자", stage > 1 ? "10" : "0", "개"],
        ]}
      />
    </div>
  );
}

export function Aperture() {
  const [digit, select] = useState(1),
    [i, set] = useState(0),
    [tilt, switchTilt] = useState(true);
  const a = viewAt(i, digit),
    pattern = tilt ? plate.screen : plate.vertical;
  const y = (f: number) => 208 - (f - 0.6) * 420;
  const line = (v: number[][]) =>
    v.map((r, j) => (j ? "L" : "M") + (65 + j * 12.55) + "," + y(r[digit + 1]).toFixed(2)).join(" ");
  const low = tilt ? plate.view : plate.baseline;
  const worst = Math.min(...low.map((r) => r[digit + 1]));
  return (
    <div className={s.plot}>
      <div className={s.toolbar}>
        <button aria-pressed={tilt} onClick={() => switchTilt(true)}>
          17° 기울인 망
        </button>
        <button aria-pressed={!tilt} onClick={() => switchTilt(false)}>
          세로망
        </button>
        <button onClick={() => set(20)}>정면으로</button>
      </div>
      <div className={s.plate}>
        <svg viewBox="-37 -20 73 40" role="img" aria-label={"앞면에서 본 " + digit + "의 가려짐"}>
          {plate.faces.map((path, k) => (
            <path key={k} fill={k === digit ? "#ff9c56" : "#495159"} fillRule="evenodd" d={path} />
          ))}
          {[a.front, a.back].map((x, j) => (
            <path
              key={j}
              d={pattern}
              transform={"translate(" + x + ",0)"}
              fillRule="evenodd"
              fill="#8999a7"
            />
          ))}
        </svg>
      </div>
      <Numerals digit={digit} select={select} />
      <Range
        name="기체 내부 시선 각도"
        min={0}
        max={40}
        value={i}
        format={() => a.yaw + "°"}
        onChange={set}
      />
      <Metrics
        items={[
          ["보이는 획", percentage(tilt ? a.slant : a.straight, 2)],
          ["기울인 망의 차이", ((a.slant - a.straight) * 100).toFixed(2), "%p"],
          ["이 숫자의 최솟값", percentage(worst, 2)],
        ]}
      />
      <svg viewBox="0 0 610 265" role="img" aria-label="각도에 따라 바뀌는 획의 면적 비율">
        {[0.6, 0.7, 0.8, 0.9, 1].map((v) => (
          <g key={v}>
            <text textAnchor="end" x={55} y={y(v) + 5} fontSize={14}>
              {percentage(v, 0)}
            </text>
            <path d={"M65 " + y(v) + "H567"} stroke="#303742" />
          </g>
        ))}
        {[0, 10, 20, 30, 40].map((x) => (
          <text key={x} x={65 + x * 12.55} y="239" fontSize={15} textAnchor="middle">
            {plate.view[x][0]}°
          </text>
        ))}
        <path d={"M" + (65 + i * 12.55) + " 29v184"} stroke="#cba386" strokeDasharray="3 4" />
        {[plate.view, plate.baseline].map((r, k) => (
          <g key={k} fill="none">
            <path
              d={line(r)}
              stroke={k ? "#92d7ee" : "#ff985a"}
              strokeWidth={k === Number(!tilt) ? 3 : 1.8}
              strokeDasharray={k ? "6 4" : ""}
            />
            <circle cx={65 + i * 12.55} cy={y(r[i][digit + 1])} r="4" fill={k ? "#92d7ee" : "#ff985a"} />
          </g>
        ))}
      </svg>
      <div className={s.legend}>
        <span>
          <i style={{ background: "#ff985a" }} />
          17° 기울인 망
        </span>
        <span>
          <i style={{ background: "#92d7ee" }} />
          세로망 · 파선
        </span>
      </div>
      <p className={s.quiet}>
        그림은 숫자 면에 드리운 망의 그림자입니다. 획의 면적만 비교합니다. 회색으로 보이는 망의 반사와 번짐,
        밝기는 비율에 넣지 않았습니다.
      </p>
    </div>
  );
}
