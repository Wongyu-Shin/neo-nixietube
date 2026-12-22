"use client";
import { useMemo, useState } from "react";
import { Metrics, Range, Choice, saveText } from "../../study/Controls";
import s from "../../study/study.module.css";
import { Grid } from "../../lab/ui";
import { separate, defaultMode, synthetic, fit } from "./model";

const fmt = (v: number, d = 3) =>
  v === 0 ? "0" : Math.abs(v) < 0.001 || Math.abs(v) >= 10000 ? v.toExponential(2) : String(+v.toFixed(d));
const pct = (v: number) => fmt(100 * v, 2) + "%";
const intervals = [0.001, 0.01, 0.1, 1, 10, 100, 1000];
const lengths = [100, 200, 500, 1000, 2000, 4000, 10000, 20000];
const list = (a: number[], unit: string) => Object.fromEntries(a.map((n) => [n, n + " " + unit]));
const powers = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];
const resistance = (n: number) =>
  "10" +
  String(n)
    .split("")
    .map((d) => powers[Number(d)])
    .join("");
export function Separation() {
  const [mode, setMode] = useState(defaultMode);
  const [lag, setLag] = useState(0.1);
  const edit = (p: Partial<typeof mode>) => setMode({ ...mode, ...p });
  const m = separate(mode);
  const keys = ["charge", "bare", "field"] as const;
  const colors = ["#8ec3ce", "#abb2bf", "#fb8a4d"];
  const names = ["남아 있는 전하", "누설이 없을 때의 장", "두 효과를 합친 장"];
  const low = Math.floor(Math.log10(Math.min(m.peakMs / 28, lag)));
  const hi = Math.ceil(Math.log10(Math.max(m.peakMs * 22, lag)));
  const xx = (a: number) => 69 + (549 * (Math.log10(a) - low)) / (hi - low);
  const yy = (v: number) => 222 - 182 * v;
  const times = Array.from({ length: 331 }, (_, i) => 10 ** (low + (i * (hi - low)) / 330));
  const snapshot = m.at(lag);
  return (
    <div className={s.plot}>
      <div className={s.toolbar}>
        <button
          onClick={() => {
            setMode(defaultMode);
            setLag(0.1);
          }}
        >
          처음 조건
        </button>
        <button onClick={() => edit({ rs: 1e10 })}>빠른 누설</button>
        <button onClick={() => edit({ rs: 1e15 })}>느린 누설</button>
        <button onClick={() => edit({ rs: 1e12, speed: 100 })}>기준 대비 저항 1/10 · 속도 10배</button>
      </div>
      <div className={s.panes}>
        <Range
          name="유리 면저항"
          min={8}
          max={16}
          value={Math.round(Math.log10(mode.rs))}
          onChange={(n) => edit({ rs: 10 ** n })}
          unit="Ω/□"
          format={resistance}
        />
        <Range
          name="수직 분리 속도"
          min={1}
          max={100}
          value={mode.speed}
          onChange={(n) => edit({ speed: n })}
          unit="mm/s"
        />
        <Choice
          name="전하 무늬 한 주기"
          options={list(lengths, "µm")}
          value={String(mode.period)}
          onChange={(n) => edit({ period: Number(n) })}
        />
        <Choice
          name="측정 시작"
          options={list(intervals, "ms")}
          value={String(lag)}
          onChange={(n) => setLag(Number(n))}
        />
        <Choice
          name="유리 뒤"
          options={{ open: "공기", back: "접지된 판" }}
          value={mode.backed ? "back" : "open"}
          onChange={(k) => edit({ backed: k === "back" })}
        />
        <Range
          name="유리 두께"
          min={0.1}
          max={3}
          step={0.1}
          unit="mm"
          value={mode.glass}
          onChange={(n) => edit({ glass: n })}
        />
      </div>
      <Metrics
        items={[
          ["최대 전기장 비", pct(m.peak.field)],
          ["최대가 되는 시각", fmt(m.peakMs, 4), "ms"],
          ["그때의 틈", fmt(m.gap), "µm"],
          ["금속 이탈 뒤 시정수", fmt(m.tau), "ms"],
        ]}
      />
      <div className={s.legend}>
        {names.map((n, i) => (
          <span key={n}>
            <i style={{ background: colors[i] }} />
            {n}
          </span>
        ))}
      </div>
      <svg
        viewBox="0 0 650 290"
        role="img"
        aria-label="전하는 점차 없어지고 차폐도 줄어듭니다. 두 효과를 곱한 전기장은 중간에 최대가 됩니다."
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => (
          <g key={t}>
            <text textAnchor="end" fontSize={16} x={59} y={yy(t) + 5}>
              {100 * t}%
            </text>
            <path stroke="#39414a" d={"M69 " + yy(t) + "H618"} />
          </g>
        ))}
        {Array.from({ length: 1 + hi - low }, (_, i) => i + low)
          .filter((v, i) => hi - low < 8 || i % 2 === 0)
          .map((n) => (
            <text x={xx(10 ** n)} y={247} textAnchor="middle" fontSize="16" key={n}>
              {fmt(10 ** n, 4)}
            </text>
          ))}
        {keys.map((key, i) => (
          <polyline
            key={key}
            fill="none"
            stroke={colors[i]}
            strokeDasharray={i === 1 ? "5 6" : undefined}
            strokeWidth={i === 2 ? 3.4 : 2}
            points={times.map((t) => xx(t).toFixed(2) + "," + yy(m.at(t)[key]).toFixed(2)).join(" ")}
          />
        ))}
        <circle cx={xx(m.peakMs)} cy={yy(m.peak.field)} r={5.5} fill="#ff965d" />
        <path d={"M" + xx(lag) + " 34V222"} stroke="#e9e4c2" strokeDasharray="4 5" />
        <circle cx={xx(lag)} cy={yy(snapshot.field)} r={5} fill="#e9e4c2" />
        <text x={xx(lag)} y={20} fontSize={16} textAnchor={xx(lag) > 562 ? "end" : "middle"}>
          측정
        </text>
        <text x={344} y={281} textAnchor="middle" fontSize={17}>
          접촉 종료 뒤 시간 / ms · 로그 눈금
        </text>
      </svg>
      <p className={s.status}>
        {lag} ms에 읽으면 처음 전하의 {pct(snapshot.charge)}가 남고, 전기장은 최고값의{" "}
        {pct(snapshot.field / m.peak.field)}입니다.{" "}
        {lag > m.peakMs
          ? "첫 기록이 최고점을 지나칩니다."
          : "누설 이외의 원인이 없다면 첫 기록 뒤 최고점이 옵니다."}
      </p>
      <p className={s.quiet}>
        전기장 100%는 같은 초기 전하가 전혀 새지 않고 금속만 무한히 멀어졌을 때입니다. 표면 전위와 그 아래
        같은 위치의 전기장 진폭을 정규화하면 같은 곡선이 나옵니다. 위쪽 금속과의 틈 안쪽은 다른 식을 씁니다.
      </p>
      <button
        className={s.chip}
        onClick={() =>
          saveText(
            "separation.csv",
            [
              "time_ms,gap_um,charge_ratio,unshielded_ratio,field_ratio",
              ...times.map((t) => [t, t * mode.speed, ...keys.map((key) => m.at(t)[key])].join(",")),
            ].join("\n") + "\n",
          )
        }
      >
        이 시간 곡선 CSV
      </button>
    </div>
  );
}

