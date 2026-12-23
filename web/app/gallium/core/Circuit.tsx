"use client";
import { useState } from "react";
import { Range, Metrics, Choice } from "../../study/Controls";
import { Plot, Switch, f, warm, cool, purple } from "../tilt/Chart";
import { Grid } from "../../lab/ui";
import s from "../loupe/loupe.module.css";
import css from "./slate.module.css";
import data from "./amplifier.json";
import traces from "./response.json";
import bench from "./stability.json";

const kinds = { pair: "두 부호", uniform: "한 부호" };
type Kind = keyof typeof kinds;
const numeric = (arr: number[], suffix: string) =>
  Object.fromEntries(arr.map((x) => [String(x), x + " " + suffix]));
const speeds = numeric([20, 60, 100, 150, 300], "mm/s");

export function Trace() {
  const [kind, pick] = useState<Kind>("pair"),
    [lead, read] = useState<"C" | "R">("C");
  const [x, at] = useState(7);
  const rows = traces.filter((r) => r.pattern === kind);
  const i = x + 30,
    row = rows[i],
    times = rows.map((r) => Math.round(r.time_s * 1e3));
  const out = rows.map((r) => r[(lead + "_out_V") as "C_out_V" | "R_out_V"] * 1000);
  const sig = rows.map((r) => r[(lead + "_pC") as "C_pC" | "R_pC"]);
  const raw = rows.map((r) => r[(lead + "_raw") as "C_raw" | "R_raw"]);
  const est = rows.map((r) => r[(lead + "_read") as "C_read" | "R_read"]);
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>전압에서 전하로</b>
        <span>100 mm/s · 47 pF와 1 GΩ</span>
      </div>
      <Switch name="전압 기록에 쓴 자국" options={kinds} value={kind} change={pick} />
      <Switch name="전압 기록의 채널" options={{ C: "가운데 C", R: "오른쪽 R" }} value={lead} change={read} />
      <Plot title="시각(ms)" index={i} x={times} unit="mV" digits={2} lines={[["출력 − 기준", warm, out]]} />
      <Plot
        title="시각(ms)"
        index={i}
        x={times}
        unit="pC"
        digits={3}
        lines={[
          ["입력", cool, sig],
          ["순간 전압만", warm, raw],
          ["저항분 포함", purple, est],
        ]}
      />
      <Range name="전압을 읽는 위치" value={x} onChange={at} min={-30} max={30} unit="mm" />
      <div className="picks">
        {[-30, 7, 30].map((v) => (
          <button key={v} aria-pressed={x === v} onClick={() => at(v)}>
            {v} mm
          </button>
        ))}
      </div>
      <Metrics
        items={[
          ["시각", f(row.time_s, 3), "초"],
          ["필요한 보정", f(sig[i] - raw[i], 4), "pC"],
          ["복원 뒤 차이", f(est[i] - sig[i], 4), "pC"],
        ]}
      />
      <p className={s.note}>
        주황은 모의 출력에 −47 pF를 곱한 전하입니다. 보라색은 순차 변환기의 첫 표본 시각을 고정하고
        변환·적분한 기록입니다. 두 선의 차이에는 표본 간격과 반올림 영향도 들어 있습니다.
      </p>
    </div>
  );
}

function Errors({
  row,
}: {
  row: { C7: number | null; R7: number | null; C30: number | null; clipped: boolean; vpeak: number };
}) {
  if (row.clipped || row.C7 === null || row.R7 === null || row.C30 === null)
    return (
      <output className={css.result} data-alert="true">
        <strong>판독 보류 · ±1.25 V 초과</strong>계산한 출력의 최대 크기가 {f(row.vpeak, 3)} V입니다. 용량을
        키우거나 저항을 줄여 다시 시험하세요.
      </output>
    );
  const maximum = Math.max(row.C7, row.R7, row.C30);
  return (
    <>
      <Grid
        heads={["C · 중간", "R · 중간", "C · 도착"]}
        rows={[[row.C7, row.R7, row.C30].map((n) => f(n, 5) + " pC")]}
      />
      <output className={css.result} aria-live="polite" data-alert={maximum > 0.1}>
        <strong>세 판독의 최대 오차 {f(maximum, 4)} pC</strong>
        {maximum > 0.1
          ? "가정한 오차 한도 0.10 pC를 넘습니다."
          : "시험한 입력에서 0.10 pC까지 " +
            f(0.1 - maximum, 4) +
            " pC 남습니다. 배선의 마찰과 잡음도 이 안에 들어야 합니다."}
      </output>
    </>
  );
}

