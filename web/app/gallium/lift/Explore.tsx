"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, short, f, inks, pct, Bars } from "../charts";
import {
  axes,
  conditions,
  scan,
  options,
  gamma,
  variant,
  prints,
  feedback,
  scenarios,
  print,
  chips,
  type Axis,
  band,
  families,
  rows,
} from "./model";
import heat from "./lift.module.css";

const gammas = Object.fromEntries(gamma.map((g, i) => [String(i), f(g, 3) + "  ·  " + pct(g, 1)]));
function Yield({
  state,
  pick,
  metal = false,
}: {
  state: number;
  pick: (v: number) => void;
  metal?: boolean;
}) {
  return (
    <Choice
      name={(metal ? "금속" : "유리") + "의 가상 방출 확률 γ"}
      value={String(state)}
      options={gammas}
      onChange={(k) => pick(+k)}
    />
  );
}
function Polarity({ sign, pick }: { sign: number; pick: (v: number) => void }) {
  return (
    <Choice
      name="방울의 전하 부호"
      value={String(sign)}
      options={{ 1: "양전하 · 유리에서 출발", "-1": "음전하 · 금속에서 출발" }}
      onChange={(k) => pick(+k)}
    />
  );
}
export function Scan() {
  const [axis, set] = useState<Axis>("charge"),
    [slot, move] = useState(axes.charge.values.indexOf(40)),
    [sign, reverse] = useState(1),
    [k, pick] = useState(3);
  const all = conditions.map((t) => scan(t, sign, axis));
  const a = axes[axis],
    g = gamma[k],
    r = all[2][slot];
  const kind = (v: Axis) => {
    set(v);
    move(axes[v].values.indexOf(axes[v].standard));
  };
  const A = all[2].filter((t) => t.lo * g > 1),
    B = all[2].filter((t) => t.hi * g < 1);
  return (
    <div className={s.plot}>
      <div className="picks">
        {(Object.keys(axes) as Axis[]).map((key) => (
          <button key={key} aria-pressed={axis === key} onClick={() => kind(key)}>
            {axes[key].title}
          </button>
        ))}
      </div>
      <div className={p.two}>
        <Polarity sign={sign} pick={reverse} />
        <Yield state={k} pick={pick} metal={sign < 0} />
      </div>
      <p className="hint">
        고정 조건은{" "}
        {axis === "charge"
          ? "20 Torr, 중심 2 mm"
          : axis === "pressure"
            ? "전하 크기 40 pC, 중심 2 mm"
            : "전하 크기 40 pC, 20 Torr"}
        입니다. 점 위에 포인터를 놓거나 누르면 세 배치를 함께 비교합니다.
      </p>
      <Trace
        x={a.values}
        marker={slot}
        cursor={move}
        series={all.map((list, i) => ({ name: options[conditions[i]], values: list.map((t) => t.rho * g) }))}
        baseline={1}
        dots
        label={a.title + "에 따른 세대 배율"}
        unit={a.unit}
      />
      <Range
        min={0}
        max={a.values.length - 1}
        name={a.title}
        unit={a.unit}
        value={slot}
        format={(i) => String(a.values[i])}
        onChange={move}
      />
      <Grid
        heads={["비교 대상", "축 전위차", "세대 배율 γρ", "표본 오차 구간", "배율 1에 필요한 γ"]}
        rows={all.map((series) => {
          const t = series[slot];
          return [
            options[t.name],
            f(t.volts, 1) + " V",
            f(g * t.rho, 3),
            f(t.lo * g, 2) + "~" + f(t.hi * g, 2),
            t.rho > 0 ? pct(1 / t.rho, 2) : "계산 불가",
          ];
        })}
      />
      <div className={p.result} aria-live="polite">
        <strong>두 띠 배치의 세대 배율</strong>
        <output>{f(r.rho * g, 3)}</output>
        <span>
          {r.lo * g > 1
            ? "표본 오차 구간 전체가 1보다 큽니다. 평균적으로 늘어나는 조건입니다."
            : r.hi * g < 1
              ? "표본 오차 구간 전체가 1보다 작습니다. 처음에 들뜸이 생겨도 반복은 약해집니다."
              : "표본 오차만으로도 증가와 감소를 가르기 어렵습니다."}{" "}
          이 축에서 계산한 {a.values.length}개 조건 중 구간 전체가 1을 넘는 곳은 {A.length}개, 밑도는 곳은{" "}
          {B.length}개입니다.
        </span>
      </div>
      <p className="hint">
        점 사이의 선은 읽기 보조입니다. 높이를 바꾸는 동안 전하가 사라지거나 방전이 먼저 생기는 효과는 각각의
        고정 장면에 포함되지 않습니다. 서로 다른 두 축의 값을 조합해 외삽할 수 없습니다.
      </p>
    </div>
  );
}

