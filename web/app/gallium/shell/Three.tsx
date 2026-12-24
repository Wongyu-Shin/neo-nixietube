"use client";
import { useState } from "react";
import { Range, Metrics, saveText } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { Switch, f, warm, cool, purple, pale } from "../tilt/Chart";
import {
  parse,
  readFrame,
  asCsv,
  standard,
  sample,
  names,
  jitter,
  cone,
  family,
  type Mode,
  type Pick,
  type Triple,
} from "./triplet";
import s from "./shell.module.css";
const groups = {
  tight: "3 mrad",
  regular: "9 mrad",
  broad: "18 mrad",
  any: "조명 각도 모름",
  drift: "두 장의 조건도 다름",
};
const trials = {
  sheet100: "100 pC",
  sheet60: "60 pC",
  sphere21: "구 21 µm",
  sphere42: "기준 구",
  input: "직접 입력",
};
const txt = (v: Triple) => v.map((t) => f(t, 6)).join(", ");
const asText = (x: number) => (Math.abs(x) >= 1e4 ? x.toExponential(3) : f(x, 5));
const label = (name: string) =>
  name.startsWith("sphere") ? "구 " + name.slice(6) + " µm" : "방울 " + name.slice(5) + " pC";

function Diagram({ a, b }: { a: Triple; b: Triple }) {
  const hi = Math.max(1, ...a, ...b);
  const px = (x: number) => 60 + (220 * x) / hi;
  return (
    <svg role="img" aria-label={"왼쪽부터 기준 " + txt(a) + ", 비교 " + txt(b)} viewBox="0 0 660 208">
      {[a, b].map((t, j) => {
        const x0 = 36 + j * 329;
        const color = j === 0 ? cool : warm;
        return (
          <g key={j} transform={"translate(" + x0 + " 0)"}>
            <text fontSize="20" fill={color} y="22">
              {j === 0 ? "기준 사진" : "비교 사진"}
            </text>
            {t.map((v, i) => {
              const h = 56 + i * 58;
              return (
                <g key={i}>
                  <text fontSize="16" x="0" y={h + 15} fill="#ced9e1">
                    {["왼쪽", "중앙", "오른쪽"][i]}
                  </text>
                  <text x="280" y={h + 3} fontSize="16" fill={pale} textAnchor="end">
                    {v < 10000 ? f(v, 2) : v.toExponential(2)}
                  </text>
                  <rect x="60" y={h + 11} width="220" height="10" rx="5" fill="#37424f" />
                  <rect x="60" y={h + 11} width={px(v) - 60} height="10" rx="5" fill={color} />
                </g>
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}
function Bands({ mode, lo, hi }: { mode: Mode; lo: number; hi: number }) {
  const { sphere, mild, peak } = family(mode);
  const rows = [sphere, mild, peak, { low: lo, high: hi }];
  const min = Math.min(0.95, sphere.low) - 0.016,
    max = Math.max(1.2, peak.high) + 0.035;
  const x = (v: number) => 142 + 482 * Math.min(1, Math.max(0, (v - min) / (max - min)));
  return (
    <svg
      viewBox="0 0 659 292"
      role="img"
      aria-label={
        "구의 비율은 " +
        f(sphere.low, 4) +
        "에서 " +
        f(sphere.high, 4) +
        ", 입력 구간은 " +
        asText(lo) +
        "에서 " +
        asText(hi)
      }
    >
      <rect x={x(sphere.low)} y="30" width={x(sphere.high) - x(sphere.low)} height="219" fill="#2c4249" />
      <path d={"M" + x(1) + " 22V252"} stroke="#b5d6dd" strokeDasharray="5 6" />
      {rows.map((r, i) => {
        const color = [cool, purple, warm, pale][i];
        const y = 56 + 54 * i;
        return (
          <g key={i}>
            <text x="8" y={y + 4} fontSize="18" fill={color}>
              {["구의 이동", "60 pC", "100 pC", "판독 오차"][i]}
            </text>
            <rect
              x={x(r.low)}
              y={y - 6}
              width={Math.max(2, x(r.high) - x(r.low))}
              height="12"
              rx="6"
              fill={color}
            />
            {r.low < min && (
              <text fill={color} x="122" y={y + 5} fontSize="16">
                ◀
              </text>
            )}
            {r.high > max && (
              <text fill={color} x="638" y={y + 5} fontSize="16">
                ▶
              </text>
            )}
          </g>
        );
      })}
      {[min, 1, max].map((z) => (
        <text key={z} fill="#bed3dd" x={x(z)} y="276" textAnchor="middle" fontSize="17">
          {f(z, 2)}
        </text>
      ))}
    </svg>
  );
}
function select(
  label: string,
  v: number,
  values: number[],
  act: (v: number) => void,
  fmt: (v: number) => string = String,
) {
  return (
    <label>
      {label}
      <select aria-label={label} value={v} onChange={(e) => act(+e.target.value)}>
        {values.map((n) => (
          <option key={n} value={n}>
            {fmt(n)}
          </option>
        ))}
      </select>
    </label>
  );
}
export default function Three() {
  const [opt, set] = useState<Pick>(standard),
    [method, choose] = useState<Mode>("regular"),
    [manual, input] = useState(false);
  const [u, noise] = useState(0.4),
    [gain, g] = useState(2);
  const [a, put] = useState(""),
    [b, save] = useState("");
  const { ref, test } = sample(opt),
    shift = jitter(opt);
  const assess = () => {
    try {
      return {
        ok: true as const,
        v: readFrame(manual ? parse(a) : ref, manual ? parse(b) : test, u, gain, method),
      };
    } catch (e) {
      return { ok: false as const, reason: e instanceof Error ? e.message : "입력을 확인하세요." };
    }
  };
  const row = assess(),
    wrong = !manual && method !== "any" && method !== "drift" && opt.cone !== cone[method];
  function setName(v: string) {
    if (v === "input") {
      if (!manual) {
        put(txt(ref));
        save(txt(test));
        input(true);
      }
    } else {
      set({ ...opt, name: v });
      input(false);
    }
  }
  const change = (c: Partial<Pick>) => set({ ...opt, ...c });
  function again() {
    set(standard);
    choose("regular");
    input(false);
    noise(0.4);
    g(2);
  }
  return (
    <div className={s.card} data-shell="triplet">
      <div className={s.top}>
        <span>비교 사진 한 장과 기준 사진 한 장</span>
        <span>세 지점 · 같은 높이 구간</span>
      </div>
      <div className={s.panel}>
        <Switch name="세 지점 비교" options={trials} change={setName} value={manual ? "input" : opt.name} />
        {manual ? (
          <div className={s.grid}>
            <label>
              기준 밝기 세 개
              <textarea
                aria-label="기준 밝기"
                maxLength={220}
                value={a}
                onChange={(e) => put(e.target.value)}
                rows={3}
              />
            </label>
            <label>
              비교 밝기 세 개
              <textarea
                aria-label="비교 밝기"
                maxLength={220}
                value={b}
                onChange={(e) => save(e.target.value)}
                rows={3}
              />
            </label>
          </div>
        ) : (
          <details>
            <summary>두 사진을 찍는 조건과 다른 구 높이 선택</summary>
            <div className={s.grid}>
              <label>
                계산한 단면
                <select aria-label="계산한 단면" value={opt.name} onChange={(e) => setName(e.target.value)}>
                  {names.map((n) => (
                    <option key={n} value={n}>
                      {label(n)}
                    </option>
                  ))}
                </select>
              </label>
              {select(
                "실제 조명 반각",
                opt.cone,
                [0.003, 0.009, 0.018],
                (v) => change({ cone: v, glass: v === 0.009 ? opt.glass : 1.497 }),
                (v) => f(v * 1000, 0) + " mrad",
              )}
              {select("실제 굴절률", opt.glass, opt.cone === 0.009 ? [1.497, 1.523] : [1.497], (v) =>
                change({ glass: v }),
              )}
              {select("실제 초점 (µm)", opt.focus, [-900, 0, 900], (v) => change({ focus: v }))}
              {select("실제 개구수", opt.stop, [0.025, 0.05, 0.08], (v) => change({ stop: v }))}
              {select("실제 배율", opt.scale, [0.95, 1, 1.05], (v) => change({ scale: v }))}
              {select("두 사진의 가로 밀림 (µm)", opt.offset, [0, 18.5], (v) => change({ offset: v }))}
            </div>
            <p className={s.tip}>
              기준은 같은 조건에서 중앙 틈이 42 µm인 구입니다. 굴절률 1.523은 조명 반각 9 mrad에서만
              계산했습니다.
            </p>
          </details>
        )}
        {row.ok && <Diagram a={row.v.ref} b={row.v.test} />}
        {!manual && (
          <p className={s.tip}>
            이 비교 사진에서 표본 위치를 오른쪽으로 18.5 µm 옮기면 왼쪽과 중앙의 차이는 {f(shift.one, 4)} µm,
            오른쪽과 중앙의 차이는 {f(shift.other, 4)} µm 바뀝니다. 양쪽을 평균하면 변화가 {f(shift.both, 4)}{" "}
            µm입니다.
          </p>
        )}
        <div className={s.head}>비교할 구의 조명 조건</div>
        <Switch name="구에 허용할 조명" options={groups} value={method} change={choose} />
        <div className={s.grid}>
          <Range
            name="지점별 절대 오차"
            min={0}
            max={3}
            step={0.01}
            value={u}
            onChange={noise}
            unit={manual ? "입력 단위" : "µm"}
          />
          <Range
            name="두 장의 상대 이득 오차"
            min={0}
            max={10}
            step={0.1}
            value={gain}
            onChange={g}
            unit="%"
          />
        </div>
        <div className={s.row}>
          <button onClick={again}>세 지점 초기화</button>
        </div>
        {row.ok ? (
          <>
            <Metrics
              items={[
                ["기준 차이", asText(row.v.base)],
                ["비교 차이", asText(row.v.signal)],
                ["비율 R", asText(row.v.ratio)],
                ["오차까지 포함", asText(row.v.low) + " ~ " + asText(row.v.high)],
              ]}
            />
            <Bands mode={method} lo={row.v.low} hi={row.v.high} />
            <p className={s.tip}>
              세로 음영은 계산표에서 구가 설명할 수 있는 두 사진의 비율입니다. 점선은 1입니다. 흰색은 측정값의
              오차 구간이고 삼각형은 그래프 밖으로 나간 경우입니다.
            </p>
            <p className={s.emph} data-issue={wrong || row.v.outcome !== "above" ? "yes" : "no"}>
              {wrong
                ? "가정한 조명과 예시의 조명이 달라 판정을 보류합니다. 가정만 믿으면 " +
                  (row.v.outcome === "above" ? "구보다 크다고 판단합니다." : "다른 결론이 날 수 있습니다.")
                : row.v.outcome === "above"
                  ? "비율이 계산표의 구 상한을 넘습니다. 다른 변형 원인과 실제 광학 조건을 확인하세요."
                  : row.v.outcome === "below"
                    ? "구 하한보다 작습니다. 조명과 기준 사진을 먼저 확인하세요."
                    : "구의 표본 범위와 겹칩니다. 높이 변화와 모양 변화를 구분할 수 없습니다."}
            </p>
            <Grid
              heads={["비교 범위", "아래", "위", "표본 수"]}
              rows={Object.entries(family(method)).map(([k, t], i) => [
                ["구", "60 pC", "100 pC"][i],
                f(t.low, 5),
                f(t.high, 5),
                t.rigid,
              ])}
            />
            <p className={s.tip}>
              이득 오차가 지금과 같을 때{" "}
              {row.v.slack > 0
                ? "구 상한을 넘는다고 보려면 지점마다 절대 오차를 " +
                  asText(row.v.slack) +
                  " 미만으로 유지해야 합니다."
                : "절대 오차가 0이라도 구 상한을 확실하게 넘을 수 없습니다."}{" "}
              단위는 {manual ? "입력과 같습니다." : "µm입니다."} 이 한계에는 계산 밖의 조명과 영상 보정 오차가
              따로 들어가지 않습니다.
            </p>
            <div className={s.row}>
              <button disabled={wrong} onClick={() => saveText("shell-triplet.csv", asCsv(row.v))}>
                두 사진의 판독표 저장
              </button>
            </div>
          </>
        ) : (
          <p className={s.emph} data-issue="yes" role="alert">
            {row.reason}
          </p>
        )}
      </div>
    </div>
  );
}
