"use client";
import { useState } from "react";
import h from "../../comb-heat.json";
import { Choice, Metrics, Range } from "../../../study/Controls";
import s from "../../../study/study.module.css";
import b from "../comb.module.css";
import { Flow, Switch } from "../Charts";
import { fmt, pct } from "../model";
import { Scope, sample, orange, cyan, white } from "./Scope";

const choose = {
  plain: "처음부터 유지 전압",
  voltage: "예열 뒤 고정 전압",
  current: "예열 뒤 일정 전류",
  track: "예열 뒤 전압을 천천히 낮춤",
};
const ms = (n: number | null) => (n === null ? "180 ms 안에 실패" : fmt(n, 2) + " ms");
const series = (rows: number[][], i: number, name: string, color: string) => ({
  points: rows.map((r) => [r[0], r[i]]),
  name,
  color,
});

export function Transition() {
  const [mode, setMode] = useState("track");
  const [wide, setWide] = useState(0);
  const [time, setTime] = useState(7.2);
  const r = h.drive.find(
    (v) =>
      v.name ===
      ({ track: "track", plain: "fixed", current: "current", voltage: "boost" } as Record<string, string>)[mode],
  )!;
  const horizon = wide ? 180 : 12;
  const [x, ohm, v, on, off, T, amps, joules] = sample(r.trace, time);
  const passes = on >= 0.95 && on <= 1.05 && off <= 0.01 * on;
  return (
    <>
      <Choice name="열선 가열 방식" options={choose} value={mode} onChange={setMode} />
      <Switch
        name="관찰할 시간"
        options={["처음 12 ms", "180 ms 전체"]}
        value={wide}
        onChange={(i) => {
          setWide(i);
          if (!i) setTime(Math.min(time, 12));
        }}
      />
      <Scope
        title="기준 방출량을 1로 놓고 비교"
        high={1.2}
        max={horizon}
        unit="ms"
        cursor={time}
        band={[0.95, 1.05]}
        lines={[series(r.trace, 3, "새 열의 방출량", orange), series(r.trace, 4, "이전 열의 방출량", cyan)]}
      />
      <Range
        name="전환 후 시간"
        value={time}
        min={0}
        max={horizon}
        step={wide ? 0.2 : 0.04}
        unit="ms"
        onChange={setTime}
      />
      <Metrics
        items={[
          [passes ? "이 시점 조건 충족" : "이 시점 대기", pct(on, 2)],
          ["이전 열 / 새 열", on < 0.001 ? "새 열 예열 중" : pct(off / on, 3)],
          ["가장 뜨거운 곳", fmt(T - 273.15, 1), "°C"],
          ["두 선의 합성 저항", fmt(ohm), "Ω"],
        ]}
      />
      <p className={s.quiet}>
        {fmt(x)} ms 때 두 선에 걸리는 환산 전압 {fmt(v, 3)} V, 전류 {fmt(amps * 1000, 1)} mA, 누적 에너지{" "}
        {fmt(joules * 1000, 1)} mJ입니다. 시점 값은 저장한 표본 사이를 직선으로 연결합니다. 예열 전압을 끊는 시점
        근처에서는 전환 전후 값이 섞입니다.
      </p>
      <div className={b.box}>
        <div className={b.mark}>어느 방식이 가장 먼저 안정될까</div>
        <div className={b.valley}>
          {h.drive.slice(0, 4).map((v) => (
            <button
              type="button"
              key={v.name}
              className={b.choice}
              style={{ gridTemplateColumns: "1.8fr 1fr auto" }}
              aria-pressed={mode === v.control}
              onClick={() => {
                setMode(v.control);
                setTime(v.ready ?? 180);
                setWide((v.ready ?? 180) > 12 ? 1 : 0);
              }}
            >
              <span>{choose[v.control as keyof typeof choose]}</span>
              <i style={{ width: pct((v.ready ?? 180) / 80) }} />
              <span>{ms(v.ready)}</span>
            </button>
          ))}
        </div>
        <p className={b.mute}>
          막대를 누르면 이후 180 ms까지 두 조건을 계속 만족한 첫 시점으로 이동합니다. 새 열이 목표의 95~105%에 들어오고,
          이전 열의 방출은 새 열의 1% 이하여야 합니다. 녹색 띠는 첫 조건입니다.
        </p>
      </div>
      <p>
        {mode === "plain" ? (
          "시작 전압이 낮아 서서히 달아오릅니다."
        ) : (
          <>
            저항이 목표의 103.3%에 이르는 {fmt(r.switch)} ms에 예열을 끝냈습니다.{" "}
            {mode === "voltage"
              ? "곧바로 전압을 낮추면 방출이 잠시 95% 밑으로 내려갑니다."
              : mode === "current"
                ? "전류를 유지하려면 저항을 읽고 전압을 매 주기 맞춰야 합니다."
                : "30 ms마다 추가 전압이 약 37%로 줄어드는 곡선을 따라갑니다."}
          </>
        )}
      </p>
    </>
  );
}
const distributions = [
  ["torr", "압력", "Torr"],
  ["alpha", "기체와 열을 주고받는 정도", ""],
  ["core", "금속 심선 지름", "µm"],
  ["eps", "복사율", ""],
  ["cold", "양끝과 기체의 온도", "K"],
] as const;
const nominal = h.parameters[3];
export function Temperature() {
  const [at, setAt] = useState(0),
    [which, pick] = useState(3),
    [pos, move] = useState(14);
  const r = h.parameters[which];
  const [key, label, unit] = distributions[at];
  const candidates = h.parameters
    .map((z, i) => ({ z, i }))
    .filter(({ z }) => distributions.every(([k]) => k === key || z[k] === nominal[k]))
    .sort((a, d) => a.z[key] - d.z[key]);
  const { y, t, f } = h.temperature;
  const profile = y.map((v, i) => [v, t[i] - 273.15, f[i] * 100]);
  const point = sample(profile, pos);
  return (
    <>
      <div className={s.plot}>
        <h3>금속선 한 가닥의 위치별 온도</h3>
        <Scope
          title="유리 안 열선의 온도 · °C"
          low={0}
          high={700}
          min={-22}
          max={22}
          unit="mm"
          precision={0}
          decimals={0}
          cursor={pos}
          lines={[series(profile, 1, "설계 기준", orange)]}
        />
        <Range name="열선 중심에서 아래로" value={pos} min={-22} max={22} step={0.1} unit="mm" onChange={move} />
        <Metrics
          items={[
            ["온도", fmt(point[1], 1), "°C"],
            ["중앙과 비교한 방출", fmt(point[2], 2), "%"],
          ]}
        />
        <p className={b.mute}>
          0 mm가 두 행 사이입니다. ±1.4~15.8 mm 범위에서 글자를 만들고, 차가운 지지대인 ±22 mm까지는 여유를 둡니다. 온도
          곡선은 기준 설계에 고정했습니다.
        </p>
      </div>
      <h3>한 가지 조건만 바꾸고 중앙을 645 °C에 맞춘다면</h3>
      <Switch
        name="열의 흐름을 바꿀 조건"
        value={at}
        options={distributions.map((x) => x[1])}
        onChange={(i) => {
          setAt(i);
          pick(3);
        }}
      />
      <Range
        name={label}
        value={candidates.findIndex((c) => c.i === which)}
        min={0}
        max={candidates.length - 1}
        format={(i) => String(candidates[i].z[key])}
        unit={unit}
        onChange={(i) => pick(candidates[i].i)}
      />
      <Metrics
        items={[
          ["두 심선의 전력", fmt(r.power, 3), "W"],
          ["한 가닥 실효 전류", fmt(r.arms * 1000, 1), "mA"],
          ["단자 파고 전압", fmt(r.volts), "V"],
          ["기준 대비", pct(r.power / nominal.power)],
        ]}
      />
      <Flow
        items={[
          ["네온으로", r.gas, cyan],
          ["주변 표면에 복사", 1 - r.gas - r.ends, orange],
          ["양끝 지지대로", r.ends, white],
        ]}
      />
      <p className={b.mute}>
        기준은 12 Torr, 기체 열교환 계수 0.4, 심선 지름 10 µm, 복사율 0.5, 양끝 300 K입니다. 양쪽 접합부와 배선의
        열손실은 심선 전력에서 뺐습니다. 단자 전압은 이 저항을 포함한 값입니다.
      </p>
    </>
  );
}

