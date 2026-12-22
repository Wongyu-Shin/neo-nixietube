"use client";

import { Fragment, useMemo, useState } from "react";
import { Grid } from "../../lab/ui";
import { Choice, Metrics, Range, saveText } from "../../study/Controls";
import s from "../../study/study.module.css";
import c from "./reader.module.css";
import {
  cases,
  contacts,
  times,
  infer,
  nominal,
  modes,
  exportFit,
  dot,
  type Setup,
  type Mode,
  type Interval,
  type Depth,
  depths,
} from "./model";
import reader from "../reader.json";
import { shape } from "../patch/model";

export const examples: Record<string, string> = {
  reference: "기준 · 뒤 구역 10%",
  loose: "같은 신호 · 오차 ±0.10 pC",
  fine: "같은 신호 · 오차 ±0.005 pC",
  loss: "유리에서 빨리 퍼짐",
  opposite: "뒤에서 부호 반전",
  noPrior: "처음에 중성인 방울",
  uniform: "같은 밀도로 계속 대전",
  weak: "모든 전하가 1/10",
  zero: "출발 전 전하만 있음",
  left: "판 위치 −0.2 mm",
  right: "판 위치 +0.2 mm",
  wide: "차폐 벽과 유리를 확장",
  refined: "격자를 더 작게",
  between: "표에 없는 환산 시간",
};

const colors = ["#ffb781", "#a7e1ed", "#bed5ac"];
const names = ["A", "B", "C"];
const distances = { moving: "5 mm", medium: "2 mm", near: "1 mm", thin: "0.4 mm" };
const modeNames = { one: "2 mm만 사용", fit: "0, 2 mm로 예측", three: "0, 2, 4 mm", all: "다섯 위치 전부" };
const q = (n: number, d = 2) =>
  !Number.isFinite(n) ? (n < 0 ? "−∞" : "+∞") : Number(n.toFixed(d)).toString().replace("-", "−");
const interval = ([a, b]: Interval, scale = 1, d = 2) => q(a * scale, d) + " ~ " + q(b * scale, d);
const pieces = (r: Interval[], scale = 1, d = 2) =>
  r.length ? r.map((z) => interval(z, scale, d)).join("  /  ") : "정의 안 됨";
const dec = (v: string) => v.trim().replace(/−/g, "-");
const val = (v: string) =>
  /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(dec(v)) && Math.abs(Number(dec(v))) <= 1e5 ? Number(dec(v)) : NaN;
const initial = (index: number) => cases[index].observed.map((row) => row.map((n) => n.toFixed(5)));
const dx = (x: number) => 165 + x * 11.8;

