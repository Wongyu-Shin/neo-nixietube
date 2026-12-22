"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, f } from "../charts";
import { useEffect, useRef } from "react";
import { base, Download } from "../../lab/ui";
import { pct } from "../charts";
import { saveText } from "../../study/Controls";
import {
  estimate,
  screenRows,
  defaults,
  features,
  cumulative,
  cases,
  parse,
  conditions,
  fullHeader,
  type Trace as Input,
  type Tolerance,
} from "./model";
import catalog from "../split-null.json";
const file = (name: string) => "metal-split-input-" + name + ".csv";
const presets = { ...cases, local: "내 파일 · 브라우저에서 읽기" };
export function Integrator() {
  const [target, choose] = useState("fool"),
    [data, accept] = useState<Input | null>(null),
    [error, warn] = useState(""),
    [params, set] = useState(defaults);
  const [where, toggle] = useState("motion"),
    [mark, pick] = useState(0),
    [threshold, level] = useState(0.775);
  const version = useRef(0);
  const adjust = (v: Partial<Tolerance>) => set({ ...params, ...v });
  useEffect(() => {
    if (target === "local") return;
    const ctl = new AbortController();
    const seq = ++version.current;
    fetch(base + "/lab/" + file(target), { signal: ctl.signal })
      .then((r) => {
        if (!r.ok) throw Error("계산표를 읽지 못했습니다.");
        return r.text();
      })
      .then((s) => {
        if (seq === version.current) accept(parse(s));
      })
      .catch((e) => {
        if (!ctl.signal.aborted && seq === version.current) warn(String(e));
      });
    return () => ctl.abort();
  }, [target]);
  function reset(k: string) {
    version.current++;
    accept(null);
    warn("");
    pick(0);
    choose(k);
  }
  async function useFile(f: File) {
    reset("local");
    const n = version.current;
    try {
      if (f.size > 8_000_000) throw Error("8 MB를 넘는 파일입니다.");
      const q = parse(await f.text());
      if (n === version.current) accept(q);
    } catch (e) {
      if (n === version.current) warn(String(e));
    }
  }
  const nums = data ? features(data) : null;
  const q = nums ? estimate(nums, params) : null;
  const observed = q && data ? cumulative(data, q) : null;
  const notes = data ? conditions(data) : [];
  if (q && data?.wide && data.repeat * 1000 > params.end)
    notes.push("같은 극성 반복 사이의 차이가 큽니다. 움직임과 영점 오차를 먼저 확인하세요.");
  if (q && (q.ratio < -0.05 || q.ratio > 1.05))
    notes.push("기준 0~100%를 크게 벗어납니다. 부호와 경로부터 확인하세요.");
  if (q && (q.c < 8.5 || q.c > 11.5 || q.g < 0.65 || q.g > 1.65))
    notes.push("보정값이 이 예제의 1 GΩ, 10 pF 가정과 멉니다.");
  const flags = data && data.t.length > 0;
  const show = data
    ? data.t
        .map((_, i) => i)
        .filter((i) =>
          where === "out"
            ? data.t[i] >= data.t.at(-1)! - Math.min(4, data.t.at(-1)!)
            : where === "start"
              ? data.t[i] <= 3
              : where === "middle"
                ? data.t[i] >= 11 && data.t[i] <= 151
                : true,
        )
    : [];
  const line =
    data && show.length > 1
      ? screenRows(show, [data.z, data.a, data.b, ...(observed ? [observed] : [])])
      : [0, 1].filter((i) => data && i < data.t.length);
  const at = Math.min(mark, line.length - 1);
  const msg = !q
    ? "재교정 필요"
    : notes.length || (target === "local" && !data?.wide)
      ? "조건 확인"
      : q.lo >= threshold
        ? "구간 전체가 기준 이상"
        : q.hi < threshold
          ? "구간 전체가 기준 미만"
          : "판정 보류";
  return (
    <div className={s.plot}>
      <h3>끝점의 전하를 읽는 계산기</h3>
      <div className={p.two}>
        <Choice name="시험 파형" options={presets} value={target} onChange={reset} />
        <Choice
          name="파형 확대"
          options={{ motion: "153 ms 전체", start: "처음 3 ms", middle: "이동하는 구간", out: "마지막 4 ms" }}
          value={where}
          onChange={(v) => {
            toggle(v);
            pick(0);
          }}
        />
      </div>
      <div className={s.rel}>
        {target !== "local" && <Download file={file(target)}>이 예제의 CSV</Download>}
        <label className="btn" style={{ maxWidth: "100%", cursor: "pointer" }}>
          내 CSV 열기
          <input
            aria-label="진단용 파형 CSV"
            type="file"
            accept=".csv,text/csv"
            style={{ maxWidth: "100%", width: 122 }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void useFile(f);
              e.target.value = "";
            }}
          />
        </label>
        <button onClick={() => saveText("loop-ABBA.csv", fullHeader + "\n")}>네 번 측정용 열 이름</button>
      </div>
      <p className="hint">
        {show.length > line.length && "그래프는 구간별 극값을 표시하고 적분에는 모든 행을 씁니다. "}
        {target === "local"
          ? "선택한 파일은 브라우저 안에서만 처리합니다."
          : "계산으로 만든 1 GΩ 예시입니다. 측정 오차는 아래의 범위로만 추가합니다."}
      </p>
      {error && <p role="alert">{error}</p>}
      {!flags && !error && (
        <p role="status">
          {target === "local" ? "위의 내 CSV 열기에서 파일을 골라 주세요." : "파형을 준비하는 중입니다."}
        </p>
      )}
      {data && nums && (
        <>
          <Trace
            x={line.map((i) => data.t[i])}
            series={[
              { name: "대상", values: line.map((i) => data.z[i] * 1000) },
              { name: "빈 주기", values: line.map((i) => data.a[i] * 1000) },
              { name: "기준 주입", values: line.map((i) => data.b[i] * 1000) },
            ]}
            label="기준전위를 뺀 변화 mV · 시간"
            marker={at}
            cursor={pick}
            unit="ms"
          />
          <Grid
            heads={["파형", "마지막 − 처음 mV", "적분 mV·ms"]}
            rows={[nums.z, nums.a, nums.b].map(([d, a], i) => [
              ["대상", "빈 주기", "기준 주입"][i],
              f(1000 * d, 4),
              f(1000 * a, 4),
            ])}
          />
          <h3>측정·교정의 오차 가정</h3>
          <div className={p.two}>
            <Range
              name="끝점 전압 차의 오차"
              min={0}
              max={2000}
              step={10}
              value={params.end}
              unit="µV"
              onChange={(end) => adjust({ end })}
            />
            <Range
              name="주기 평균 전압 오차"
              min={0}
              max={300}
              value={params.mean}
              unit="µV"
              onChange={(mean) => adjust({ mean })}
            />
            <Range
              name="기준 주입량 오차"
              min={0}
              max={10}
              value={params.ref}
              step={0.1}
              onChange={(ref) => adjust({ ref })}
              unit="%"
            />
            <Range
              name="기준 환산값 오차"
              min={0}
              max={30}
              value={params.factor}
              step={0.5}
              onChange={(factor) => adjust({ factor })}
              unit="%"
            />
            <Range
              name="분리되지 않은 다른 전하"
              min={0}
              max={200}
              value={params.other}
              onChange={(other) => adjust({ other })}
              unit="fC"
            />
            <Range
              name="비교할 잔량 비율"
              min={0.5}
              max={1}
              step={0.005}
              value={threshold}
              onChange={level}
              format={(v) => pct(v, 1)}
            />
          </div>
          <div className="picks">
            <button onClick={() => set(defaults)}>기본 오차</button>
            <button onClick={() => set({ end: 0, mean: 0, ref: 0, factor: 0, other: 0 })}>
              오차 없음 가정
            </button>
          </div>
          <div aria-live="polite" className={p.result}>
            <strong>{msg}</strong>
            <output style={{ fontSize: 18 }}>
              {q ? pct(q.lo, 2) + " ~ " + pct(q.hi, 2) : "두 기준을 분리할 수 없음"}
            </output>
            <span>
              값을 0이나 100%로 잘라내지 않습니다. 기준선은 {pct(threshold)}이며 최종 방전 판정과 별개입니다.
            </span>
          </div>
          {notes.map((v) => (
            <p key={v} className="hint">
              {v}
            </p>
          ))}
          {target === "local" && !data.wide && (
            <p>
              정리된 세 파형에서 반복 실험의 일치 여부는 확인할 수 없습니다. 오차의 근거와 원래 네 궤적을
              별도로 검토해 주세요.
            </p>
          )}
          {q && observed ? (
            <>
              <Metrics
                items={[
                  ["추정 저항", f(1 / q.g, 4), "GΩ"],
                  ["추정 용량", f(q.c, 4), "pF"],
                  ["추정 비율", pct(q.ratio, 3)],
                ]}
              />
              <Trace
                x={line.map((i) => data.t[i])}
                series={[{ name: "전극과 배선에 나타난 누적량", values: line.map((i) => observed[i]) }]}
                unit="ms"
                cursor={pick}
                marker={at}
                label="누적량 pC · 시간"
              />
              <p>
                {f(data.t[line[at]], 4)} ms의 누적량은 {f(observed[line[at]], 5)} pC입니다. 기울기와 전압이
                남아 있는 중간에는 배선이 함께 보입니다. 전극과 배선을 같은 전위로 돌려놓은{" "}
                <b>주기 끝의 {f(q.pad, 6)} pC</b>를 기준 {f(catalog.scale, 6)} pC와 비교합니다.
              </p>
              <button
                className="btn"
                onClick={() =>
                  saveText(
                    "balanced-charge.csv",
                    [
                      "t_ms,raw_mV,charge_pC",
                      ...data.t.map((v, i) => [v, data.z[i] * 1000, observed[i]].join(",")),
                    ].join("\n"),
                  )
                }
              >
                적분 결과 내려받기
              </button>
            </>
          ) : (
            <p>
              오차 안에서 역산한 저항이나 용량이 양수로 유지되지 않거나 두 기준의 응답이 비슷합니다. 기준
              신호를 확인하기 전에는 보존율을 읽지 않습니다.
            </p>
          )}
        </>
      )}
    </div>
  );
}
