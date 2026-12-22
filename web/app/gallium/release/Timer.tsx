"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";
import { Trace, f, inks, short } from "../charts";
import { apparatus, cases, choices, envelope, response } from "./response";
import study from "../rings-clock.json";

const times = [0.1, 0.2, 0.5, 1, 2, 3, 5, 10, 20, 40];
export function Timer() {
  const [label, device] = useState("thin"),
    [rate, speed] = useState(20),
    [i, move] = useState(9);
  const [n, pick] = useState(5),
    [size, change] = useState(6);
  const curve = response(label, rate, times[n], size);
  const y = curve[i];
  const best = curve.reduce((a, b) => (a.signal >= b.signal ? a : b));
  return (
    <div className={s.plot}>
      <h3>방울이 떠난 뒤 얼마 만에 고리가 읽을 수 있을까요</h3>
      <div className={s.panes}>
        <Choice name="읽는 고리" value={label} options={choices} onChange={device} />
        <Range
          name="간격을 늘리는 속도"
          value={rate}
          min={2}
          max={50}
          step={1}
          onChange={speed}
          unit="mm/s"
        />
        <Range
          name="처음 남긴 밀도"
          value={size}
          min={0}
          max={10}
          step={0.1}
          onChange={change}
          unit="µC/m²"
        />
        <Range
          name="약 37%로 줄어드는 시간"
          value={n}
          min={0}
          max={times.length - 1}
          onChange={pick}
          format={(i) => String(times[i]) + " ms"}
        />
      </div>
      <Range
        name="기록 시점의 판 간격"
        value={i}
        min={0}
        max={curve.length - 1}
        onChange={move}
        format={(idx) => f(curve[idx].gap) + " mm"}
      />
      <div className={p.two}>
        <div className={p.result}>
          <strong>노출 후 경과 시간</strong>
          <output>{f(y.avg, 1)} ms</output>
          <span>
            정해진 전하가 계속 남을 때의 감도 가중 평균
            <br />
            가운데 80%는 {f(y.q[0], 2)} ~ {f(y.q[2], 2)} ms
          </span>
        </div>
        <div className={p.result} data-side="1">
          <strong>읽힐 밀도</strong>
          <output>{short(y.apparent)}</output>
          <span>
            µC/m² · 실제 입력 {f(size)}
            <br />
            {size ? "초기값의 " + short((100 * y.apparent) / size) + "%" : "비율 없음"}
          </span>
        </div>
      </div>
      <p className={s.quiet}>
        세로축은 유리 아래 고리의 보정 전하입니다. 가로축은 판 간격입니다. 곡선을 눌러 해당 위치를 살펴보세요.
      </p>
      <Trace
        x={curve.map((r) => r.gap)}
        series={[
          { name: "남아서 읽힌 전하 · pC", values: curve.map((x) => x.signal) },
          { name: "오차 기준 · 0.10 pC", values: curve.map(() => 0.1) },
        ]}
        unit="mm"
        label="판이 벌어지는 동안 읽히는 보정 전하"
        marker={i}
        cursor={move}
        ticks={[2.25, 2.5, 2.75, 3, 3.2]}
      />
      <Metrics
        items={[
          ["현재 감지 전하", short(y.signal), "pC"],
          ["유효 면적", short(y.area), "mm²"],
          ["가장 큰 신호", short(best.signal), "pC"],
        ]}
      />
      <p className={best.signal <= 0.1 ? s.warn : s.status}>
        {best.signal <= 0.1
          ? "이 속도의 모든 표본에서 0.10 pC 이하입니다. 이 결과만으로 전하가 전혀 없었다고 결론내릴 수 없습니다."
          : "여기서 비교한 20곳 중 가장 큰 신호는 " +
            f(best.gap) +
            " mm에서 나왔습니다. 가장 일찍 읽을 수 있는 곳과 가장 크게 읽히는 곳은 다를 수 있습니다."}
      </p>
      <p className={s.quiet}>
        위 유리의 전하는 0으로 놓았습니다. 아래의 노출 면적과 전기장 감도를 정확히 알고 있다고 둔 시간 소실
        시험입니다. 모형의 보정 오차나 기계의 응답 지연까지 더하면 구분은 더 어려워집니다.
      </p>
    </div>
  );
}
const sign = (v: number | null) =>
  v === null ? "열림" : v === 0 ? "0" : v >= 100 ? f(v, 0) : v < 0.01 ? f(v, 4) : f(v, 2);
const reveal = (q: string) =>
  q === "weak"
    ? "0.3에서 시작해 90 ms마다 약 37%로 줄어듭니다."
    : q === "short"
      ? "6에서 시작해 0.1 ms마다 약 37%로 줄어듭니다."
      : q === "none"
        ? "모든 시각에 입력이 0입니다."
        : "처음 6 중 4.8은 3 ms, 1.2는 90 ms의 시간 상수로 줄어듭니다.";