export function Timeline() {
  const [x, at] = useState(2),
    [charge, setCharge] = useState(90),
    [density, setDensity] = useState(10),
    [prior, setPrior] = useState(8);
  const [depth, setDepth] = useState<Depth>("moving");
  const rows = reader[depth].rows.filter((r) => r.t === 0.5 && r.contact === 1);
  const truth = [charge, (charge * density) / 100, prior],
    center = rows[x];
  const samples = rows.map((r) => r.pads[0].map((p) => dot(p, truth)));
  const high = Math.max(1, ...samples.flat().map(Math.abs));
  const y = (v: number) => 144 - (94 * v) / high;
  const px = (i: number) => 42 + 64 * i;
  const start = shape.width / 2;
  const width = (i: number) => Math.sqrt(Math.max(0, start * start - i * i));
  return (
    <div className={s.plot}>
      <h3>방울 한 개, 세 개의 신호</h3>
      <Choice
        name="유리와 구리판 사이 공기층"
        options={distances}
        value={depth}
        onChange={(d) => setDepth(d as Depth)}
      />
      <div className={c.rack}>
        <svg viewBox="0 0 330 300" role="img" aria-label={"위에서 본 세 전극과 " + x + " mm에 놓인 방울"}>
          <rect x="2" y="30" width="326" height="215" fill="#191e24" rx="6" />
          {[-8, -1.6, 4.8].map((l, i) => (
            <g key={l}>
              <rect
                x={dx(l)}
                y="66"
                width={11.8 * 6}
                height={11.8 * 12}
                fill={colors[i]}
                stroke={colors[i]}
                fillOpacity=".08"
              />
              <text x={dx(l + 3)} y={53} textAnchor="middle" style={{ fill: colors[i] }}>
                {names[i]}
              </text>
              <text x={dx(l + 3)} y={231} textAnchor="middle" fontSize="13" style={{ fill: colors[i] }}>
                {q(samples[x][i], 2)}
              </text>
            </g>
          ))}
          <path
            fill="#ff8855"
            fillOpacity={0.12 + (0.5 * charge) / 130}
            stroke="#fd8e62"
            strokeDasharray="4 3"
            d={"M" + dx(-6.6) + " 113.2 h47.2 v47.2 h-47.2Z"}
          />
          <path
            d={
              "M" +
              dx(-2.6) +
              " 113.2 " +
              Array.from(
                { length: 41 },
                (_, k) => "L" + dx(x - width((k - 20) / 10)) + " " + (136.8 + (k - 20) * 1.18),
              ).join(" ") +
              " L" +
              dx(-2.6) +
              " 160.4 Z"
            }
            fill={density < 0 ? colors[1] : colors[0]}
            fillOpacity={(Math.abs(density) / 100) * 0.85}
          />
          <circle
            cx={dx(x)}
            cy={136.8}
            r={shape.diameter * 5.9}
            fill="#d1e4ea"
            fillOpacity=".1"
            stroke="#b3c1d1"
            strokeDasharray="3 3"
          />
          <circle cx={dx(x)} cy={136.8} r={11.8 * start} stroke="white" fill="#9bbac7" fillOpacity=".38" />
          <path d={"M" + dx(x) + " 95v83"} stroke="#eee" opacity=".6" />
          <text x={165} y={271} textAnchor="middle" fontSize={14}>
            전극에 유도된 전하 변화 (pC)
          </text>
        </svg>
        <svg
          viewBox="0 0 330 300"
          role="img"
          aria-label="방울이 이동한 거리에 따라 달라지는 세 판의 유도 전하"
        >
          <text x="17" y="26" fontSize="14">
            ΔQ (pC)
          </text>
          {[-high, 0, high].map((v, k) => (
            <g key={k}>
              <path d={"M42 " + y(v) + " H299"} stroke={k === 1 ? "#737c84" : "#333a44"} />
              <text x="36" y={y(v) + 4} fontSize="12" textAnchor="end">
                {q(v, 1)}
              </text>
            </g>
          ))}
          {rows.map((r, i) => (
            <text key={i} x={px(i)} y="258" textAnchor="middle" fontSize="13">
              {r.x}
            </text>
          ))}
          <path stroke="#a4b2be" strokeDasharray="4 5" d={"M" + px(x) + " 32 V242"} />
          {names.map((v, i) => (
            <g key={v}>
              <polyline
                fill="none"
                points={samples.map((r, k) => px(k) + "," + y(r[i])).join(" ")}
                stroke={colors[i]}
                strokeWidth="2"
              />
              {samples.map((r, k) => (
                <circle
                  key={k}
                  cx={px(k)}
                  cy={y(r[i])}
                  r={x === k ? 5 : 2.3}
                  stroke={colors[i]}
                  fill={x === k ? colors[i] : "#171c21"}
                />
              ))}
            </g>
          ))}
          <text x={165} y="285" fontSize="14" textAnchor="middle">
            중심 이동 거리 (mm)
          </text>
        </svg>
      </div>
      <div className={s.panes}>
        <Range name="방울 중심" min={0} max={4} unit="mm" value={x} onChange={at} />
        <Range name="첫 구역의 전하량 M" min={0} max={130} unit="pC" value={charge} onChange={setCharge} />
        <Range
          name="뒤 구역의 밀도 비율 f"
          min={-100}
          max={100}
          unit="%"
          value={density}
          onChange={setDensity}
        />
        <Range name="출발 전 전하 D" min={-50} max={50} unit="pC" value={prior} onChange={setPrior} />
      </div>
      <Metrics
        items={[
          ["유리 전체 순전하", q(-dot(center.Q, truth)), "pC"],
          ["첫 구역 순전하", q(-dot(center.local, truth)), "pC"],
          ["세 판의 변화 합계", q(samples[x].reduce((a, b) => a + b, 0)), "pC"],
        ]}
      />
      <p className={s.quiet}>
        점선 원은 방울의 최대 외경, 실선 원은 유리에 닿은 면입니다. 주황색은 음전하, 옅은 파랑은 양전하를
        남기는 구역입니다. 색은 처음 생성한 양을 구분합니다. 숫자는 그 뒤 옆으로 퍼진 양과 방울로 되돌아간
        양까지 포함합니다. M을 0으로 두면 뒤 구역의 생성도 멈춥니다.
      </p>
      <details>
        <summary>현재 위치에서 세 신호가 만들어진 내역</summary>
        <Grid
          heads={["판", "첫 구역 pC", "뒤 구역 pC", "출발 전 pC", "합계 pC"]}
          rows={center.pads[0].map((p, i) => [
            names[i],
            ...p.map((k, j) => q(k * truth[j], 4)),
            q(samples[x][i], 4),
          ])}
        />
        <p className={s.quiet}>
          각 항에는 방울과 바닥으로 전하가 옮겨 가는 효과가 들어 있습니다. 세 열을 따로 측정한 값은 아닙니다.
        </p>
      </details>
    </div>
  );
}

