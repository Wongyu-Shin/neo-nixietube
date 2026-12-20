"use client";

import { useState } from "react";
import { Picks, Range } from "../lab/Instruments";
import { Grid } from "../lab/ui";
import { chargeMargin, firstPulse, opticalSignal, reference, type Stroke } from "./pulse";
import styles from "./pulse.module.css";

const cases = [
  { name: "짧은 배선", values: reference },
  { name: "계측기 +10 pF", values: { ...reference, extra: 15 } },
  { name: "느린 운동", values: { ...reference, duration: 1000 } },
  { name: "누설 증가", values: { ...reference, resistance: 10 } },
];

export default function Pulse() {
  const [s, change] = useState<Stroke>(reference);
  const result = firstPulse(s);
  const { points, best } = chargeMargin(s);
  const active = cases.findIndex((c) =>
    (Object.keys(s) as (keyof Stroke)[]).every((k) => s[k] === c.values[k]),
  );
  const hits = result.time !== null;
  const stop = result.time ?? s.duration;
  const x = (t: number) => 18 + (300 * t) / s.duration;
  const y = (v: number) => 140 - (100 * v) / s.onset;
  const path = Array.from({ length: 81 }, (_, i) => {
    const t = (stop * i) / 80;
    return x(t) + "," + y(result.gapAt(t));
  }).join(" ");
  const max = Math.max(...points.map((p) => p.energy), 1);
  const someHit = points.some((p) => p.energy > 0);
  function field(key: keyof Stroke, name: string, unit: string, min: number, max: number, step = 1) {
    return (
      <Range
        name={name}
        unit={unit}
        min={min}
        max={max}
        step={step}
        value={s[key]}
        update={(n) => change({ ...s, [key]: n })}
      />
    );
  }
  return (
    <div className="instrument">
      <h3>첫 섬광의 에너지 계산</h3>
      <p className="hint">
        별도 계산입니다. 위쪽 도구의 초기 치수 300 mm², 유리 한쪽 1.5 mm, 기체 8 mm를 고정합니다. 아래 예시는
        모두 가정값입니다.
      </p>
      <Picks items={cases.map((c) => c.name)} index={active} set={(i) => change(cases[i].values)} />
      <svg
        className={styles.plot}
        viewBox="0 0 432 184"
        role="img"
        aria-label="전류원과 누설 저항, 병렬 용량, 밀봉 셀이 같은 두 단자에 연결됩니다. 셀에서 두 유리벽 사이에 기체가 있습니다."
      >
        <g fill="none" stroke="#7a8494" strokeWidth="1.7">
          <path d="M46 69V33H356V52M46 115V151H356V132M146 33V61M146 123V151M146 61l-8 5 16 10-16 10 16 10-16 10 16 10-8 7M244 33V87M225 87H263M225 96H263M244 96V151" />
          <circle cx="46" cy="92" r="23" />
          <path stroke="var(--accent)" d="M46 104V80M39 87L46 80L53 87" />
          <rect x="311" y="51" width="90" height="82" rx="12" fill="#1b232c" stroke="#a3b2ce" />
          <rect x="319" y="61" width="74" height="62" rx="7" fill={hits ? "#402319" : "#0b0c0e"} />
          <path d="M319 50H393M319 134H393" strokeWidth="4" stroke="#c1c8d6" />
        </g>
        <g textAnchor="middle" fontSize="14">
          <text x="46" y="22">
            공급 전류
          </text>
          <text x="146" y="22">
            누설 저항
          </text>
          <text x="244" y="22">
            병렬 용량
          </text>
          <text x="356" y="22">
            유리벽 두 개
          </text>
          <text x="356" y="85" fill={hits ? "#ff9962" : "#c2c8d0"}>
            기체
          </text>
          <text x="356" y="107" fill={hits ? "#ff9962" : "#c2c8d0"}>
            {hits ? "점화" : "미도달"}
          </text>
          <text x="46" y="174">
            {Number(((s.charge * 1000) / s.duration).toPrecision(3))} nA
          </text>
          <text x="146" y="174">
            {s.resistance} GΩ
          </text>
          <text x="244" y="174">
            {s.extra} pF
          </text>
          <text x="356" y="174">
            {Math.min(s.onset, result.ceiling).toFixed(1)} V
          </text>
        </g>
      </svg>
      <p className="hint">
        위아래 선은 두 단자입니다. 왼쪽에서 전류가 들어오면 일부는 저항을 따라 새고, 나머지가 병렬 용량과
        오른쪽 셀을 충전합니다. 셀 아래 값은 점화 직전 또는 운동이 끝날 때의 기체 전압입니다.
      </p>
      <div className="pair">
        <div>
          <span className="state">기체 전압 · 첫 방전까지</span>
          <svg
            className={styles.plot}
            viewBox="0 0 336 177"
            role="img"
            aria-label={
              hits ? stop.toFixed(1) + "밀리초에 점화 가정 후 소호 전압까지 하락" : "점화 문턱 미달"
            }
          >
            <path d="M18 40H318 M18 90H318 M18 140H318" stroke="#393c41" strokeDasharray="3 3" />
            <path d="M18 40H318" stroke="#a6bfff" strokeDasharray="4 4" />
            <text x="18" y="26">
              문턱 {s.onset} V
            </text>
            <text x="18" y="164">
              0
            </text>
            <text x="318" y="164" textAnchor="end">
              {s.duration} ms
            </text>
            <polyline points={path} fill="none" stroke="var(--accent)" strokeWidth="2.6" />
            {hits && <path d={`M${x(stop)} 40 V${y(s.extinction)}`} stroke="#a6bfff" strokeWidth="2.6" />}
            <circle cx={x(stop)} cy={y(Math.min(s.onset, result.ceiling))} r="4" fill="var(--accent)" />
          </svg>
          <div className="big">{hits ? stop.toFixed(stop < 0.1 ? 3 : 1) + " ms" : "미도달"}</div>
          <p className="hint">
            {hits
              ? "파란 수직선은 빠른 방전입니다. 이후의 재점화는 계산하지 않습니다."
              : "운동이 끝날 때까지 전압이 점화 문턱에 닿지 않습니다."}
          </p>
        </div>
        <div>
          <span className="state">병렬 용량별 첫 방전 에너지</span>
          <svg
            className={styles.plot}
            viewBox="0 0 336 177"
            role="img"
            aria-label={
              best
                ? "전하 20% 감소에도 문턱에 닿는 마지막 용량은 " + best.extra + "피코패럿"
                : "전하 20% 감소를 견디는 용량 없음"
            }
          >
            <path d="M18 40H318 M18 90H318 M18 140H318" stroke="#393c41" strokeDasharray="3 3" />
            <text x="18" y="26">
              {someHit ? max.toFixed(1) + " nJ" : "전 범위 미도달"}
            </text>
            {points.map((p) => {
              const height = (p.energy / max) * 100;
              return (
                <rect
                  key={p.extra}
                  x={18.5 + 10 * (p.extra - 0.5)}
                  y={140 - height}
                  width="4"
                  height={height}
                  fill={p.stable ? "var(--accent)" : "#89a9ff"}
                />
              );
            })}
            <path d={`M${15.5 + s.extra * 10} 34V144`} stroke="#fff" strokeWidth="1.5" />
            <text x="18" y="164">
              0.5
            </text>
            <text x="318" y="164" textAnchor="end">
              30 pF
            </text>
          </svg>
          <div className="big">{result.released.toFixed(1)} nJ</div>
          <p className="hint">
            흰 선이 현재 조건입니다. 주황은 전하가 20% 줄어도 점화하고, 파랑은 원래 전하에서만 점화합니다.
          </p>
        </div>
      </div>
      <p className="call" aria-live="polite">
        {best ? (
          <>
            전하가 20% 적어도 문턱을 넘는 후보 중 <b>{best.extra} pF</b>에서 첫 방전 에너지가 가장 큽니다.
            기준 전하에서 {best.energy.toFixed(1)} nJ입니다.
          </>
        ) : (
          "전하가 20% 줄면 이 범위에서 문턱을 넘는 후보가 없습니다."
        )}{" "}
        0.5 pF 단위로 비교한 결과입니다.
      </p>
      {field("extra", "발전부·배선·계측기의 병렬 용량", "pF", 0.5, 30, 0.5)}
      {field("charge", "한 번에 공급할 총전하", "nC", 0.1, 5, 0.1)}
      {field("duration", "한 번 움직이는 시간", "ms", 10, 1500, 10)}
      <details>
        <summary>누설과 점화·소호 문턱 조정</summary>
        {field("resistance", "누설 저항", "GΩ", 5, 1000, 5)}
        {field("onset", "점화 전압", "V", s.extinction + 10, 500, 10)}
        {field("extinction", "소호 전압", "V", 0, s.onset - 10, 10)}
      </details>
      <Grid
        heads={["한 번의 운동", "계산 결과"]}
        rows={[
          ["전하가 약 37% 남는 시간 τ", result.tau.toFixed(1) + " ms"],
          ["방전이 없다면 도달할 전압", result.ceiling.toFixed(1) + " V"],
          [
            "단자 전압 · " + (hits ? "점화 직전 → 직후" : "운동이 끝날 때"),
            result.terminal.toFixed(1) + " V" + (hits ? " → " + result.terminalAfter.toFixed(1) + " V" : ""),
          ],
          ["전체 축적 에너지 · " + (hits ? "점화 직전" : "운동이 끝날 때"), result.stored.toFixed(2) + " nJ"],
          ["기체로 이동한 전하량", result.transferred.toFixed(1) + " pC"],
          ["첫 방전으로 감소한 전기장 에너지", result.released.toFixed(2) + " nJ"],
        ]}
      />
      <p className="hint">
        기체를 통과하는 전하가 유리 안쪽 면에 쌓이면 원래 전기장을 약하게 만듭니다. 방전이 꺼지는 순간에도
        유리와 배선에 에너지가 남습니다. 빛으로 나가는 몫은 따로 측정해야 합니다.
      </p>
      <OpticalSensor energy={result.released} />
    </div>
  );
}

