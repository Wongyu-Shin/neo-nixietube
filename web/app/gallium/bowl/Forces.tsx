"use client";
import { useState } from "react";
import { Range, Metrics } from "../../study/Controls";
import { Switch, Plot, f, warm, cool, pale } from "../tilt/Chart";

import s from "../loupe/loupe.module.css";
import u from "../cups/cups.module.css";
import arc from "./arc.json";
import model from "./model.json";
import forecasts from "./forecast.json";
import drive from "./drive.json";
import b from "./bowl.module.css";
const sources = {
  main: "기본",
  vertical: "화면 아래를 0°",
  ball: "구름 관성",
  preload: "남은 변형 +0.1",
  reverse: "남은 변형 −0.1",
  short: "길이 −10%",
  long: "길이 +10%",
  axis: "원 중심",
  horizontal: "세로 절단",
  plane: "면적 중심",
};
const methods = { speed: "속도", time: "시간", path: "이동량", both: "시간과 이동량" };
const labels: Record<string, string> = {
  ...methods,
  ar: "직전 두 값",
  last: "마지막 위치",
  mean: "최근 8장",
  past: "이전 궤적 포함",
  fixed: "낙하 기준",
};
const samples = arc.points.filter((z) => z.i >= 42 && z.i < 96);
export function Fit() {
  const [end, setEnd] = useState(69),
    [kind, setLaw] = useState("both"),
    [scenario, choose] = useState("main"),
    [frame, move] = useState(72);
  const variants = model.variants.filter((z) => z.case === scenario && z.until === end);
  const fit = variants.find((p) => p.law === kind) ?? variants.at(-1)!;
  const field =
    scenario === "axis"
      ? "axis"
      : scenario === "horizontal"
        ? "horizontal"
        : scenario === "plane"
          ? "area"
          : "deg";
  const target = samples.map((o) => o[field]);
  const diff = target.map((y, i) => fit.pred[i] - y);
  const t = samples.map((q) => q.ms),
    idx = frame - 42;
  const held: [number, number] = [t[end - 41], t.at(-1)!];
  const [d, k, l, m] = fit.pars;
  return (
    <div className={s.lab} data-bowl="law">
      <div className={s.head}>
        <b>흔들림을 어디까지 보고 맞출까요</b>
        <span>42~95번 · {samples.length}장</span>
      </div>
      <Switch<string>
        name="힘 모형 조건"
        value={scenario}
        options={sources}
        change={(p) => {
          choose(p);
          setLaw("both");
          setEnd(69);
        }}
      />
      {scenario === "main" && (
        <Range name="계수를 맞출 마지막 번호" min={59} max={79} step={10} value={end} onChange={setEnd} />
      )}
      <Switch<string>
        name="힘을 정하는 값"
        value={fit.law}
        options={Object.fromEntries(variants.map((p) => [p.law, labels[p.law]]))}
        change={setLaw}
      />
      <Plot
        x={t}
        title="각도와 시간(ms) · 옅은 배경은 맞출 때 뺀 뒷부분"
        unit="°"
        band={held}
        index={idx}
        lines={[
          ["관측", pale, target],
          ["계산", warm, fit.pred],
        ]}
        digits={2}
      />
      <Plot
        x={t}
        title="계산에서 관측을 뺀 값"
        unit="°"
        band={held}
        index={idx}
        lines={[["오차", cool, diff]]}
        digits={2}
      />
      <Range name="오차를 확인할 번호" min={42} max={95} value={frame} onChange={move} />
      <Metrics
        items={[
          [end + "번까지의 오차", f(fit.train, 3), "°"],
          [end + 1 + "~95번 오차", f(fit.test, 3), "°"],
          ["뒤쪽 최대 절댓값", f(fit.largest, 3), "°"],
        ]}
      />
      <div className={b.list}>
        {variants.map((v) => (
          <div key={v.law}>
            {labels[v.law]}
            <span>
              <i
                style={{
                  width: Math.min((v.test / 15) * 100, 100) + "%",
                  background: v === fit ? warm : cool,
                }}
              />
            </span>
            <b>{f(v.test)}°</b>
          </div>
        ))}
      </div>
      <p className={s.note}>
        막대는 뒤쪽 오차이며 오른쪽 끝은 15°입니다. 맞춘 계수는 b = {f(d, 3)}, k = {f(k, 3)}, λ = {f(l, 3)}, μ
        = {f(m, 3)}입니다. 쓰지 않은 항은 0입니다.
      </p>
      {fit.atBound && (
        <p className={u.warn}>
          맞춘 값이 탐색 범위의 끝에 닿았습니다. 실제 값이 그 숫자라고 믿기 전에 제한을 바꾸거나 더 단순한
          식을 시험해야 합니다.
        </p>
      )}
    </div>
  );
}
const options = {
  fixed: labels.fixed,
  past: labels.past,
  both: labels.both,
  time: labels.time,
  path: labels.path,
  speed: labels.speed,
  ar: labels.ar,
  last: labels.last,
  mean: labels.mean,
};
const orientations = {
  "0": "낙하 이차식",
  "1": "낙하 범위 왼끝",
  "2": "낙하 범위 오른끝",
  "3": "화면의 아래",
};
export function Future() {
  const [at, move] = useState(5),
    [kind, method] = useState("fixed"),
    [base, turn] = useState("0");
  const predictions = forecasts.results;
  const fit = predictions[at],
    fitted = drive.fits[at + predictions.length * Number(base)];
  const col = fit.rows.find((r) => r.kind === kind);
  const first = fit.end - 41;
  const next = col?.pred ?? fitted.pred.slice(first, first + 12);
  const error = col?.test ?? fitted.test;
  const data = predictions.map(
    (q, i) => q.rows.find((r) => r.kind === kind)?.test ?? drive.fits[i + predictions.length * +base].test,
  );
  const median = [...data].sort((a, b) => a - b)[6];
  const ref = kind === "fixed" ? fitted.down : col?.ref;
  const mixed = kind === "fixed" ? fitted.switch : col?.switch;
  const reading = mixed?.find((p) => p.at === 36)?.values.at(-1);
  const spike = [...fit.rows, { kind: "fixed", test: fitted.test }].sort((a, b) => a.test - b.test);
  return (
    <div className={s.lab} data-bowl="later">
      <div className={s.head}>
        <b>뒤의 열두 장을 가리고 계산</b>
        <span>
          {fit.end + 1}~{fit.end + 12}번
        </span>
      </div>
      <Range
        name="미래 예측의 기준 번호"
        min={0}
        max={predictions.length - 1}
        value={at}
        onChange={move}
        format={(j) => String(predictions[j].end)}
      />
      <Switch<string> name="다음 열두 장을 예측할 방법" options={options} value={kind} change={method} />
      {kind === "fixed" && (
        <Switch<string> name="낙하 방향을 정하는 방법" options={orientations} value={base} change={turn} />
      )}
      <Plot
        x={fit.t}
        title="앞 구간을 본 뒤 계산한 다음 12장의 방향 · 가로축 ms"
        unit="°"
        markers
        lines={[
          ["관측", pale, fit.follow],
          ["예측", warm, next],
        ]}
        range={[Math.min(-7, ...fit.follow, ...next) - 0.2, Math.max(-4, ...fit.follow, ...next) + 0.2]}
        digits={2}
      />
      <Metrics
        items={[
          ["선택한 구간의 오차", f(error, 3), "°"],
          ["13개 구간 중앙값", f(median, 3), "°"],
          ["계산에 쓴 기준 방향", ref === undefined ? "해당 없음" : f(ref, 2) + "°"],
        ]}
      />
      <div className={b.list}>
        {spike.map((row) => (
          <div key={row.kind}>
            {labels[row.kind]}
            <span>
              <i
                style={{
                  width: (row.test / spike.at(-1)!.test) * 100 + "%",
                  background: row.kind === kind ? warm : cool,
                }}
              />
            </span>
            <b>{f(row.test)}°</b>
          </div>
        ))}
      </div>
      <p className={s.note}>
        위 막대는 {fit.end}번까지 썼을 때의 오차입니다. 가장 큰 오차가 막대 끝에 맞춰집니다. ‘낙하 기준’의
        기준 방향은 {f(fitted.down, 3)}°입니다.
      </p>
      <Plot
        x={predictions.map((q) => q.end)}
        index={at}
        title="위치 자료를 잘라낸 번호별 12장 예측 오차"
        unit="°"
        lines={
          [
            [labels[kind], warm, data],
            ["최근 8장 평균", cool, predictions.map((q) => q.rows.find((v) => v.kind === "mean")!.test)],
          ].filter((_, j) => j === 0 || kind !== "mean") as [string, string, number[]][]
        }
        markers
        digits={2}
      />
      {kind === "fixed" && (
        <>
          <p className={u.rule}>
            처음 올라온 운동이 남긴 상태는 {f(fitted.initial, 4)}입니다. 같은 모형에 계속 맡기면 96~123번
            평균이 {f(fitted.late, 2)}°가 됩니다. 영상에서 읽은 평균은 −5.80°입니다.
          </p>
          <Metrics
            items={[
              ["힘의 포화값", f(fitted.micro, 2), "µN"],
              ["힘이 변하는 거리", f(fitted.mm, 3), "mm"],
              ["힘과 중력이 균형인 각도 상한", f(fitted.deg, 2), "°"],
            ]}
          />
        </>
      )}
      {reading !== undefined && (
        <p className={u.read}>
          이 계수로 전기 기여를 10%로 놓고 36 ms에 부하를 연결한 모의 실험을 기준 판독기로 읽으면{" "}
          {f(reading * 100, 2)}%입니다. 모형이 바뀌면 잡음이 없어도 값이 달라집니다.
        </p>
      )}
      {col?.bound && <p className={u.warn}>계수 중 하나가 정한 범위의 끝에 닿았습니다.</p>}
    </div>
  );
}