function remap(index: number, depth: Depth) {
  const r = cases[index];
  if (depth === "moving") return initial(index);
  const si = r.shift > 0 ? 2 : r.shift < 0 ? 1 : 0;
  return reader[depth].rows
    .filter((v) => v.t === r.t && v.contact === r.edge)
    .map((v) => v.pads[si].map((a) => dot(a, r.truth).toFixed(5)));
}
function Bands({ ranges }: { ranges: Interval[] }) {
  const finite = ranges.flat().filter(Number.isFinite);
  const a = Math.min(0, ...finite) * 100,
    b = Math.max(0.2, ...finite) * 100;
  const lo = a - (b - a) * 0.09,
    hi = b + (b - a) * 0.09;
  const p = (v: number) => Math.max(17, Math.min(583, 17 + (566 * (v - lo)) / (hi - lo)));
  return (
    <svg role="img" viewBox="0 0 600 112" aria-label={"양립 가능한 비율(%) " + pieces(ranges, 100)}>
      <line x1="17" x2="583" y1="52" y2="52" stroke="#444b53" strokeWidth="4" />
      {ranges.map(([l, r], i) => (
        <line
          key={i}
          x1={p(l * 100)}
          x2={Math.max(p(l * 100) + 1, p(r * 100))}
          y1="52"
          y2="52"
          stroke="#ff9859"
          strokeWidth="19"
        />
      ))}
      {[0, 10, 20].map((x, i) => {
        const wide = b - a > 160;
        if (wide && i) return null;
        return (
          <g key={x}>
            <path d={"M" + p(x) + " 21V79"} stroke="#e6eded" strokeDasharray={x ? "3 3" : ""} />
            <text x={p(x)} y="100" textAnchor="middle" fontSize="22">
              {x}%
            </text>
          </g>
        );
      })}
      {a < -6 && (
        <text x="17" y="21" fontSize="22">
          {q(a, 1)}%
        </text>
      )}
      {b > 26 && (
        <text x="583" y="21" textAnchor="end" fontSize="22">
          {q(b, 1)}%
        </text>
      )}
    </svg>
  );
}