const marks = Object.fromEntries(
  prints.map(([b, a], n) => [n, !a ? "원 · 반지름 " + b + " mm" : "고리 · " + a + "~" + b + " mm"]),
);
export function Lineage() {
  const [sign, reverse] = useState(1),
    [name, n] = useState("pair"),
    [k, pick] = useState(3),
    [mark, shape] = useState(2),
    [site, from] = useState(-1);
  const [outer, inner] = prints[mark],
    t = variant(name, sign, outer, inner),
    m = families(t, k, site);
  const uv = site >= 0 ? band(t, site) : null,
    stop = m.levels[5],
    g = gamma[k];
  const max = Math.max(...m.matrix.flat(), 0.0001);
  return (
    <div className={s.plot}>
      <div className={p.two}>
        <Choice name="전자가 움직일 관" value={name} options={options} onChange={n} />
        <Choice name="유리에 남은 모양" value={String(mark)} options={marks} onChange={(v) => shape(+v)} />
        <Polarity sign={sign} pick={reverse} />
        <Yield state={k} pick={pick} metal={sign < 0} />
      </div>
      <div className={heat.regions}>
        <svg
          viewBox="0 0 240 218"
          className={heat.disk}
          role="img"
          aria-label={
            sign > 0
              ? "같은 넓이로 나눈 유리와 선택한 출발 고리"
              : "금속 표면을 같은 넓이로 나눈 여덟 가로 구역"
          }
        >
          {sign > 0 ? (
            <>
              {Array.from({ length: 8 }, (_, i) => {
                const [a, b] = band(t, 7 - i);
                return (
                  <circle
                    key={i}
                    cx={120}
                    cy={105}
                    r={b * 46}
                    fill={site === -1 || i === 7 - site ? inks[1] : "#203542"}
                    stroke="#0e1724"
                    strokeWidth="1.4"
                  >
                    <title>{f(a, 3) + "~" + f(b, 3) + " mm"}</title>
                  </circle>
                );
              })}
              {inner > 0 && <circle cx={120} cy={105} r={inner * 46} fill="#10151c" />}
            </>
          ) : (
            <>
              <defs>
                <clipPath id="lift-sphere">
                  <circle cx="120" cy="105" r="91" />
                </clipPath>
              </defs>
              <g clipPath="url(#lift-sphere)">
                {m.landings.map((_, i) => (
                  <rect
                    key={i}
                    x={28}
                    y={196 - (i + 1) * 22.75}
                    width={184}
                    height={21.25}
                    fill={site === -1 || site === i ? inks[0] : "#544337"}
                  />
                ))}
              </g>
              <path d="M20 210H220" stroke="#68939d" strokeWidth="3" />
            </>
          )}
        </svg>
        <div>
          <h3>출발 구역과 도착 구역</h3>
          <div className={heat.matrix}>
            <span>↘</span>
            {m.landings.map((_, j) => (
              <span key={j}>{j + 1}</span>
            ))}
            {m.matrix.map((row, i) => (
              <div className={heat.line} key={i}>
                <button aria-label={"출발 구역 " + (i + 1)} aria-pressed={i === site} onClick={() => from(i)}>
                  {i + 1}
                </button>
                {row.map((value, j) => (
                  <button
                    key={j}
                    onClick={() => from(i)}
                    aria-pressed={i === site}
                    aria-label={i + 1 + "에서 " + (j + 1) + "로 " + f(value, 3)}
                    title={i + 1 + " → " + (j + 1) + " · " + f(value, 3)}
                    style={{
                      backgroundColor: "rgba(246,143,75," + (0.055 + 0.92 * Math.sqrt(value / max)) + ")",
                    }}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <Choice
        name="첫 전자의 출발 구역"
        value={String(site)}
        options={{
          "-1": "같은 넓이에 같은 확률",
          ...Object.fromEntries(m.landings.map((_, i) => [i, String(i + 1) + "번 구역"])),
        }}
        onChange={(v) => from(+v)}
      />
      <p>
        세로로 내려가며 출발 구역을, 가로로 도착 구역을 표시했습니다.{" "}
        {sign > 0 ? "유리 중심 쪽부터 바깥까지" : "구의 맨 아래부터 위까지"} 1~8번입니다.{" "}
        {uv
          ? (sign > 0 ? "선택한 반지름 " : "선택한 높이 ") + f(uv[0], 3) + "~" + f(uv[1], 3) + " mm입니다."
          : "모든 구역을 같은 확률로 선택했습니다."}{" "}
        밝을수록 양전하 단위가 많이 도착합니다. 이 표의 최댓값은 {f(max)}입니다.
      </p>
      <Bars rows={m.landings.map((v, i) => ({ name: "도착 " + (i + 1), v, color: inks[1] }))} />
      <Metrics
        items={[
          ["장기 세대 배율", f(t.rho * g, 3)],
          ["첫 세대 3p 들뜸", short(m.first), "회"],
          ["6세대까지 생존", pct(stop.alive, 2)],
        ]}
      />
      <Grid
        heads={["귀환 횟수", "기대 전자 수", "하나 이상 남을 확률"]}
        rows={m.levels.map((v, j) => [j + 1, short(v.expected), pct(v.alive, 3)])}
      />
      <p className="hint">
        최초 전자는 한 개입니다. 기대 개수에는 드물게 큰 계열이 영향을 줍니다. 총전하는 ±40 pC, 20 Torr, 중심
        2 mm로 같습니다. 면적이 작을수록 밀도가 높아져 현재 면적{" "}
        {f(Math.PI * (outer * outer - inner * inner))} mm²의 유리에서는 {sign > 0 ? "−" : "+"}
        {f(40 / (Math.PI * (outer * outer - inner * inner)))} µC/m²입니다. 숫자는 약{" "}
        {t.n.toLocaleString("ko-KR")}개 출발 표본에 기반합니다.
      </p>
    </div>
  );
}

export function ReturnArea() {
  const [name, n] = useState("pair"),
    [k, pick] = useState(3),
    [key, set] = useState("floor"),
    [ring, toggle] = useState(true);
  const t = print(name, ring),
    z = feedback(name, ring, key, k);
  const w = feedback(name, ring, "patch", k);
  return (
    <div className={s.plot}>
      <div className="picks">
        <button aria-pressed={!ring} onClick={() => toggle(false)}>
          원 전체
        </button>
        <button aria-pressed={ring} onClick={() => toggle(true)}>
          폭 0.16 mm 고리
        </button>
      </div>
      <div className={p.two}>
        <Choice name="귀환 범위를 비교할 배치" value={name} options={chips} onChange={n} />
        <Yield state={k} pick={pick} />
        <Choice name="자국 밖의 전자 방출" value={key} options={scenarios} onChange={set} />
      </div>
      <h3>첫 전자 한 개에서 비롯한 양전하 {f(t.ions)}단위의 도착지</h3>
      <Bars
        rows={[
          { name: "안쪽 빈 곳", v: t.center, color: inks[2] },
          { name: "전하 자국", v: t.patch, color: inks[0] },
          { name: "바깥 유리", v: t.outer, color: inks[1] },
          { name: "다른 경계", v: t.unassigned, color: "#a1a8b8" },
        ]}
      />
      <div className={p.result} aria-live="polite">
        <strong>세대 배율</strong>
        <output>{f(z.ratio, 3)}</output>
        <span>
          자국만 허용하면 {f(w.ratio, 3)}배입니다. 현재 조건의 6세대 생존 확률은 {pct(z.six, 2)}입니다.{" "}
          {z.low > 1
            ? "표본 오차 구간이 1 위에 있습니다."
            : z.high < 1
              ? "표본 오차 구간이 1 아래에 있습니다."
              : "표본 오차 구간이 1과 겹칩니다."}
        </span>
      </div>
      <Grid
        heads={["허용 위치", "세대 배율", "배율 1에 필요한 자국 γ", "6세대 생존"]}
        rows={t.rows.map((r) => [
          scenarios[r.case],
          f(r.rho * gamma[k], 3),
          pct(1 / r.rho, 2),
          pct(r.alive[k], 2),
        ])}
      />
      <p className="hint">
        ‘주변’은 자국을 제외한 유리 바닥입니다. 같은 γ를 가정하거나 영역별로 지정한 배수를 곱합니다. 첫 전자는
        모두 자국에서 시작합니다. 원 전체를 골랐을 때는 비어 있는 중심이 없어 ‘자국과 빈 중심’이 ‘자국만’과
        같습니다.
      </p>
    </div>
  );
}

const tests = [
  "다른 난수열",
  "격자 0.20 mm",
  "격자 0.07 mm",
  "격자 0.05 mm",
  "대각선 반전",
  "32방향",
  "128방향",
  "256방향",
  "이온 간격 0.01 mm",
  "이온 간격 0.05 mm",
  "4구역",
  "16구역",
  "240 ns 상한",
  "운동량 단면적·등방 산란",
  "남은 에너지를 반씩",
  "둘째 전자에 최대 0.1 eV",
  "출발 분포 0.1 eV",
  "출발 분포 2 eV",
];
export function Check() {
  const [name, pick] = useState("pair");
  const audit = rows.filter((t) => t.family === "audit" && t.name === name);
  const first = variant(name, 1, 1.56, 0);
  return (
    <div className={s.plot}>
      <Choice name="다시 계산할 기준 배치" value={name} options={options} onChange={pick} />
      <Grid
        heads={["바꾼 조건", "귀환 계수 ρ", "표본 오차 구간", "γ 3%의 세대 배율"]}
        rows={[first, ...audit].map((t, i) => [
          i ? tests[i - 1] : "기준",
          f(t.rho),
          f(t.lo) + " ~ " + f(t.hi),
          f(0.03 * t.rho, 3),
        ])}
      />
    </div>
  );
}