export function Limits() {
  const [label, device] = useState("thin"),
    [mode, pick] = useState("three"),
    [i, move] = useState(5);
  const test = envelope(label, mode),
    t = study.times[i];
  const [a, b] = test.interval[i];
  const ok = a !== null;
  const max = Math.max(...test.rows.map((r) => r.signal));
  const source = Math.max(...test.truth, 1);
  const ceiling = source * 1.6;
  const experiment = apparatus(label);
  return (
    <div className={s.plot}>
      <h3>시간 상수를 숨기고, 기록만으로 범위를 구합니다</h3>
      <Choice name="시편 종류" value={label} options={choices} onChange={device} />
      <Choice name="비교할 기록" options={cases} value={mode} onChange={pick} />
      <p className={s.quiet}>
        {reveal(test.kind)} {test.drift === 2 ? "단, 20 mm/s에서는 처음 전하를 두 배로 늘렸습니다." : ""}{" "}
        단위는 µC/m²입니다. 이 모양과 초기값은 범위를 푸는 계산에 알려주지 않았습니다.
      </p>
      <Metrics
        items={[
          ["판독 수", test.rows.length, "개"],
          ["최대 신호", short(max), "pC"],
          ["절대 오차항", "±" + f(test.error), "pC"],
        ]}
      />
      {!ok ? (
        <p role="status" className={s.warn}>
          두 속도를 한 소실 곡선으로 설명할 수 없습니다. 속도마다 처음 형성량이 같다는 가정부터 다시
          시험하세요. 입력에 관해 양쪽 기록이 공유하는 범위를 보고하지 않습니다.
        </p>
      ) : (
        <>
          <div className={s.legend}>
            <span>
              <i style={{ background: inks[1] }} />
              가능한 값을 감싼 구간
            </span>
            <span>
              <i style={{ background: inks[0] }} />
              숨겨 둔 입력
            </span>
          </div>
          <p className={s.quiet}>
            왼쪽은 이탈 뒤 경과 시간, 가로축은 0 ~ {f(ceiling, 2)} µC/m²입니다. 화살표는 화면보다 큰 값, ∞는
            유한한 상한을 정하지 못한 경우입니다.
          </p>
          {test.interval.map(([lo, hi], j) => {
            const z = 100 * Math.min(1, (lo ?? 0) / ceiling),
              end = 100 * Math.min(1, (hi ?? Infinity) / ceiling);
            return (
              <div className={p.bar} key={j}>
                <span>{study.times[j]} ms</span>
                <button
                  aria-pressed={j === i}
                  onClick={() => move(j)}
                  aria-label={study.times[j] + " ms 범위"}
                >
                  <i style={{ background: inks[1], opacity: 0.68, left: z + "%", width: end - z + "%" }} />
                  <i style={{ background: inks[0], left: (test.truth[j] / ceiling) * 100 + "%", width: 3 }} />
                </button>
                <output>{hi === null ? "∞" : hi > ceiling ? "→" : sign(hi)}</output>
              </div>
            );
          })}
          <Metrics
            items={[
              [t + " ms 하한", sign(a), "µC/m²"],
              ["상한", b === null ? "정해지지 않음" : sign(b), b === null ? "" : "µC/m²"],
              ["실제 합성 입력", f(test.truth[i], 3), "µC/m²"],
            ]}
          />
          <p className={s.status}>
            {t === 0
              ? "첫 순간에만 컸다가 사라진 양이 더 있어도 기록이 허용하는 오차와 모순되지 않습니다."
              : a === 0
                ? "0도 가능한 범위에 들어갑니다. 미검출이 정확한 0을 뜻하지는 않습니다."
                : "이 조건에서는 " +
                  t +
                  " ms 뒤에도 최소 " +
                  sign(a) +
                  " µC/m²가 남아야 기록을 설명할 수 있습니다."}
          </p>
        </>
      )}
      <details>
        <summary>같은 가상 시편에서 하나씩 조건 바꾸기</summary>
        <Grid
          heads={["조합", "처음 하한", "5 ms 뒤 구간", "20 ms 뒤 구간"]}
          rows={experiment.examples
            .slice(0, 6)
            .map((e) => [
              cases[e.name],
              sign(e.interval[0][0]),
              ...[5, 7].map((j) => e.interval[j].map(sign).join(" ~ ")),
            ])}
        />
        <p className={s.quiet}>
          µC/m² · 서로 다른 속도와 오차의 기록입니다. 표의 첫 여섯 조건에는 모두 같은 두 성분의 감소 곡선을
          넣었습니다.
        </p>
      </details>
    </div>
  );
}
