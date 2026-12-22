"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, f, inks } from "../charts";
import { beams, readout, bent, deviations } from "../edge/light";
import { twins } from "../edge/model";
const rad = Math.PI / 180;
function profile(focus: number, width: number) {
  const beta = Math.atan(0.085);
  return Array.from({ length: 45 }, (_, j) => {
    const v = (j - 22) / 11,
      d = v * width * rad;
    const az = 1.5213 * Math.sin(beta),
      ax = 1.5213 * Math.cos(beta) * Math.sin(d);
    const air = ax / Math.sqrt(1 - az * az - ax * ax);
    const x = -focus * air;
    const X = (y: number) => 320 + 18 * y;
    const Z = (t: number) => 149 - t * 52;
    const path = [
      [-15, x - 4 * air],
      [-11, x],
      [11, x + 22 * Math.tan(d)],
      [15, x + 22 * Math.tan(d) + 4 * air],
    ];
    return (
      <polyline
        key={j}
        points={path.map(([a, b]) => X(a).toFixed(4) + "," + Z(b).toFixed(4)).join(" ")}
        stroke={Math.abs(v) < 0.6 ? inks[4] : inks[0]}
        strokeOpacity={Math.exp(-0.5 * v * v).toFixed(5)}
        strokeWidth={1.4}
        fill="none"
      />
    );
  });
}
export function Beam() {
  const [j, set] = useState(12),
    [mode, M] = useState("centre");
  const sweep = beams.slice(26);
  const rows = mode === "centre" ? beams.slice(9, 26) : mode === "edge" ? beams.slice(0, 9) : sweep;
  const a = rows[Math.min(j, rows.length - 1)],
    at = mode === "scan";
  return (
    <div className={s.plot}>
      <h3>모으는 곳을 옮겨 빛을 더 받습니다</h3>
      <div className="picks">
        {Object.entries({ edge: "유리 입구", centre: "방울 경계", scan: "초점 거리 바꾸기" }).map(
          ([k, v]) => (
            <button
              key={k}
              aria-pressed={mode === k}
              onClick={() => {
                M(k);
                set(k === "scan" ? 11 : k === "centre" ? 12 : 8);
              }}
            >
              {v}
            </button>
          ),
        )}
      </div>
      <svg
        viewBox="0 0 640 302"
        className={p.drawing}
        role="img"
        aria-label="가로 방향의 유리 입구와 중앙에서 빛이 모이는 너비를 비교"
      >
        <defs>
          <clipPath id="fan-clip">
            <rect x="34" y="34" width="572" height="220" rx="8" />
          </clipPath>
        </defs>
        <g clipPath="url(#fan-clip)">
          <rect x="34" y="34" width="572" height="220" fill="#1b212b" />
          <rect x="122" y="34" width="396" height="220" fill="#29384c" />
          <path d="M320 34V254" stroke="#91b4d1" strokeDasharray="3 4" />
          <path d="M247 254 Q320 45 393 254Z" stroke="#8bd2e1" fill="#68cddc" fillOpacity=".18" />
          {profile(a.focus, a.fan)}
        </g>
        <text x="122" y="24" textAnchor="middle" className={p.body}>
          입구
        </text>
        <text x="320" y="24" textAnchor="middle" className={p.body}>
          방울
        </text>
        <text x="518" y="24" textAnchor="middle" className={p.body}>
          출구
        </text>
        <text x="122" y="281" textAnchor="middle">
          −11 mm
        </text>
        <text x="320" y="281" textAnchor="middle">
          0
        </text>
        <text x="518" y="281" textAnchor="middle">
          +11 mm
        </text>
      </svg>
      <p className="hint">
        위에서 내려다본 가로 방향 광선입니다. 빛의 폭을 쉽게 보도록 세로축을 키웠습니다. 높이 방향의 반사와
        받침에 의한 손실은 아래 수치에 들어갑니다. 청록색은 금속 경계입니다.
      </p>
      <Range
        name={at ? "공기 중 초점까지" : "가로로 퍼지는 각도"}
        min={0}
        max={rows.length - 1}
        step={1}
        value={j}
        onChange={set}
        unit={at ? "mm" : "°"}
        format={(i) => f(at ? rows[i].focus : rows[i].fan)}
      />
      <Metrics
        items={[
          ["수광량 모형", f(a.uw, 3), "µW"],
          ["첫 기준 대비", f(a.uw / beams[0].uw, 1), "배"],
          ["11 µm 이동 시 Δu", f(a.delta, 4)],
        ]}
      />
      <Trace
        x={rows.map((v) => (at ? v.focus : v.fan))}
        marker={j}
        cursor={set}
        series={[{ name: "11 µm 이동에 따른 u의 변화", values: rows.map((v) => v.delta) }]}
        label="가로 각도 또는 초점 위치에 따른 이동 대비"
        dots
      />
      <p className="hint">
        광점 위치의 표준편차 50 µm, 높이 각도의 표준편차 0.12°, 표면에는 가운데가 붙고 둘레 50 µm에 3 nm 틈이
        생긴 방울을 뒀습니다. 입구와 출구 손실, 반사와 가림을 포함합니다. 이 그래프에서는 추가 광학 손실이
        없다고 뒀습니다.
      </p>
    </div>
  );
}