const pairChanges = {
  pairing: "방출 장벽이 서로 반대로 0.01 eV씩",
  work: "방출 장벽이 서로 반대로 0.05 eV씩",
  thin: "금속선 지름이 서로 반대로 1%씩",
  thick: "금속선 지름이 서로 반대로 3%씩",
  uneven: "기체 열교환이 서로 반대로 10%씩",
  lead: "한쪽 접촉 저항만 0.4 → 0.9 Ω",
  drift: "두 장벽 모두 +0.01 eV",
  same: "두 금속선 지름 모두 +1%",
  case: "양끝과 기체 320 K",
  warm: "양끝과 기체 340 K",
  gas: "기체 열교환 모두 +10%",
  air: "기체 열교환 모두 −10%",
};
export function Imbalance() {
  const [key, set] = useState("pairing"),
    [cal, calibrate] = useState(1);
  const r = h.drive.find((row) => row.name === key && row.calibrated === !!cal)!;
  const test = h.light.filter((x) => x.name === key).sort((a, z) => a.covered - z.covered)[0];
  const k = r.gains;
  return (
    <>
      <Choice name="두 가닥에 생긴 차이" value={key} onChange={set} options={pairChanges} />
      <Switch
        name="출고 전 열선 보정"
        options={["기준 전압 그대로", "열마다 총방출량 보정"]}
        value={cal}
        onChange={calibrate}
      />
      <div className={b.box}>
        <div className={b.mark}>180 ms의 방출량 · 기준 한 가닥을 100%로 표시</div>
        {k.map((v, i) => (
          <div key={i}>
            <div className={b.line}>
              {i ? "오른쪽" : "왼쪽"}
              <b>{pct(v, 2)}</b>
            </div>
            <div className={b.tape}>
              <i style={{ width: pct(v / 2.1), background: i ? cyan : orange }} />
            </div>
          </div>
        ))}
        <Metrics
          items={[
            ["두 가닥 합계 / 목표", pct(r.output)],
            ["강한 쪽 / 약한 쪽", fmt(r.ratio, 3), "배"],
            ["최고 온도", fmt(r.peak - 273.15, 1), "°C"],
            ["안정 시점", ms(r.ready)],
          ]}
        />
      </div>
      <p>
        {cal
          ? "완성 후 각 열을 따로 측정해 두 가닥의 합계가 같아지는 공통 전압을 찾았다고 가정했습니다."
          : "기준 시료에서 구한 전압과 예열 종료 저항을 다섯 열에 그대로 적용했습니다."}
        {cal && test ? (
          <>
            {" "}
            같은 전기장에서 두 선의 기여도만 바꿔 좌우를 뒤집어 가며 열 숫자를 확인했습니다. 정면에서 가장 불리한 숫자는{" "}
            <b>{test.digit}</b>이고, 밝게 남은 획의 비율은 <b>{pct(test.covered, 2)}</b>입니다.
          </>
        ) : null}
      </p>
    </>
  );
}

