"use client";
import { useState } from "react";
import { Range, Metrics, Choice } from "../../../study/Controls";
import { Scope, orange, cyan } from "../drive/Scope";
import { fmt, pct } from "../model";
import { Switch } from "../Charts";
import b from "../comb.module.css";
import s from "../../../study/study.module.css";
import { hot, early, compensate, pulse, sequence, trials } from "./logic";

export function Changed() {
  const [t, select] = useState(0);
  const wait = [8, 20, 40, 100][t];
  const left = trials.get("reuse" + wait)!,
    right = trials.get("memory" + wait)!;
  return (
    <>
      <Switch
        name="같은 열을 쉬게 둔 시간"
        options={["8 ms", "20 ms", "40 ms", "100 ms"]}
        value={t}
        onChange={select}
      />
      <Scope
        title="예열 뒤 허용한 방출량 · 목표 1"
        min={0}
        max={108}
        unit="ms"
        high={1.6}
        precision={0}
        band={[0.95, 1.05]}
        lines={[left, right].map((a, i) => ({
          name: i ? "꺼진 시간으로 보정" : "항상 같은 예열",
          color: i ? cyan : orange,
          points: a.curve.map((v) => [v[0], v[1]]),
        }))}
      />
      <div className={b.split}>
        {[left, right].map((a, i) => (
          <div key={a.name} className={b.box}>
            <b style={{ color: i ? cyan : orange }}>{i ? "꺼진 시간으로 보정" : "항상 같은 예열"}</b>
            <div className={b.line}>
              <span>종료 저항</span>
              <b>{fmt(a.threshold, 3)} Ω</b>
            </div>
            <div className={b.line}>
              <span>연속 예열</span>
              <b>{fmt(a.switch)} ms</b>
            </div>
            <div className={b.line}>
              <span>두 조건이 유지된 시점</span>
              <b>{a.ready ? fmt(a.ready) + " ms" : "실패"}</b>
            </div>
            <div className={b.line}>
              <span>8 ms 이후 최대 방출</span>
              <b>{pct(a.high, 2)}</b>
            </div>
          </div>
        ))}
      </div>
      <p>
        시작 저항은 두 경우 모두 {fmt(left.initial, 3)} Ω입니다. 직전까지 오래 켜 둔 열을 {wait} ms 쉬게 했습니다. 이전
        열은 새 열의 선택 시점부터 식기 시작합니다. 새로 켤 열의 예열 중에는 표시를 막으므로 곡선을 0에서 시작합니다.
      </p>
    </>
  );
}

export function Timer() {
  const [off, setOff] = useState(10),
    [finalR, setR] = useState(60.65),
    [elapsed, setElapsed] = useState(0),
    [voltage, setVolt] = useState(11);
  const m = compensate(off, finalR),
    p = pulse(elapsed, m.delta, voltage);
  const x = 56 + (428 * p.width) / 40000,
    x0 = x + (p.dead * 428) / 40000;
  return (
    <>
      <div className={b.split}>
        <Range name="열을 끈 뒤 지난 시간" min={0} max={200} step={1} value={off} onChange={setOff} unit="ms" />
        <Range
          name="끄기 직전의 저항"
          min={59}
          max={61}
          step={0.01}
          value={finalR}
          onChange={setR}
          format={(v) => fmt(v, 2)}
          unit="Ω"
        />
      </div>
      <div className={b.box}>
        <div className={b.mute}>저항이 놓인 위치 · {pct(m.useEarly)}</div>
        <div
          style={{
            position: "relative",
            margin: "14px 0",
            height: 7,
            background: "linear-gradient(90deg,#76d5ee,#ff995e)",
            borderRadius: 3,
          }}
        >
          <i
            style={{ position: "absolute", height: 23, width: 3, top: -8, background: "#fff", left: pct(m.useEarly) }}
          />
        </div>
        <div className={b.ticks}>
          <span>{fmt(hot, 3)} Ω</span>
          <span>{fmt(early, 3)} Ω</span>
        </div>
        <div className={b.mute}>
          오래 켜 둔 열에는 {pct(m.steady, 3)}, 막 예열을 마친 열에는 {pct(m.first, 3)}를 더합니다. 이번에는 그 사이의{" "}
          {pct(m.delta, 3)}를 씁니다.
        </div>
        <Metrics
          items={[
            ["예열 종료 기준", fmt(m.threshold, 3), "Ω"],
            ["첫 추가 전압", pct(m.delta, 3)],
          ]}
        />
      </div>
      <div className={b.split}>
        <Range name="예열을 마친 뒤" min={0} max={180} step={1} value={elapsed} onChange={setElapsed} unit="ms" />
        <Range
          name="읽어 온 전원 전압"
          min={10.8}
          max={11.2}
          step={0.01}
          value={voltage}
          onChange={setVolt}
          format={(v) => fmt(v, 2)}
          unit="V"
        />
      </div>
      <div className={s.plot}>
        <div className={b.mark}>표시를 허용한 한 주기 · 가열 시작을 0 µs로 정렬</div>
        <svg
          viewBox="0 0 530 176"
          role="img"
          aria-label={"가열 " + p.width + " ns, 공백 두 번 각각 " + p.dead + " ns, 표시 18000 ns"}
        >
          <rect x="56" y="24" width="428" height="98" rx="4" fill="#10171d" />
          <rect x={x} y="24" width={x0 - x} height="98" fill="#596573" />
          <rect x={x0 + 192.6} y="24" width={x0 - x} height="98" fill="#596573" />
          <path d={`M56 68 V34 H${x}V68 H484`} stroke={cyan} fill="none" strokeWidth={2.5} />
          <path d={`M56 112 H${x0}V78 h192.6 V112 H484`} stroke={orange} strokeWidth={2.5} fill="none" />
          <g fontSize="17">
            <text x="5" y="55">
              가열
            </text>
            <text x="5" y="103">
              표시
            </text>
            <text x={50 + (x - 56) / 2} textAnchor="middle" y="58">
              {fmt(p.width / 1000, 3)} µs
            </text>
            <text x={x0 + 96} textAnchor="middle" y="103">
              18 µs
            </text>
            {[0, 1, 2, 3, 4].map((v) => (
              <text key={v} x={56 + 107 * v} textAnchor="middle" y={151}>
                {10 * v}
                {v === 4 ? " µs" : ""}
              </text>
            ))}
          </g>
        </svg>
      </div>
      <Metrics
        items={[
          ["공백 한 번", p.dead, "ns"],
          ["가열 비교값", p.ticks],
          ["목표 실효값", fmt(p.rms, 3), "V"],
          ["주기 중 가열", pct(p.width / 40000, 2)],
        ]}
      />
      <p className={p.clipped ? s.warn : b.mute}>
        {p.clipped
          ? "필요한 가열 시간이 상한보다 깁니다. 표시와 겹치지 않도록 잘랐습니다. 방출량을 다시 확인해야 합니다."
          : "16 ns 단위로 가장 가까운 폭을 택했습니다. 이 표는 타이밍을 정합니다. 아래의 반복 시험은 선의 온도도 계산합니다."}
      </p>
    </>
  );
}