const label = {
  reference: "",
  left: "판 위치를 −0.2 mm로 설정하면 어긋난 위치에 맞는 계산을 고를 수 있습니다.",
  right: "판 위치를 +0.2 mm로 설정하면 어긋난 위치에 맞는 계산을 고를 수 있습니다.",
  zero: "처음 네모에서 만든 양이 0이면 밀도의 비율 자체가 정의되지 않습니다.",
  wide: "전기장과 표면 전류의 바깥 경계를 함께 넓힌 신호입니다. 기본 모형에 없는 배치입니다.",
  between: "두 환산 시간의 기하평균으로 별도 계산한 신호입니다.",
} as Record<string, string>;

export function Instrument() {
  const [which, choose] = useState(0);
  const [data, setData] = useState(() => initial(0));
  const [error, setError] = useState(String(cases[0].e));
  const [opt, set] = useState<Setup>({ ...nominal, mode: "fit" });
  const [manual, custom] = useState(false);
  const renew = (index: number) => {
    choose(index);
    setData(initial(index));
    setError(String(cases[index].e));
    set({ ...nominal, mode: opt.mode });
    custom(false);
  };
  const update = (v: Partial<Setup>) => set((prev) => ({ ...prev, ...v }));
  const values = useMemo(() => data.map((a) => a.map(val)), [data]);
  const e = val(error);
  const ok = e >= 0 && modes[opt.mode].every((x) => values[x].every(Number.isFinite));
  const res = useMemo(() => (ok ? infer(values, e, opt) : null), [values, e, opt, ok]);
  const source = cases[which];
  return (
    <div className={s.plot}>
      <h3>가려 둔 전하를 세 판으로 읽기</h3>
      <div className={s.panes}>
        <Choice
          name="연습할 기록"
          options={Object.fromEntries(cases.map((r, i) => [String(i), examples[r.name]]))}
          value={String(which)}
          onChange={(n) => renew(Number(n))}
        />
        <Choice
          name="계산에 쓸 위치"
          options={modeNames}
          value={opt.mode}
          onChange={(v) => update({ mode: v as Mode })}
        />
      </div>
      <div className={c.line}>
        <Choice
          name="계산할 공기층 두께"
          value={opt.depth}
          options={distances}
          onChange={(d) => {
            const depth = d as Depth;
            if (!manual) {
              const idx = source.group === "moving" ? which : 0;
              choose(idx);
              setData(remap(idx, depth));
              if (idx !== which) setError(String(cases[idx].e));
            }
            update({ depth });
          }}
        />
        <span className={s.mono}>윗면에서 {depths[opt.depth]} mm</span>
      </div>
      <p className={s.quiet}>
        공기층을 바꾸면 연습 신호도 새로 계산합니다. 넓은 판·세밀한 격자·표 사이 시간의 기록은 5 mm에서만
        제공해 다른 두께에서는 기준 연습으로 돌아갑니다. 직접 입력한 값은 두께를 바꿔도 유지됩니다. 기록을
        고르거나 복원하면 5 mm로 초기화합니다.
      </p>
      <p className={s.quiet}>
        각 판에서 읽은 값에서 출발점의 값을 뺀 변화량입니다. 위쪽 모의 실험과 독립적으로 작동합니다. 숨긴
        위치는 계산과 내보내기에서 빠집니다.
      </p>
      <div className={c.entry}>
        <span>mm</span>
        {names.map((n) => (
          <span key={n}>{n} (pC)</span>
        ))}
        {modes[opt.mode].map((x) => (
          <Fragment key={x}>
            <span>{x}</span>
            {names.map((n, k) => (
              <input
                key={k}
                type="text"
                inputMode="decimal"
                aria-label={x + " mm " + n + " 전하 변화 pC"}
                value={data[x][k]}
                aria-invalid={!Number.isFinite(values[x][k])}
                onChange={(ev) => {
                  const v = ev.target.value;
                  custom(true);
                  setData((d) => d.map((r, i) => (i === x ? r.map((f, j) => (j === k ? v : f)) : r)));
                }}
              />
            ))}
          </Fragment>
        ))}
      </div>
      <div className={c.line}>
        <label>
          판별 최대 오차 ±{" "}
          <input
            className={c.digit}
            aria-label="각 판의 최대 오차 pC"
            type="text"
            inputMode="decimal"
            aria-invalid={!(e >= 0)}
            value={error}
            onChange={(ev) => setError(ev.target.value)}
          />{" "}
          pC
        </label>
        <button className={s.chip} onClick={() => renew(which)}>
          기록 복원
        </button>
        <button
          className={s.chip}
          onClick={() => {
            setData(data.map((r) => r.map(() => "")));
            custom(true);
          }}
        >
          빈칸으로 시작
        </button>
      </div>
      {manual ? (
        <p className={s.status}>
          직접 입력한 값으로 계산합니다. 숨긴 위치에는 앞서 입력했던 값이 남습니다. 새 실험은 모든 칸을 비운
          뒤 시작하세요.
        </p>
      ) : (
        <p className={s.quiet}>계산으로 만든 기록입니다. {label[source.name]}</p>
      )}
      <div className={s.panes}>
        <Choice
          name="판 위치 보정"
          value={opt.shift === null ? "*" : String(opt.shift)}
          options={{ "0": "중앙 정렬", "-0.2": "−0.2 mm", "0.2": "+0.2 mm", "*": "세 위치 모두" }}
          onChange={(v) => update({ shift: v === "*" ? null : Number(v) })}
        />
        <Choice
          name="첫 유리 자국의 부호"
          value={String(opt.sign)}
          options={{ "1": "음전하", "-1": "양전하" }}
          onChange={(v) => update({ sign: v === "1" ? 1 : -1 })}
        />
      </div>
      <details>
        <summary>독립 시험으로 저항을 알고 있을 때</summary>
        <div className={s.panes}>
          <Choice
            name="환산 시간"
            value={opt.t === null ? "*" : "t" + opt.t}
            options={{
              "*": "시간 11가지 모두",
              ...Object.fromEntries(times.map((t) => ["t" + t, q(t) + " ms/mm"])),
            }}
            onChange={(v) => update({ t: v === "*" ? null : Number(v.slice(1)) })}
          />
          <Choice
            name="접촉 저항"
            value={opt.edge === null ? "*" : "e" + opt.edge}
            options={{ "*": "세 경우 모두", ...Object.fromEntries(contacts.map((v, j) => ["e" + j, v])) }}
            onChange={(v) => update({ edge: v === "*" ? null : Number(v.slice(1)) })}
          />
        </div>
        <p className={s.quiet}>
          고른 시간과 접촉 저항만 시험합니다. 독립적인 근거가 없으면 모두 열어 두세요. 아래 답에 맞춰 보정값을
          고르면 위치 이탈을 찾아낼 수 없습니다.
        </p>
      </details>

      {!res ? (
        <p className={s.warn} role="alert">
          표에 남은 모든 칸에 −100000~100000 사이의 유한한 숫자를 적으세요. 오차는 0 이상입니다. 소수점은
          마침표로 적습니다.
        </p>
      ) : (
        <div aria-live="polite">
          <Metrics
            items={[
              ["기록과 맞는 계산", res.fits.length + " / " + res.n],
              ["가능한 밀도비 구간", res.ranges.length, "개"],
            ]}
          />
          {res.fits.length === 0 ? (
            <p role="alert" className={s.warn}>
              모든 판의 값을 동시에 설명한 조건이 없습니다. 정렬, 원점, 부호, 판의 폭과 바깥 경계, 측정 오차와
              모형에 없는 누설부터 확인하세요. 이 결과로 ‘대전되지 않음’을 판정할 수 없습니다.
            </p>
          ) : (
            <>
              {res.ranges.length > 0 && <Bands ranges={res.ranges} />}
              <p>
                뒤 구역의 밀도 비율{" "}
                <b className={c.band}>
                  {pieces(res.ranges, 100)}
                  {res.ranges.length ? " %" : ""}
                </b>
              </p>
              {res.zero && (
                <p className={s.warn}>
                  처음 생긴 양이 0이어도 설명됩니다. 비율은 M이 양수일 때만 의미가 있습니다.
                </p>
              )}
              {res.ranges.length > 1 && (
                <p className={s.quiet}>
                  주황색 띠 사이의 빈 곳은 현재 조건 중 어느 것도 설명하지 못합니다. 숫자는 소수 둘째 자리로
                  반올림했습니다.
                </p>
              )}
              {opt.mode === "fit" && (
                <>
                  <h3>아직 쓰지 않은 4 mm 신호 예측</h3>
                  <Grid
                    heads={["판", "4 mm에서 가능한 변화량 (pC)"]}
                    rows={names.map((k, i) => [k, pieces(res.forecast[i], 1, 3)])}
                  />
                  <p className={s.quiet}>
                    각 판에 가능한 값의 범위입니다. 세 판의 최솟값이나 최댓값이 동시에 나오는지는 모든 조건을
                    다시 풀어야 압니다. 내려받은 뒤 남은 위치로 검증하세요.
                  </p>
                  <button className={s.chip} onClick={() => update({ mode: "three" })}>
                    4 mm 기록을 열어 함께 검증
                  </button>
                </>
              )}
              <details>
                <summary>생성량, 이동 뒤 잔류량과 출발 전 전하</summary>
                <Grid
                  heads={["구분", "범위 (pC)"]}
                  rows={[
                    ["첫 구역에서 생성 M", pieces(res.m)],
                    ["뒤쪽 16 mm²당 H", pieces(res.h)],
                    ["출발 전 전체 D", pieces(res.d)],
                    ["2 mm 유리 전체", pieces(res.left)],
                    ["2 mm 첫 구역 안", pieces(res.local)],
                  ]}
                />
                <p className={s.quiet}>
                  M과 H, 두 잔류량의 부호는 처음 유리에서 관측한 부호를 양으로 셉니다. D는 실제 전기적
                  부호입니다. 잔류량에는 출발 전 전하가 금속에서 유리로 옮겨온 효과도 포함됩니다.
                </p>
              </details>
              <details>
                <summary>살아남은 조건별로 읽기 ({res.fits.length})</summary>
                <Grid
                  heads={["환산 시간 ms/mm", "접촉 저항 환산 길이", "판 이동 mm", "첫 생성량 pC", "밀도비 %"]}
                  rows={res.fits.map((r) => [
                    r.time,
                    contacts[r.edge],
                    r.dx,
                    interval(r.m),
                    r.f ? interval(r.f, 100) : "정의 안 됨",
                  ])}
                />
              </details>
            </>
          )}
          <div className={c.line}>
            <button
              className={s.chip}
              onClick={() => saveText("three-pads-" + opt.mode + ".csv", exportFit(res, values, e, opt))}
            >
              사용한 값과 판정 CSV 저장
            </button>
          </div>
          {!manual && (
            <details>
              <summary>이 연습 기록의 정답</summary>
              <p>
                첫 구역에서 {source.truth[0]} pC, 뒤쪽 16 mm²당 {source.truth[1]} pC를 유리에 음전하 기준으로
                남겼습니다. 출발 전에는 {source.truth[2]} pC입니다.{" "}
                {source.truth[0]
                  ? "실제 밀도비는 " + q((100 * source.truth[1]) / source.truth[0]) + "%입니다."
                  : "실제 밀도비를 정의할 수 없습니다."}
              </p>
              <p>
                환산 시간 {q(source.t, 4)} ms/mm, 접촉 저항 환산 길이 {contacts[source.edge]}, 판 위치{" "}
                {q(source.shift)} mm입니다.{" "}
                {source.group === "moving"
                  ? "기준 격자를 사용했습니다."
                  : "이 연습 데이터의 조건은 역산에 쓰는 기준표에 없습니다."}
              </p>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
