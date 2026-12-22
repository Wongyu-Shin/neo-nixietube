"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import css from "../charts.module.css";
import { Trace, f, num, pct, inks, short } from "../charts";
import { data, names, modes, select, response, lightRange, type Case, type Mode } from "./model";
const padNames = ["A", "B", "C", "D"];
export function Scope() {
  const [key, pick] = useState<Case>("pair-pair-0"),
    [mode, output] = useState<Mode>("diff"),
    [pad, move] = useState(1),
    [j, read] = useState(28);
  const [cap, cf] = useState(10),
    [res, rf] = useState(10),
    [spacing, interval] = useState(5),
    [phase, offset] = useState(30),
    [width, expose] = useState(10);
  const { signal, surface, gas, liquid, t, initial, metal, light } = data[key],
    paired = signal.length === 8;
  const i = Math.min(j, t.length - 1);
  const get = (a: number[][]) => select(a, pad, mode);
  const q = get(signal),
    r = response(t, q, cap, res, spacing, phase / 100);
  const view = { x: t, marker: i, cursor: read, unit: "µs" };
  const total = light.at(-1)!,
    captured = lightRange(t, light, t[i] - width / 2, width);
  const pickCase = (v: string) => {
    const d = data[v as Case],
      increments = d.light.map((x, l) => x - (d.light[l - 1] ?? 0));
    pick(v as Case);
    read(increments.indexOf(Math.max(...increments)));
  };
  const before = t[i] - width / 2,
    after = t[i] + width / 2;
  const shown = r.v.map((v) => 1000 * v);
  return (
    <div className={s.plot}>
      <h3>각 전극에 들어온 전하를 읽습니다</h3>
      <Choice name="방전 이력" value={key} options={names} onChange={pickCase} />
      <Choice
        name="전극 중심"
        value={String(pad)}
        options={Object.fromEntries(
          padNames.map((n, i) => [String(i), n + " · x = " + (-9 + i * 6) + " mm"]),
        )}
        onChange={(v) => move(+v)}
      />
      {paired ? (
        <Choice name="두 면 신호" value={mode} options={modes} onChange={(v) => output(v as Mode)} />
      ) : (
        <p>한 면 모형은 아래 전극 네 개만 계산합니다.</p>
      )}
      <div className={css.graph}>
        <svg role="img" aria-label="전극 네 쌍의 단면과 유도 전하 변화량" viewBox="0 0 680 275">
          <rect x="47" width="586" y="169" height="12" fill="#76e2ff" opacity=".17" />
          {paired && <rect x="47" width="586" y="91" height="12" fill="#76e2ff" opacity=".17" />}
          <path d={paired ? "M177 104h98 M177 167h98" : "M181 167h98"} stroke={inks[0]} strokeWidth="5" />
          <path
            d={
              paired
                ? "M324 103C294 114 299 154 329 168L449 168C479 154 479 114 454 103Z"
                : "M325 168C276 141 310 71 389 71S502 141 453 168Z"
            }
            fill="#aaafb5"
            opacity=".75"
          />
          <text x="389" y="141" textAnchor="middle" style={{ fill: "#101721" }}>
            방울
          </text>
          {signal.map((a, k) => {
            const up = k >= 4,
              x = 47 + (k % 4) * 146.5,
              chosen = k % 4 === pad && (!paired || (up ? mode !== "below" : mode !== "above"));
            return (
              <g key={k} opacity={chosen ? 1 : 0.58}>
                <rect
                  x={x + 2}
                  width={142}
                  y={up ? 57 : 210}
                  height="9"
                  fill={a[i] < 0 ? inks[0] : inks[1]}
                />
                <text
                  x={x + 73}
                  y={up ? 40 : 249}
                  textAnchor="middle"
                  style={{ fontSize: 17, fill: chosen ? "#fff" : "#bcc3cd" }}
                >
                  {padNames[k % 4]}
                  {up ? "′" : ""} {short(a[i])}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <p className={s.quiet}>
        단면에서 숫자는 시작 대비 변화량(pC)입니다. 두께·세로 간격·방울 윤곽은 설명을 위해 조정했습니다. 아래{" "}
        {padNames[pad]}의 초기값은 {f(initial[pad], 4)} pC
        {paired ? ", 위의 초기값은 " + f(initial[pad + 4], 4) + " pC" : ""}입니다.
      </p>
      <Range
        name="전극 관측 시각"
        value={i}
        min={0}
        max={t.length - 1}
        unit="µs"
        format={(k) => f(t[k])}
        onChange={read}
      />
      <Trace
        {...view}
        label="초기 전하를 뺀 값 · pC"
        baseline={0}
        series={[
          { name: "전극에서 읽은 값", values: q },
          { name: "유리 표면 기여", values: get(surface) },
          { name: "기체 기여", values: get(gas) },
          { name: "방울 기여", values: get(liquid) },
        ]}
      />
      <Metrics
        items={[
          ["선택 신호", short(q[i]), "pC"],
          ["방울 자체의 변화", short(metal[i]), "pC"],
          ["기체 기여", short(1000 * get(gas)[i]), "fC"],
          ["유리 기여", short(get(surface)[i]), "pC"],
        ]}
      />
      <p className={s.quiet}>
        방울 자체가 얻은 전하 중 일부만 전극에 영향을 줍니다. 1 fC는 0.001 pC입니다. 판 두 개의 합·차는 두
        채널을 각각 증폭한 뒤 계산합니다.
      </p>
      <h3>전하를 전압으로 바꾸고 일정한 간격으로 읽으면</h3>
      <Range name="귀환 커패시터" value={cap} min={1} max={100} unit="pF" onChange={cf} />
      <Range name="귀환 저항" value={res} min={1} max={100} unit="MΩ" onChange={rf} />
      <Range name="표본 간격" value={spacing} min={1} max={120} unit="µs" onChange={interval} />
      <Range name="첫 표본의 위치" value={phase} min={0} max={99} unit="%" onChange={offset} />
      <Trace
        {...view}
        label="기록 범위 안의 출력 · mV"
        baseline={0}
        series={[
          { name: "저항을 넣었을 때", values: shown },
          { name: "누설을 무시할 때", values: q.map((v) => (1000 * v) / cap) },
        ]}
      />
      <Metrics
        items={[
          ["시정수", num(r.tau), "µs"],
          ["현재 출력", short(shown[i]), "mV"],
          ["최대 절댓값", short(1000 * r.peak), "mV"],
          ["읽은 최대 절댓값", r.read.length ? short(1000 * r.captured) : "—", "mV"],
        ]}
      />
      <p className={s.status}>
        {r.read.length
          ? "기록한 " +
            r.read.length +
            "개 표본에서 가장 큰 신호는 계산상 정점의 " +
            (r.peak > 0 ? pct(r.captured / r.peak) : "—") +
            "입니다."
          : "기록 구간 안에 표본이 들어오지 않습니다."}{" "}
        입력 범위와 잡음을 따지기 전입니다.
      </p>
      {r.read.length > 0 && (
        <details>
          <summary>저장될 표본만 보기</summary>
          <Trace
            x={r.stamps}
            series={[{ name: "읽은 값", values: r.read.map((v) => 1000 * v) }]}
            unit="µs"
            dots
            label="표본 시각별 출력 · mV"
            baseline={0}
          />
        </details>
      )}
      <h3>같은 시간에 광검출기를 열었다면</h3>
      <Trace
        {...view}
        label="각 시각 직전 구간의 3p 들뜸 횟수"
        series={[{ name: "직접 들뜸", values: light.map((x, l) => x - (light[l - 1] ?? 0)) }]}
      />
      <Range
        name="노출 중심"
        min={0}
        max={t.length - 1}
        value={i}
        unit="µs"
        format={(k) => f(t[k])}
        onChange={read}
      />
      <Range name="노출 시간" min={1} max={160} unit="µs" value={width} onChange={expose} />
      <p className={s.status}>
        {f(before)} ~ {f(after)} µs에 걸친 들뜸은 약 {num(captured)}회이고 기록 구간 전체의{" "}
        {pct(captured / total)}입니다.{" "}
        {before < 0 || after > t.at(-1)! ? "기록 밖의 시간은 제외했습니다." : ""}
      </p>
      <p className={s.quiet}>
        기록 시각 사이에서는 전하가 선형으로 변하고 들뜸이 고르게 일어난다고 뒀습니다. 이 수치는 파장, 광학계,
        검출기 효율과 응답 지연을 반영하기 전입니다. 1 µs보다 짧은 변동은 이 도구에서 복원할 수 없습니다.
      </p>
    </div>
  );
}