const faults = {
  base: "기준",
  rlo5: "저항 −0.05 Ω",
  rhi5: "저항 +0.05 Ω",
  rlo: "저항 −0.1 Ω",
  rhi: "저항 +0.1 Ω",
  vlo: "전원 −1%를 모르고 구동",
  vhi: "전원 +1%를 모르고 구동",
  senseLo: "전원 −1%를 읽고 보정",
  senseHi: "전원 +1%를 읽고 보정",
  senseError: "10.89 V를 10.901 V로 읽음",
  warm: "320 K에서 보정",
  warmer: "320 K에서 보정 누락",
  loss: "기체 열교환 +10%에서 보정",
};
export function Switches({ fault = false }: { fault?: boolean }) {
  const [mode, setMode] = useState(2),
    [k, setK] = useState(0),
    [test, setTest] = useState("base"),
    [n, setN] = useState(3);
  const dt = [10, 16, 20, 40][k],
    m = ["plain", "time", "stored"][mode],
    r = sequence(dt, m, test);
  const point = r.rows[n - 1];
  const digits = (x: number) => (x % 2 ? "7" : "6");
  return (
    <>
      {fault ? (
        <Choice name="반복 시험의 측정 오차" options={faults} value={test} onChange={setTest} />
      ) : (
        <>
          <Switch name="전환 간격" options={["10 ms", "16 ms", "20 ms", "40 ms"]} value={k} onChange={setK} />
          <Switch
            name="예열을 멈추는 기준"
            options={["고정", "꺼진 시간", "시간과 저항"]}
            value={mode}
            onChange={setMode}
          />
        </>
      )}
      <div className={b.box}>
        <div className={b.mark}>8 ms 뒤부터 검사 · 통과 {r.count}/12회</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(6, minmax(0,1fr))", gap: 5 }}>
          {r.rows.map((z) => (
            <button
              key={z.step}
              type="button"
              className={b.choice}
              style={{ padding: "9px 0", boxShadow: "inset 0 -3px " + (z.passed ? "#67b4a0" : "#e78961") }}
              aria-pressed={n === z.step}
              aria-label={z.step + "회차 " + (z.passed ? "통과" : "이탈")}
              onClick={() => setN(z.step)}
            >
              <span className={b.micro}>{z.step}</span>
              <br />
              <strong>{digits(z.step)}</strong>
              <div style={{ fontSize: 12, color: z.passed ? "#92ddcb" : "#ffab89" }}>{z.passed ? "통과" : "이탈"}</div>
            </button>
          ))}
        </div>
        <div className={b.line}>
          <span>
            {n}번째 · {digits(n - 1)} → {digits(n)}
          </span>
          <b>{point.passed ? "두 조건 충족" : "조건 이탈"}</b>
        </div>
        <Metrics
          items={[
            ["새 열의 방출 최솟값", pct(point.lo, 2)],
            ["새 열의 방출 최댓값", pct(point.hi, 2)],
            ["이전 열 / 새 열 최대", pct(point.ghost, 3)],
            ["안정 시점", point.stable === null ? "구간 내 실패" : fmt(point.stable) + " ms"],
          ]}
        />
      </div>
      <p>
        12회 전체에서 새 열은 목표의{" "}
        <b>
          {pct(r.min, 2)}~{pct(r.max, 2)}
        </b>
        , 이전 열의 방출은 새 열의 최대 {pct(r.ghost, 3)}였습니다. 매번 {dt} ms 중 {dt - 8} ms 동안만 표시합니다.
      </p>
      <div className={b.tape}>
        <i style={{ width: pct(1 - r.lit), background: "#44515e" }} />
        <i style={{ width: pct(r.lit), background: orange }} />
      </div>
      <div className={b.ticks}>
        <span>대기 {pct(1 - r.lit)}</span>
        <span>표시 가능 {pct(r.lit)}</span>
      </div>
      <p className={b.mute}>
        열선 전원 평균 입력은 {fmt(r.mean, 3)} W였습니다. 표시 가능한 구간 안에서 다시 45%만 켭니다. 같은 방출과
        투과율을 유지한다면 한 숫자를 계속 보여 줄 때에 비해 {pct(r.lit)}의 시간 평균 밝기를 얻습니다.
      </p>
    </>
  );
}