function OpticalSensor({ energy }: { energy: number }) {
  const [ppm, setPPM] = useState(1000);
  const [distance, setDistance] = useState(20);
  const [noise, setNoise] = useState(2);
  const signal = opticalSignal(energy, ppm, distance, noise);
  return (
    <details>
      <summary>이 섬광을 광센서가 읽으려면</summary>
      <p>
        광다이오드는 빛을 받으면 전류를 만듭니다. 짧은 섬광을 잡으려면 짧은 시간 안에 흐른 전류를 합산해
        전하량으로 읽습니다. 원하는 신호가 배경 변동의 5배라고 가정해 필요한 발광 효율을 거꾸로 구합니다.
      </p>
      <div className="pair">
        <div>
          <span className="state">빛으로 생긴 센서 전하</span>
          <div className="big">{signal.detectorCharge.toFixed(2)} fC</div>
        </div>
        <div>
          <span className="state">목표 신호 · 배경 변동의 5배</span>
          <div className="big">{(5 * noise).toFixed(1)} fC</div>
        </div>
      </div>
      <p className="call">
        {signal.requiredPPM === null ? (
          "첫 방전에 쓸 에너지가 없습니다. 위에서 짧은 배선 조건을 선택해 보세요."
        ) : signal.requiredPPM > 1e6 ? (
          "방전 에너지를 모두 빛으로 바꾸어도 목표에 못 미칩니다."
        ) : (
          <>
            이 거리와 잡음에서 방전 에너지 중 최소 <b>{(signal.requiredPPM / 1e4).toPrecision(3)}%</b>가
            감지할 수 있는 파장의 빛으로 나와야 합니다. 현재 가정은{" "}
            {ppm >= signal.requiredPPM ? "목표 이상" : "목표 미만"}입니다.
          </>
        )}
      </p>
      <Range
        name="가정한 빛 전환율"
        unit="%"
        min={0.01}
        max={2}
        step={0.01}
        value={ppm / 10000}
        update={(v) => setPPM(Math.round(v * 10000))}
      />
      <Range name="발광점과 센서의 거리" unit="mm" min={10} max={100} value={distance} update={setDistance} />
      <Range
        name="차동 전하의 표준편차"
        unit="fC"
        min={0.5}
        max={50}
        step={0.5}
        value={noise}
        update={setNoise}
      />
      <p className="hint">
        감지 면적은 <a href="https://www.vishay.com/docs/81521/bpw34.pdf">BPW34의 7.5 mm²</a>입니다. 점에서
        모든 방향으로 같은 세기의 빛이 나가고 센서가 정면을 보면 그중 약 7.5/(4πd²), 현재{" "}
        {(signal.fraction * 100).toFixed(3)}%가 센서 방향으로 갑니다. d는 mm입니다. 유리·창 투과율 50%, 감응도
        0.3 A/W를 가정합니다. 둘 다 실측이 필요합니다. 반사·굴절과 긴 발광 영역이 있으면 이 근사는 달라집니다.
      </p>
      <p className="hint">
        1 fC는 10⁻¹⁵ C입니다. 계산한 광에너지에 감응도를 곱하면 센서 전하가 됩니다. 두 센서의 차이를 같은 시간
        동안 누적해 잡음까지 재야 합니다. 5배 기준은 설계 목표이며 오검출률을 보장하지 않습니다.
      </p>
    </details>
  );
}