export function Analyzer() {
  const [d, set] = useState(20);
  const m = d * rad;
  const x = +(95 * Math.cos(m)).toFixed(4),
    y = +(95 * Math.sin(m)).toFixed(4);
  return (
    <div className={s.plot}>
      <h3>편광 분리기 하나로 두 방향을 섞어 읽기</h3>
      <svg
        className={p.drawing}
        viewBox="0 0 640 254"
        role="img"
        aria-label="편광 분리기의 두 직교하는 축과 각도에 따른 두 측정값의 가중치"
      >
        <circle cx="155" cy="125" r="108" stroke="#3c5267" fill="#121a22" strokeWidth="1.5" />
        <path d="M40 125h230 M155 10v230" stroke="#8192a6" strokeDasharray="3 5" />
        <path
          d={"M" + (155 - x) + " " + (125 + y) + "L" + (155 + x) + " " + (125 - y)}
          stroke={inks[0]}
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d={"M" + (155 + y) + " " + (125 + x) + "L" + (155 - y) + " " + (125 - x)}
          stroke={inks[1]}
          strokeWidth="4"
          strokeLinecap="round"
        />
        <text x="275" y="130">
          0°
        </text>
        <text x="340" y="65">
          q × {f(Math.cos(2 * m), 3)}
        </text>
        <rect x="340" y="76" width={(258 * Math.cos(2 * m)).toFixed(4)} height="24" fill={inks[0]} rx="3" />
        <text x="340" y="148">
          u × {f(Math.sin(2 * m), 3)}
        </text>
        <rect x="340" y="159" width={(258 * Math.sin(2 * m)).toFixed(4)} height="24" fill={inks[1]} rx="3" />
      </svg>
      <Range name="편광 분리기의 각도" min={0} max={45} value={d} onChange={set} unit="°" />
      <Metrics
        items={twins.slice(0, 2).map((z, j) => [j ? "방울 B의 m" : "방울 A의 m", f(readout(z, d), 6)])}
      />
      <p className="hint">
        각도 연습에 앞 문서의 633 nm 반례를 다시 썼습니다. 두 숫자가 같은 방울은 어떤 방향으로 섞어도
        같습니다. 실제 LED 후보의 판정은 아래 별도 계산기에서 확인하세요.
      </p>
    </div>
  );
}
const kind: Record<string, string> = {
  beam: "광점 위치",
  focus: "초점",
  elevation: "법선각",
  width: "광점 폭",
  fan: "가로 퍼짐",
  t: "유리 두께",
  rotation: "분리기 회전",
  toward: "중간에 안쪽으로",
  away: "중간에 바깥쪽으로",
};
export function Shake() {
  const [i, I] = useState(0);
  const v = deviations[i];
  function label(k: typeof v) {
    if (k.key === "beam" || k.key === "t" || k.key === "width") return f(k.value * 1000, 0) + " µm";
    if (k.key === "focus") return f(k.value, 2) + " mm";
    return ["toward", "away"].includes(k.key) ? "2 µm" : f(k.value, k.key === "elevation" ? 3 : 2) + "°";
  }
  return (
    <div className={s.plot}>
      <h3>장치가 얼마나 어긋나면 문제가 될까</h3>
      <Choice
        name="기준 설정에서 한 항목만 변경"
        value={String(i)}
        onChange={(z) => I(+z)}
        options={Object.fromEntries(deviations.map((z, j) => [j, kind[z.key] + " · " + label(z)]))}
      />
      <Metrics
        items={[
          ["신호 최대 변화", f(v.peak, 5)],
          ["위치 최대 오차", f(v.bias[0], 3), "µm"],
          ["거리 최대 오차", f(v.bias[1], 3), "µm"],
        ]}
      />
      <p className="hint">
        0.5 µm 간격으로 만든 기준 곡선에서 같은 신호를 내는 반지름을 보간했습니다. 위치는 한 시점, 거리는
        현재와 과거 위치의 차이입니다. 틈 모양을 알고 있다고 둔 민감도 검사입니다.
      </p>
      <Grid
        heads={["조건", "위치 최대 µm", "거리 최대 µm", "300 µs 거리 편차"]}
        rows={deviations.map((z) => [kind[z.key] + " " + label(z), ...z.bias.map((x) => f(x, 3))])}
      />
    </div>
  );
}
export function Flex() {
  return (
    <Grid
      heads={["고정법", "간격 mm", "보정 전 Δm", "배율", "보정 후 Δm"]}
      rows={bent.map((z) => [
        z.key === "clamp" ? "고정" : "미끄러짐",
        f(z.h),
        f(z.m, 6),
        f(z.gain_m, 3),
        z.h === 1 ? "보정점" : f(z.left, 6),
      ])}
    />
  );
}