export function DecayFit() {
  const [raw, setRaw] = useState(() => synthetic());
  const [thickness, set] = useState(1);
  const [origin, setOrigin] = useState("합성 · 단일 감쇠");
  const sample = (key: "clean" | "curve" | "scatter", label: string) => {
    setOrigin("합성 · " + label);
    setRaw(synthetic(key, thickness));
  };
  const result = useMemo(() => {
    try {
      return fit(raw, thickness);
    } catch (err) {
      return err instanceof Error ? err : new Error("형식을 확인해 주세요.");
    }
  }, [raw, thickness]);
  function range(nums: (number | null)[]) {
    if (nums.some((v) => v === null)) return "양수 해가 사라짐";
    const a = nums as number[];
    return Math.min(...a).toExponential(2) + " ~ " + Math.max(...a).toExponential(2);
  }
  return (
    <div className={s.plot}>
      <div className={s.toolbar}>
        <button onClick={() => sample("clean", "단일 감쇠")}>단일 감쇠</button>
        <button onClick={() => sample("scatter", "흔들림")}>측정 오차 예시</button>
        <button onClick={() => sample("curve", "두 감쇠의 합")}>두 감쇠의 합</button>
        <button onClick={() => saveText("modes.csv", raw)}>현재 CSV</button>
      </div>
      <Range
        name="접지한 유리 두께"
        unit="mm"
        min={0.1}
        max={3}
        step={0.1}
        value={thickness}
        onChange={set}
      />
      <p className={s.quiet}>
        {origin} · 두께 조절은 현재 기록을 다시 해석합니다. 예시 버튼을 누르면 해당 두께의 합성 자료를 새로
        만듭니다.
      </p>
      <textarea
        rows={6}
        aria-label="주기별 감쇠 기록"
        value={raw}
        maxLength={350000}
        onChange={(e) => {
          setRaw(e.target.value);
          setOrigin("직접 입력");
        }}
        spellCheck={false}
      />
      {result instanceof Error ? (
        <p role="alert" className={s.warn}>
          {result.message}
        </p>
      ) : (
        <>
          <Metrics
            items={[
              ["면저항 추정", result.rs?.toExponential(2) ?? "보류", "Ω/□"],
              ["부피 전도도 추정", result.bulk?.toExponential(2) ?? "보류", "S/m"],
              ["직선의 잔차", result.rmse.toExponential(2), "S/m"],
            ]}
          />
          <Grid
            heads={["무늬 주기", "시점 수", "시정수", "로그 잔차¹", "초기·말기 차이²"]}
            rows={result.data.map((v) => [
              v.period + " µm",
              v.n,
              fmt(v.tau) + " ms",
              fmt(v.error, 4),
              pct(v.bend),
            ])}
          />
          <p className={s.quiet}>
            ¹ 전위의 자연로그와 적합한 직선 사이의 제곱평균제곱근입니다. ² 맨 처음 구간과 마지막 구간의 감쇠율
            차이를 전체 감쇠율로 나눴습니다. 간격이 짧을수록 잡음에 민감합니다.
          </p>
          <p>
            한 주기씩 빼면 면저항은 {range(result.checks.map((c) => c.rs))}, 부피 전도도는{" "}
            {range(result.checks.map((c) => c.bulk))}입니다. 이 범위는 주기 선택에 대한 민감도입니다.
          </p>
          {(!result.bulk || !result.rs || result.checks.some((c) => !c.bulk || !c.rs)) && (
            <p className={s.warn}>
              0 이하의 계수가 있습니다. 이 기록으로 두 누설 경로를 모두 확인했다고 판단할 수 없습니다.
            </p>
          )}
          <p className={s.status}>
            첫 구간과 끝 구간의 감쇠율이 다르면 한 개의 시정수가 전체 과정을 설명하지 못할 수 있습니다. 측정
            잡음, 잔류막, 흡착수 변화와 기기 시간을 먼저 확인하세요.
          </p>
        </>
      )}
    </div>
  );
}
