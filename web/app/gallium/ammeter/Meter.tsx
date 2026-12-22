"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, short, f } from "../charts";
import { pct } from "../charts";
import { saveText } from "../../study/Controls";
import {
  defaults,
  speeds,
  resistors,
  waveform,
  classify,
  preset,
  states,
  order,
  type Params,
  type State,
} from "./model";
import bench from "../split-meter.json";

const choices = {
  ideal: "세 가지 기준 상태",
  link: "분리 뒤 누설",
  late: "출발 후에도 이어짐",
  mix: "누설 반례",
};
export function Meter() {
  const [cfg, edit] = useState(defaults),
    [mode, set] = useState("ideal"),
    [limit, add] = useState(1),
    [x, point] = useState(9);
  const setMode = (m: string) => {
    set(m);
    edit({
      ...defaults,
      speed: cfg.speed,
      rf: cfg.rf,
      resistance: m === "link" ? 300 : m === "mix" ? 10 : null,
      fill: m === "mix" ? 0.5 : 1,
      disconnect: m === "late" ? 6 : 0,
    });
  };
  const change = (u: Partial<Params>) => edit({ ...cfg, ...u });
  const r = waveform(cfg);
  const q = classify(cfg, limit, r);
  const band = preset(cfg),
    i = Math.round(x * 64),
    here = r.trace[i],
    peers = order.map((kind) => waveform({ ...defaults, kind, rf: cfg.rf, speed: cfg.speed }));
  const traces = mode === "ideal" ? peers : [...peers, r];
  const summary = bench.stats.find((t) => t.rf === cfg.rf && t.speed === cfg.speed)!;
  const pick = (k: number) => point(k / 64);
  const save = () => {
    const cols = Object.keys(here) as (keyof typeof here)[];
    saveText(
      "bias-probe.csv",
      [
        "kind,drive_V,speed_mm_s,rf_Gohm,release_mm,fill,leak_Gohm," + cols.join(","),
        ...r.trace.map((t) =>
          [
            cfg.kind,
            0.05,
            cfg.speed,
            cfg.rf,
            cfg.disconnect,
            cfg.fill,
            cfg.resistance,
            ...cols.map((c) => t[c]),
          ].join(","),
        ),
      ].join("\n"),
    );
  };
  return (
    <div className={s.plot}>
      <h3>50 mV를 움직이는 동안 유지</h3>
      <div className={p.two}>
        <Choice name="전기적 연결" options={choices} value={mode} onChange={setMode} />
        {mode === "ideal" && (
          <Choice
            name="수치를 읽을 대상"
            options={states}
            value={cfg.kind}
            onChange={(v) => change({ kind: v as State })}
          />
        )}
        <Choice
          name="되먹임 저항"
          options={resistors}
          value={String(cfg.rf)}
          onChange={(v) => change({ rf: +v })}
        />
        <Choice
          name="이동 속도"
          options={speeds}
          value={String(cfg.speed)}
          onChange={(v) => change({ speed: +v })}
        />
        {mode === "late" && (
          <Range
            name="처음 끊긴 위치"
            min={0}
            max={14}
            step={0.5}
            value={cfg.disconnect}
            onChange={(disconnect) => change({ disconnect })}
            unit="mm"
          />
        )}
        {mode === "link" && (
          <>
            <Range
              name="충전율"
              min={0}
              max={1}
              step={0.01}
              value={cfg.fill}
              onChange={(fill) => change({ fill })}
              format={(v) => pct(v, 0)}
            />
            <Range
              name="금속 자국의 저항"
              min={-2}
              max={5}
              step={0.01}
              value={Math.log10(cfg.resistance!)}
              onChange={(x) => change({ resistance: 10 ** x })}
              unit="GΩ"
              format={(v) => short(10 ** v)}
            />
          </>
        )}
      </div>
      <Trace
        x={r.trace.map((z) => z.y)}
        series={traces.map((v, j) => ({
          name: j === 3 ? "선택 조건" : states[order[j]],
          values: v.trace.map((t) => t.mv),
        }))}
        label="오른쪽 채널 mV · 이동 거리"
        unit="mm"
        marker={i}
        cursor={pick}
      />
      <Range
        name="위치"
        min={0}
        max={14}
        value={x}
        step={0.0625}
        unit="mm"
        onChange={point}
        format={(v) => f(v, 2)}
      />
      <Metrics
        items={[
          ["전극이 가진 전하", short(here.pad), "pC"],
          ["한쪽 방울 전하량", short(here.q), "pC"],
          ["선택한 출력", short(here.mv), "mV"],
        ]}
      />
      <Trace
        x={r.trace.map((z) => z.y)}
        series={[
          { name: "전극 전하", values: r.trace.map((z) => z.pad) },
          { name: "계속 통할 때와의 차", values: r.trace.map((z) => z.contrast) },
        ]}
        label="선택 조건 pC · 이동 거리"
        cursor={pick}
        marker={i}
        unit="mm"
      />
      <p>
        오른쪽 금속의 전하는 {short(-here.q)} pC, 오른쪽에서 왼쪽을 뺀 전위차는 {short(here.volts)} V입니다.
        전하를 가진 전극과 금속의 부호를 따로 보세요. 전극의 전하가 줄어드는 동안 출력은 음수입니다.
      </p>
      <h3>구간 두 곳으로만 가려내면</h3>
      <Range
        name="각 평균에 더 허용할 오차"
        min={0}
        max={12}
        step={0.1}
        value={limit}
        onChange={add}
        unit="mV"
      />
      <Grid
        heads={["평균 mV", "앞 5.5~7 mm", "뒤 10~11.5 mm"]}
        rows={[
          ...order.map((v, k) => [
            states[v],
            ...[0, 1].map((j) => f(band.bounds[k][0][j] - limit) + " ~ " + f(band.bounds[k][1][j] + limit)),
          ]),
          ["선택 파형", f(r.A, 3), f(r.B, 3)],
        ]}
      />
      <div className={p.result}>
        <strong>겹치는 기준 파형</strong>
        <output style={{ fontSize: 18 }}>{q.map((t) => states[t]).join(" · ") || "없음"}</output>
        <span>기준 세 개가 서로 닿기 시작하는 추가 오차는 {f(band.limit, 3)} mV입니다.</span>
      </div>
      <p>
        모형 안에서 확인한 끝점 전하량은 기준 2.153 pC의 <b>{pct(r.ratio, 3)}</b>입니다. 이 수치는 두 구간으로
        추정한 값이 아닙니다. 주어진 속도와 저항에서 추가 오차 1 mV로 따로 시험한 혼합 사례 {summary.n}개 중{" "}
        {summary.carry}개가 보존형 한 가지와만 겹쳤습니다.{" "}
        {summary.worst !== null && <>그중 최소 잔량은 {pct(summary.worst, 3)}입니다.</>}
      </p>
      <div className="picks">
        <button
          onClick={() => {
            set("mix");
            edit({ ...defaults, resistance: 10, fill: 0.5 });
            add(1);
            point(10.5);
          }}
        >
          누설 반례 재현
        </button>
        <button onClick={save}>계산 파형 CSV</button>
      </div>
    </div>
  );
}