export function Limits() {
  const [kind, pattern] = useState<Kind>("pair"),
    [speed, move] = useState("100"),
    [r, res] = useState("1"),
    [cf, cap] = useState("47"),
    [rate, sample] = useState("650");
  const [ib, current] = useState("0.002"),
    [clock, offset] = useState("0"),
    [tol, adjust] = useState("0.001");
  const row = data.find(
    (v) =>
      v.pattern === kind &&
      v.speed === Number(speed) &&
      v.cf === Number(cf) &&
      v.r === Number(r) &&
      v.rate === Number(rate) &&
      v.clock_ms === 0,
  )!;
  const tab = bench.find(
    (v) =>
      v.pattern === kind &&
      v.speed === Number(speed) &&
      v.clock_ms === Number(clock) &&
      v.pA === Number(ib) &&
      v.tol === Number(tol),
  )!;
  return (
    <div className={s.lab}>
      <div className={s.head}>
        <b>세 판독이 0.10 pC 안에 드는가</b>
        <span>모의 입력과 16가지 시작 시각</span>
      </div>
      <Switch name="회로에 넣는 자국" options={kinds} value={kind} change={pattern} />
      <Choice name="방울의 일정 속도" options={speeds} value={speed} onChange={move} />
      <h3>저항과 축전기 선택</h3>
      <div className={s.two}>
        <Choice name="저항" value={r} onChange={res} options={numeric([0.1, 1, 10], "GΩ")} />
        <Choice name="축전기" value={cf} onChange={cap} options={numeric([10, 22, 47, 100], "pF")} />
      </div>
      <Choice
        name="초당 두 채널 변환 합계"
        value={rate}
        onChange={sample}
        options={numeric([400, 650, 860], "회")}
      />
      <Metrics
        items={[
          ["출력 최댓값", f(row.vpeak, 4), "V"],
          ["입력 전위 편차", f(row.vin_uV, 3), "µV"],
          ["RC 시간", f(row.r * row.cf, 1), "ms"],
        ]}
      />
      <Errors row={row} />
      <p className={s.note}>
        아날로그 출력을 그대로 쓴 61개 위치에서 순간 전압만 사용한 최대 오차는 {f(row.rawError, 5)} pC입니다.
        1 mm를 32번으로 나눠 적분한 모의 출력의 최대 오차는 {f(row.integratedError, 6)} pC입니다. 이 둘은 선형
        증폭기가 포화되지 않았다고 가정한 값입니다.
      </p>
      <h3>고정 회로에서 교정 오차 추가</h3>
      <p className={s.note}>
        위의 {kinds[kind]}와 속도 {speed} mm/s를 유지합니다. 이 비교에 쓰는 회로는 47 pF · 1 GΩ · 두 채널 합
        650회/초로 고정합니다.
      </p>
      <Choice
        name="보정 뒤 남긴 입력 전류"
        options={{
          "0": "0 fA · 이상적",
          "0.002": "2 fA · 대표값 크기",
          "0.02": "20 fA · 비교",
          "2": "2 pA · 온도 범위 한도 크기",
        }}
        value={ib}
        onChange={current}
      />
      <div className={s.two}>
        <Choice
          name="판독 시각의 이동"
          value={clock}
          onChange={offset}
          options={numeric([-3, -1, 0, 1, 3], "ms")}
        />
        <Choice
          name="용량과 전도도의 상대 오차"
          value={tol}
          onChange={adjust}
          options={{ "0": "정확함", "0.001": "±0.1%", "0.01": "±1%" }}
        />
      </div>
      <Metrics
        items={[
          ["통과 시간", f(60 / Number(speed), 2), "초"],
          ["전류 × 시간", f((Number(ib) * 60) / Number(speed), 4), "pC"],
          ["위치 차", f((Number(clock) * Number(speed)) / 1000, 3), "mm"],
        ]}
      />
      <Errors row={tab} />
      <p className={s.note}>
        정지 기준을 잡은 뒤 출발 순간부터 각 채널에 같은 크기의 일정한 추가 전류를 주고 두 채널 부호의 모든
        조합을 비교합니다. 같은 부품이라도 바탕값이 안정되면 남는 전류는 더 작고, 오염이나 온도 변화가 있으면
        더 클 수 있습니다.
      </p>
      <div className="picks">
        <button
          onClick={() => {
            pattern("pair");
            move("100");
            cap("47");
            res("1");
            sample("650");
            offset("0");
            adjust("0.001");
            current("0.002");
          }}
        >
          회로 예시 복원
        </button>
      </div>
    </div>
  );
}
