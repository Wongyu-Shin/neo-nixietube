"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Plot, Switch, f, cool, warm, purple } from "../tilt/Chart";
import s from "./shell.module.css";
import space from "./space.json";
import ideal from "./ideal.json";
const wall = { "0": "300 / 50", "1": "50 / 42", "2": "145 / 42", "3": "50 / 100" };
const mark = { "0": "없음", "1": "−0.20", "2": "−0.40", "3": "−0.80", "4": "−1.25", "5": "＋0.40" };
export function Upper() {
  const [cell, glass] = useState<keyof typeof wall>("0"),
    [kind, set] = useState<keyof typeof mark>("2"),
    [q, charge] = useState(69),
    [goal, aim] = useState(10);
  const i = Number(cell) * 6 + Number(kind),
    r = space.cases[i];
  const sel = space.curves.find((a) => a.i === i);
  const k = space.K;
  const levels = [
    r.upper,
    r.short,
    ...(cell === "0" && [0, 2, 4, 5].includes(+kind)
      ? [
          (
            { "0": 0.9570018006, "2": 1.7204136176, "4": 1.419803313, "5": 0.4158753621 } as Record<
              string,
              number
            >
          )[kind],
        ]
      : []),
  ];
  const labels = ["배분 자유", "전면 접지", "두 원판"];
  const colors = [cool, purple, warm];
  const x = levels.map((z) => Math.sqrt((goal * 0.01 * k) / z));
  const max = Math.max(...x, q) * 1.07;
  const chargeSite = (v: number) => +(122 + (v / max) * 473).toFixed(3);
  return (
    <div className={s.card} data-shell="bound">
      <div className={s.top}>
        <span>구형 금속 · 가운데 자국</span>
        <span>기준 {f(k / 1e6, 5)} N/m</span>
      </div>
      <div className={s.panel}>
        <div className={s.head}>
          곡면 두께 / 틈 <small>µm</small>
        </div>
        <Switch name="곡면 두께와 틈" options={wall} value={cell} change={glass} />
        <div className={s.head}>
          벽 전하 부호와 폭 <small>σ · mm</small>
        </div>
        <Switch name="벽 전하 부호와 폭" options={mark} value={kind} change={set} />
        <svg
          viewBox={"0 0 640 " + (65 + levels.length * 63)}
          role="img"
          aria-label={labels
            .slice(0, x.length)
            .map((t, k) => t + "에 필요한 전하 " + f(x[k], 1) + " pC")
            .join(", ")}
        >
          <text x={122} y={20} fontSize={17} fill="#c8dae0">
            0 pC
          </text>
          <text x={596} y={20} textAnchor="end" fontSize={17} fill="#c8dae0">
            {f(max, 0)} pC
          </text>
          {x.map((p, j) => (
            <g key={j} transform={"translate(0 " + (43 + j * 63) + ")"} fill={colors[j]}>
              <text x={6} y={15} fontSize={18}>
                {labels[j]}
              </text>
              <rect x="122" y="2" width={chargeSite(p) - 122} height="14" rx="5" />
              <text x={122} y={39} fontSize={18}>
                {f(p, 1)} pC 필요　·　현재 {f(((levels[j] * q * q) / k) * 100, 2)}%
              </text>
            </g>
          ))}
          <path
            d={"M" + chargeSite(q) + " 25 v" + levels.length * 63}
            stroke="#f7f0de"
            strokeDasharray="4 4"
            strokeWidth="2"
          />
        </svg>
        <div className={s.grid}>
          <Range name="현재 전하" min={0} max={220} value={q} onChange={charge} unit="pC" />
          <Range name="비교할 강성 비율" value={goal} min={1} max={25} onChange={aim} unit="%" />
        </div>
        <p className={s.emph}>
          {q < x[0]
            ? "흰 선이 첫 막대 끝에 못 미칩니다. 이 모델에서는 바깥 전극을 어떻게 연결해도 목표에 닿지 못합니다."
            : "흰 선이 첫 막대 끝을 지납니다. 전하 배분만 고려하면 기회가 남습니다. 실제 전극의 모양과 방울 변형은 따로 확인해야 합니다."}
        </p>
        <Metrics
          items={[
            ["가장 유리한 강성 계수", f(r.upper, 4), "µN/m/pC²"],
            ["전면 접지 계수", f(r.short, 4), "µN/m/pC²"],
          ]}
        />
        {sel ? (
          <>
            <Plot
              title="표면을 따라 바뀌는 패턴"
              unit="상대값"
              digits={2}
              x={sel.trace.map((_, k) => k * 0.5 - 90)}
              domain={["−90°", "90°"]}
              lines={[
                ["단락 전하", warm, relative(sel.trace, 0)],
                ["이동 신호", cool, relative(sel.trace, 2)],
              ]}
            />
            <p className={s.tip}>
              왼쪽부터 유리 아랫면의 중심선을 따라갑니다. 각각 절댓값이 가장 큰 곳을 1로 맞췄습니다. 주황색은
              안정된 외부 전하 분포, 민트색은 옆으로 움직였을 때 꺼내 읽고 싶은 전하 변화의 공간 패턴입니다.
              변화의 크기는 전극 위치에 따라 연속적으로 달라집니다.
            </p>
          </>
        ) : (
          <p className={s.tip}>전하 분포 예시는 ‘없음’, ‘−0.40’, ‘−1.25’에서 볼 수 있습니다.</p>
        )}
        <p className={s.tip}>
          두 원판은 300 / 50에서 확인한 조합만 표시합니다. 나머지는 곡면에서 가능한 범위를 보는 계산입니다.
          145 µm도 이 페이지에서는 구면입니다.
        </p>
      </div>
    </div>
  );
}
function relative(t: number[][], i: number) {
  const d = Math.max(...t.map((r) => Math.abs(r[i])));
  return t.map((r) => r[i] / d);
}
const ways = { "0": "벽 전하 없음", "1": "−0.40", "2": "＋0.40", "3": "−0.80", "4": "−1.25", "5": "−0.20" };
export function Offset() {
  const [m, set] = useState<keyof typeof ways>("1"),
    [at, move] = useState(-12);
  const rows = ideal.base.slice(+m * 61, (+m + 1) * 61),
    i = (at + 60) / 2,
    r = rows[i];
  return (
    <div className={s.card} data-shell="offset">
      <div className={s.panel}>
        <div className={s.head}>
          전면 접지에서 자국 위치 바꾸기<small>부호와 폭 · mm</small>
        </div>
        <Switch name="자국 조건" value={m} change={set} options={ways} />
        <Range name="방울에서 본 자국" value={at} min={-60} max={60} step={2} unit="°" onChange={move} />
        <Plot
          title="각 자리에서 목표에 필요한 양"
          unit="pC"
          lines={[["기준의 10%", cool, rows.map((a) => a.q)]]}
          x={rows.map((a) => a.deg)}
          index={i}
          domain={["−60°", "60°"]}
          range={[
            Math.floor(Math.min(...rows.map((a) => a.q))) - 5,
            Math.ceil(Math.max(...rows.map((a) => a.q))) + 5,
          ]}
        />
        <Metrics
          items={[
            ["그때의 옆 힘", f(r.force), "µN"],
            ["맨 아래 전기장", f(r.field), "MV/m"],
            ["총 전기 에너지", f(r.energy), "nJ"],
          ]}
        />
        <p className={s.tip}>
          옆 힘의 양수는 오른쪽입니다. 자국의 위치가 바뀔 때마다 전하량과 전극의 최적 읽기 패턴을 다시
          고릅니다. 고정된 한 장치의 각도 응답과 구별하세요.
        </p>
      </div>
    </div>
  );
}
