"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { cool, warm, f, Plot } from "../tilt/Chart";
import data from "./proof.json";
import s from "../loupe/loupe.module.css";
import c from "../peel/peel.module.css";
import u from "./cups.module.css";

export default function Guard() {
  const [length, change] = useState(20);
  const [amount, set] = useState(3200);
  const [air, select] = useState(false);
  const n = length - 10,
    loss = data.limits[n].parts_per_billion * 1e-9;
  const l = length * 11,
    x = 66 + l;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>얼마나 깊이 넣어야 할까</b>
        <span>전극 한쪽을 확대한 개념도</span>
      </div>
      <div className={c.actions}>
        {[false, true].map((a, i) => (
          <button key={i} aria-pressed={air === a} onClick={() => select(a)}>
            {a ? "관 밖에서 차단" : "관 안에서 감지"}
          </button>
        ))}
      </div>
      <svg
        className={u.scheme}
        viewBox="0 0 480 196"
        role="img"
        aria-label="왼쪽 검사면에서 오른쪽으로 뻗은 관의 벽은 전위가 고정되고 양 끝은 열려 있습니다"
      >
        <defs>
          <linearGradient id="perturb">
            <stop stopColor={warm} stopOpacity={0} />
            <stop offset="1" stopColor={warm} stopOpacity=".63" />
          </linearGradient>
        </defs>
        <rect x="66" y="55" width={l} height="70" fill="#223d50" />
        <rect x={x - 110} y="55" width={110} height="70" fill="url(#perturb)" />
        <path d={"M66 48 h" + l + " M66 132 h" + l} stroke={air ? "#6b8490" : cool} strokeWidth="13" />
        <path d="M43 90 H467" stroke="#d3e5fc" strokeWidth="10" opacity=".78" />
        <rect x="29" y="70" width="14" height="40" rx="2" fill={air ? "#96b1c6" : cool} />
        <path d={"M66 36 V153 M" + x + " 36 V153"} stroke="#b4cedf" strokeWidth="1.3" strokeDasharray="4 3" />
        <path d={"M69 150 h" + (l - 6) + " m-7 -4 7 4 -7 4 M76 146 l-7 4 7 4"} stroke={warm} fill="none" />
        {[
          [66, "검사면"],
          [x, "먼 끝"],
        ].map(([z, v]) => (
          <text key={v} x={z} y="25" textAnchor="middle">
            {v}
          </text>
        ))}
        <text x={66 + l / 2} y="176" textAnchor="middle" data-title>
          {length} mm
        </text>
        <text x={66 + l / 2} y="78" textAnchor="middle" data-title>
          벽 W = {air ? 0 : 1}
        </text>
        <text x="15" y="128" data-number>
          시편
        </text>
        <text x={x + 9} y="114" data-number>
          막대
        </text>
      </svg>
      <Range
        name="가장 짧은 보호 길이"
        min={10}
        max={30}
        step={1}
        value={length}
        unit="mm"
        onChange={change}
      />
      <Range
        name="시편의 전하 절댓값 합"
        min={100}
        max={10000}
        step={100}
        value={amount}
        unit="fC"
        onChange={set}
      />
      <Metrics
        items={[
          ["가중치 오차", f(loss * 100, 6), "%"],
          ["전하 오차", f(amount * loss, 3), "fC"],
          ["20 mm 대비", f((loss * 1e9) / data.limits[10].parts_per_billion, 3), "배"],
        ]}
      />
      <div className={u.read} aria-live="polite">
        {air
          ? "밖에서 이 관으로 전달되는 비율은 최대 " + f(loss, 9)
          : "이 관 속에서 전달되는 비율은 최소 " + f(1 - loss, 9)}
        입니다. {length >= 20 ? "0.074% 조건을 만족합니다." : "이 길이로는 0.074%를 보장할 수 없습니다."} 실제
        장치에는 안쪽과 바깥쪽 중 더 짧은 길이를 적용합니다.
      </div>
      <Plot
        title="길이에 따라 감소하는 가중치 오차"
        lines={[
          ["계산한 상한", cool, data.limits.map((x) => Math.log10(x.parts_per_billion) - 9)],
          ["0.074% 기준", warm, data.limits.map(() => Math.log10(0.00074))],
        ]}
        index={n}
        x={data.limits.map((x) => x.mm)}
        domain={["10 mm", "30 mm"]}
        unit="log₁₀"
        range={[-6, 0]}
      />
      <p className={u.soft}>
        세로축은 10의 지수입니다. −3이 0.1%, −4가 0.01%입니다. 그래프의 각 점은 1 mm 단위로 직접 계산한
        상한입니다. 표시는 반올림하며 판정에는 10억분의 1 단위에서 올림한 값을 씁니다.
      </p>
    </div>
  );
}
