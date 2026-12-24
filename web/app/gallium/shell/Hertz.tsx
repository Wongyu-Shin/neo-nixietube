"use client";
import { useState } from "react";
import { Metrics, Range } from "../../study/Controls";
import { Plot, Switch, f, warm, cool, purple } from "../tilt/Chart";
import { geometry, band, cell, signal, type Case, type Load } from "./port";
import { saveText } from "../../study/Controls";
import s from "./shell.module.css";
const damping = { "1": "기본", "4": "4배", "16": "16배" };
const state = { closed: "연결", leak: "누설 있음", open: "완전 절연" };
const zref = { state: "leak", pf: 0.05, ohm: 1e11 } as const;
export const human = (v: number) => (Math.abs(v) > 0 && Math.abs(v) < 0.001 ? v.toExponential(2) : f(v, 4));
export default function Hertz() {
  const [name, pick] = useState<Case>("sheet"),
    [mu, damp] = useState<keyof typeof damping>("1"),
    [load, put] = useState<Load>(zref),
    [hz, set] = useState(10),
    [scope, zoom] = useState<"all" | "peak">("all"),
    [um, move] = useState(1);
  const seg = cell(name),
    full = band(name, Number(mu)),
    rows = scope === "all" ? full : full.filter((r) => r.hz >= 111 && r.hz <= 119);
  const i = rows.findIndex((r) => r.hz === hz),
    result = rows.map((t) => signal(t, load, um)),
    v = result[i],
    x = rows.map((r) => r.hz);
  const step = (d: Partial<Load>) => put({ ...load, ...d });
  function aim(v: number) {
    if ((v < 111 || v > 119) && scope === "peak") zoom("all");
    set(v);
  }
  const star = () => {
    const p = full.filter((r) => r.hz >= 111 && r.hz <= 119);
    const near = p.reduce((a, b) => (Math.abs(a.hz - seg.f0) < Math.abs(b.hz - seg.f0) ? a : b));
    set(near.hz);
  };
  const domain: [string, string] = scope === "all" ? ["0 Hz", "200 Hz"] : ["111 Hz", "119 Hz"];
  const sphase = Array.from({ length: 65 }, (_, i) => (i * 360) / 64),
    den = load.pf + seg.c;
  const energy = (r: number) => (r > 0 && r < 0.0001 ? r.toExponential(2) : f(r, 4));
  return (
    <div className={s.card} data-shell="hertz">
      <div className={s.top}>
        <span>횡방향 강제 진동 · 진폭 기준</span>
        <span>{f(hz, 3)} Hz</span>
      </div>
      <div className={s.panel}>
        <Switch name="방울 조건" options={geometry} value={name} change={pick} />
        <Switch name="전극 상태" options={state} value={load.state} change={(state) => step({ state })} />
        <div className={s.row}>
          <button onClick={() => put(zref)}>회로 검산 조건</button>
          <button onClick={() => put({ state: "leak", pf: 0.4, ohm: 1e12 })}>0.40 pF · 1 TΩ</button>
          <button onClick={() => put({ state: "leak", pf: 12, ohm: 1e7 })}>12 pF · 10 MΩ</button>
        </div>
        {load.state !== "closed" && (
          <div className={s.grid}>
            <Range
              name="외부 용량"
              min={0}
              max={load.pf > 2 ? 12000 : 2000}
              value={Math.round(load.pf * 1000)}
              step={10}
              onChange={(pf) => step({ pf: pf / 1000 })}
              format={(x) => f(x / 1000, 2)}
              unit="pF"
            />
            {load.state === "leak" && (
              <Range
                name="전하가 새는 경로의 저항"
                min={7}
                max={14}
                step={0.1}
                value={Math.round(Math.log10(load.ohm) * 10) / 10}
                format={(v) => "10^" + f(v, 1)}
                unit="Ω"
                onChange={(v) => step({ ohm: 10 ** v })}
              />
            )}
          </div>
        )}
        <p className={s.tip}>
          {load.state === "open"
            ? "전하가 양쪽 사이를 오갈 길이 없습니다."
            : load.state === "closed"
              ? "두 전극 전압을 같게 놓습니다. 차이가 0이어도 방울은 변형합니다."
              : "느린 움직임에서 전압이 37%까지 줄어드는 시간 척도는 " +
                human(load.ohm * den * 1e-9) +
                " ms입니다."}
        </p>
        <div className={s.head}>
          표면이 흔들릴 때의 손실 <small>점성에 의한 감쇠의 배수</small>
        </div>
        <Switch name="표면 손실" options={damping} value={mu} change={damp} />
        <Switch
          name="관찰 주파수"
          value={scope}
          options={{ all: "전체", peak: "공진 근처" }}
          change={(mode) => {
            if (mode === "peak") star();
            zoom(mode);
          }}
        />
        <Plot
          title="위치 변화와 같은 위상의 강성"
          x={x}
          index={i}
          unit="mN/m"
          digits={2}
          domain={domain}
          lines={[
            ["선택한 조건", cool, result.map((a) => a.kr / 1e3)],
            ["두 전극을 연결", warm, rows.map((a) => a.short / 1e3)],
          ]}
        />
        <Range
          name="진동수"
          value={i}
          min={0}
          max={rows.length - 1}
          unit="Hz"
          format={(i) => f(rows[i].hz, 3)}
          onChange={(i) => set(rows[i].hz)}
        />
        <div className={s.row}>
          {[0.1, 10, 60, 115, 200].map((n) => (
            <button key={n} onClick={() => aim(n)} aria-pressed={n === hz}>
              {n} Hz
            </button>
          ))}
          <button onClick={star}>고유 진동수 근처</button>
        </div>
        <Range name="가로 변위 진폭" min={0.1} max={5} step={0.1} value={um} onChange={move} unit="µm" />
        <Metrics
          items={[
            ["전압 진폭", human(v.volts), "V"],
            ["힘 진폭", human(v.force), "nN"],
            ["같은 위상", human(v.kr / 1e3), "mN/m"],
            ["전압 위상차", v.volts ? f(v.phase, 1) + "°" : "없음"],
          ]}
        />
        <Plot
          title="전극 양단의 전압 진폭"
          unit="mV"
          domain={domain}
          lines={[["전압", purple, result.map((a) => 1000 * a.volts)]]}
          x={x}
          index={i}
          digits={load.pf > 2 ? 3 : 1}
        />
        {hz > 0 && (
          <Plot
            title="한 주기 안에서 최대가 되는 때"
            unit="각 진폭에 대한 비"
            range={[-1.05, 1.05]}
            domain={["0°", "360°"]}
            x={sphase}
            lines={[
              ["위치", cool, sphase.map((t) => Math.cos((t * Math.PI) / 180))],
              [
                "전압",
                purple,
                sphase.map((t) =>
                  v.volts
                    ? (v.vr * Math.cos((t * Math.PI) / 180) - v.vi * Math.sin((t * Math.PI) / 180)) / v.volts
                    : 0,
                ),
              ],
            ]}
          />
        )}
        <Metrics
          items={[
            ["흔드는 데 쓴 전력", energy(v.power), "pW"],
            ["저항에서 열로", energy(v.loss), "pW"],
            ["표면에서 손실", energy(Math.max(0, v.fluid)), "pW"],
          ]}
        />
        <p className={s.tip}>
          기본 손실에서 전극을 이었을 때 첫 좌우 변형 모드는 {f(seg.f0, 2)} Hz, 외부 용량 없이 완전히 떼면{" "}
          {f(seg.f1, 2)} Hz입니다. 표면의 진동수입니다. 장치 전체의 흔들림과 다릅니다. 막대는 계산한 진동수를
          하나씩 선택하며 간격은 일정하지 않습니다.
        </p>
        <button
          className={s.command}
          onClick={() =>
            saveText(
              "shell-" + name + "-frequency.csv",
              [
                "hz,x_um,damping,c_pf,R_ohm,mode,kr_microNm,ki_microNm,vr,vi,p_pW,heat_pW",
                ...result.map((v, i) =>
                  [
                    x[i],
                    um,
                    mu,
                    load.state === "closed" ? 0 : load.pf,
                    load.state === "leak" ? load.ohm : "",
                    load.state,
                    v.kr,
                    v.ki,
                    v.vr,
                    v.vi,
                    v.power,
                    v.loss,
                  ].join(","),
                ),
              ].join("\n"),
            )
          }
        >
          지금 그래프를 CSV로 저장
        </button>
      </div>
    </div>
  );
}