export function Spring() {
  const [g, setG] = useState(1),
    [a, setA] = useState(2);
  const r = h.support[g * 4 + a];
  const neutral = 190,
    end = neutral - r.pre * 300,
    hot = end + r.extra * 300;
  return (
    <>
      <Switch name="스프링 두께" options={["45 µm", "50 µm", "55 µm"]} value={g} onChange={setG} />
      <Range
        name="차가울 때 미리 당긴 길이"
        format={(v) => fmt(h.support[g * 4 + v].pre, 1)}
        min={0}
        max={3}
        value={a}
        onChange={setA}
        unit="mm"
      />
      <div className={s.plot}>
        <svg viewBox="0 0 500 292" role="img" aria-label="가열로 길어진 선이 판스프링을 덜 당기는 과정">
          <path d="M50 190H451" stroke="#788494" strokeDasharray="4 3" />
          <text x="93" y="218" fontSize="16">
            힘이 없을 때
          </text>
          {[
            [end, cyan, "가열 전"],
            [Math.min(hot, neutral), orange, "가열 후"],
          ].map(([y, col, name], i) => {
            const x = 192 + i * 207;
            return (
              <g key={i}>
                <rect x={x - 129} y={151} width="23" height="70" rx="3" fill="#516174" />
                <path
                  d={`M${x - 106} ${neutral} C${x - 70} ${neutral},${x - 36} ${+y - (+y - neutral) * 0.5},${x} ${y}`}
                  stroke={String(col)}
                  strokeWidth="6"
                  fill="none"
                />
                <path
                  d={i && hot > neutral ? `M${x} ${y} Q${x + 35} 80 ${x} 28` : `M${x} ${y} V28`}
                  stroke={String(col)}
                  strokeWidth="2.2"
                  fill="none"
                />
                <circle cx={x} cy={y} r={5} fill="#fbdfb6" />
                <text y="268" x={x - 45} textAnchor="middle" fontSize={17}>
                  {name} · {fmt(Math.max(0, (neutral - +y) / 300), 3)} mm
                </text>
              </g>
            );
          })}
        </svg>
        <div className={b.mute}>
          위아래 변위를 확대했습니다. 왼쪽 끝이 고정된 판은 열선에 당겨져 위로 휩니다. 선이 길어지면 점선 쪽으로
          돌아갑니다.
        </div>
      </div>
      <Metrics
        items={[
          ["가열 전 굽힘 응력", fmt(r.stress, 1), "MPa"],
          ["늘어난 길이", fmt(1000 * r.extra, 1), "µm"],
          ["가열 후 장력", r.hot > 0 ? fmt(1000 * r.hot, 3) : "느슨함", r.hot > 0 ? "mN" : ""],
          ["수평일 때 처짐", r.sag === null ? "계산 불가" : fmt(r.sag * 1000, 1), r.sag === null ? "" : "µm"],
        ]}
      />
      <p className={s.quiet}>
        {r.sag === null
          ? "당겨 둔 길이보다 선이 더 늘어납니다. 장력이 사라져 팽팽한 줄의 처짐 공식을 쓸 수 없습니다."
          : "자중만으로 계산한 중앙 처짐입니다. 충돌, 용접점의 회전, 온도에 따른 스프링의 영구 변형은 별도 측정 대상입니다."}
      </p>
    </>
  );
}
