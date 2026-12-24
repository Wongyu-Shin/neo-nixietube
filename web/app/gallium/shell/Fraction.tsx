"use client";
import { useState } from "react";
import { Metrics, Range } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import { f, warm, cool, pale } from "../tilt/Chart";
import { ratios, select, envelope, threshold, retest } from "./retention";
import { testWindow } from "./tolerance";
import s from "./shell.module.css";
const signed = (r: number, n = 2) => (r > 0 ? "+" + f(r, n) : f(r, n));
function menu(label: string, a: number[], v: number, onChange: (v: number) => void) {
  return (
    <label>
      {label}
      <select aria-label={label} value={v} onChange={(e) => onChange(+e.target.value)}>
        {a.map((x) => (
          <option key={x} value={x}>
            {x}
          </option>
        ))}
      </select>
    </label>
  );
}
export default function Fraction() {
  const [q, charge] = useState(90),
    [sd, width] = useState(1.25),
    [er, glass] = useState(4.6),
    [pf, cap] = useState(400),
    [k, stiff] = useState(0),
    [j, mark] = useState(ratios.indexOf(-0.4));
  const rows = select(q, er, sd, pf * 0.001, k);
  const { raw: r, state: a, cap: critical } = rows[j];
  const b = envelope(r.ratio, pf * 0.001, k);
  const max = Math.max(
    500,
    ...rows.flatMap(({ state: x }) => (x?.usable ? [Math.abs(x.open), Math.abs(x.tied)] : [])),
  );
  const y = (v: number) => 200 - (v * 147) / max;
  const x = (v: number) => 104 + 207 * (v + 1.5);
  const eq = (value: number) => signed(value, 2) + " · " + signed(q * value, 1) + " pC";
  return (
    <div className={s.card} data-shell="retention">
      <div className={s.top}>
        <span>유리에 남은 전하 ÷ 방울 전하</span>
        <span>유리 145 µm · 틈 49 µm</span>
      </div>
      <div className={s.panel}>
        <div className={s.grid}>
          {menu("방울 전하 (pC)", [40, 80, 90, 100], q, charge)}
          {menu("벽 자국 폭 (mm)", [1.15, 1.25, 1.35], sd, width)}
          {menu("유리의 상대 유전율", [4.6, 6.7], er, glass)}
          <Range
            name="벽 전하 비"
            min={0}
            max={ratios.length - 1}
            value={j}
            onChange={mark}
            format={(n) => eq(ratios[n])}
          />
          <Range name="바깥 용량" min={0} max={800} step={1} value={pf} onChange={cap} unit="fF" />
          <Range name="가로 받침" min={0} max={1800} value={k} onChange={stiff} unit="µN/m" />
        </div>
        <div className="picks">
          {[-1, -0.6, -0.4, 0].map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={t === r.ratio}
              onClick={() => mark(ratios.indexOf(t))}
            >
              {t === 0 ? "벽 전하 0" : "반대 " + f(-t * 100, 0) + "%"}
            </button>
          ))}
        </div>
        <svg
          viewBox="0 0 656 409"
          role="img"
          aria-label={
            "벽 전하 비를 바꿀 때 연결과 분리 가로 강성. " + (a?.flip ? "현재 부호가 다름" : "현재 반전 보류")
          }
        >
          <text x="2" y="23" fontSize="18" fill={pale}>
            가로 강성 · µN/m
          </text>
          <text x="302" y="23" fontSize="18" fill={cool}>
            ● 분리
          </text>
          <text x="415" y="23" fontSize="18" fill={warm}>
            ■ 연결
          </text>
          <rect x={x(r.ratio) - 5} y="42" width="10" height="313" fill="#485560" rx="4" />
          {[max, 0, -max].map((v) => (
            <g key={v}>
              <path
                d={"M91 " + y(v) + "H637"}
                stroke={v === 0 ? pale : "#475460"}
                strokeDasharray={v === 0 ? "6 3" : undefined}
              />
              <text x="79" y={y(v) + 6} textAnchor="end" fill="#cadae2" fontSize="17">
                {signed(v, 0)}
              </text>
            </g>
          ))}
          {rows.map(({ raw: { ratio: t }, state: z }) => {
            const X = x(t);
            if (!z?.usable)
              return (
                <text key={t} x={X} y="210" textAnchor="middle" fill="#fdab79" fontSize="27">
                  ×
                </text>
              );
            return (
              <g key={t}>
                <path
                  d={"M" + X + " " + y(z.tied) + "V" + y(z.open)}
                  stroke={z.flip ? "#b1efe4" : "#697480"}
                  strokeWidth={t === r.ratio ? 3 : 1.5}
                />
                <rect x={X - 4} y={y(z.tied) - 4} width="8" height="8" fill={warm} />
                <circle cx={X} cy={y(z.open)} r={t === r.ratio ? 6 : 4} fill={cool} />
              </g>
            );
          })}
          {[-1.5, -1, -0.5, 0, 0.5, 1].map((v) => (
            <text key={v} y={378} x={x(v)} textAnchor="middle" fontSize="17" fill="#d7e3e8">
              {signed(v, 1)}
            </text>
          ))}
          <text x="365" y="405" textAnchor="middle" fontSize="18" fill={pale}>
            유리 쪽 전하 비
          </text>
        </svg>
        <p className={s.tip}>
          위는 중심으로 돌아오는 힘, 아래는 멀어지는 힘입니다. 세로선이 0을 가로지르면 방향이 바뀝니다. ×는
          틈이나 표면의 복원력이 부족하거나 평형을 찾지 못해 제외한 경우입니다. 음수는 반대 부호, 양수는 같은
          부호를 뜻합니다.
        </p>
        <Metrics
          items={[
            ["유리 전하", signed(q * r.ratio, 1), "pC"],
            ["이동당 전하 Γ", r.g == null ? "—" : f(r.g), "pC/mm"],
            ["연결 강성", a ? signed(a.tied) : "—", "µN/m"],
            ["분리 강성", a ? signed(a.open) : "—", "µN/m"],
            ["남은 틈", a ? f(a.room) : "—", "µm"],
            [
              "반전 용량 경계",
              critical === null ? "없음" : f(critical * 1000, 1),
              critical === null ? "" : "fF",
            ],
          ]}
        />
        <p className={s.emph} data-issue={a?.flip ? "no" : "yes"}>
          {!a
            ? "평형을 찾지 못했습니다."
            : !a.usable
              ? "틈과 표면 기준을 먼저 확인하세요."
              : a.flip
                ? "36차에서 방향이 바뀝니다."
                : a.tied >= 0
                  ? "연결해도 중심에서 밀려나지 않습니다."
                  : "분리해도 중심으로 돌아오지 않습니다."}{" "}
          {critical !== null && "방향을 바꾸려면 바깥 용량이 경계보다 작아야 합니다."}{" "}
          {a?.usable &&
            Math.abs(a.margin) < 10 &&
            "부호 여유가 10 µN/m보다 작습니다. 더 촘촘한 계산과 비교하세요."}
        </p>
        <p className={s.tip}>
          지금의 전하 비, 용량과 받침에서 방울 전하 80·90·100 pC, 폭 세 가지, 유전율 두 가지를 모두 비교하면{" "}
          {b.pass} / 18개가 통과합니다. 40 pC는 개별 비교에만 들어갑니다.
        </p>
        <details>
          <summary>선택한 유리와 방울의 열일곱 조건</summary>
          <Grid
            heads={["비", "연결", "분리", "경계 fF", "판정"]}
            rows={rows.map(({ raw: t, state: v, cap: c }) => [
              signed(t.ratio),
              v ? f(v.tied, 1) : "—",
              v ? f(v.open, 1) : "—",
              c === null ? "—" : f(c * 1000, 1),
              v?.flip ? "반전" : v?.usable ? "같은 쪽" : "제외",
            ])}
          />
        </details>
      </div>
    </div>
  );
}
const edges = ratios.filter((v) => v >= -1 && v <= 0);
export function Pooled() {
  const [pf, cap] = useState(400),
    [k, set] = useState(0),
    [i, move] = useState(edges.length - 1);
  const pick = edges[i],
    a = envelope(pick, pf * 0.001, k, true),
    limit = threshold(pick, k);
  const options = [400, 300, 200, 160, 100];
  const hold = testWindow(retest, pf * 0.001, k);
  const preview = (c: number) => envelope(pick, c * 0.001, k, true);
  return (
    <div className={s.card} data-shell="pooled">
      <div className={s.top}>
        <span>같은 받침을 계속 쓰는 조건</span>
        <span>80~100 pC · 36차</span>
      </div>
      <div className={s.panel}>
        <Range
          name="가장 적게 남은 반대 전하"
          min={0}
          max={edges.length - 1}
          value={i}
          onChange={move}
          format={(v) => f(-100 * edges[v], 0) + "% ~ 100%"}
        />
        <div className="picks">
          {options.map((t) => (
            <button type="button" key={t} aria-pressed={pf === t} onClick={() => cap(t)}>
              {t} fF
            </button>
          ))}
        </div>
        <Range name="가로 강성 설정" min={0} max={700} value={k} unit="µN/m" onChange={set} />
        <div className="picks">
          <button
            type="button"
            disabled={!a.possible || a.best === null}
            onClick={() => set(Math.round(a.best!))}
          >
            여유가 가장 큰 정수로
          </button>
          <button type="button" onClick={() => set(0)}>
            받침 강성 0
          </button>
        </div>
        <Metrics
          items={[
            ["통과", a.pass + " / " + a.data.length],
            ["가장 작은 여유", a.weakest == null ? "—" : f(a.weakest, 1), "µN/m"],
            [
              "현재 받침의 용량 경계",
              limit === null ? "없음" : f(limit * 1000, 1),
              limit === null ? "" : "fF",
            ],
          ]}
        />
        <p className={s.emph} data-issue={a.pass === a.data.length ? "no" : "yes"}>
          {a.possible && a.low !== null && a.high !== null
            ? "공통 범위는 " +
              (a.low >= 0 ? f(a.low, 2) + " 초과" : "0 이상") +
              ", " +
              f(a.high, 2) +
              " µN/m 미만입니다."
            : "여기서 모든 조건을 통과할 가로 받침 강성은 없습니다."}
        </p>
        <Grid
          heads={["fF", "현재 통과", "추천 µN/m", "최선의 여유 µN/m"]}
          rows={options.map((t) => {
            const b = preview(t);
            return [
              t,
              b.pass,
              b.possible && b.best !== null ? f(b.best, 1) : "없음",
              b.reserve === null ? "—" : f(b.reserve, 1),
            ];
          })}
        />
        <p className={s.tip}>
          각 표본에서 부호가 뒤집히는 구간을 겹칩니다. 공통 구간이 있다면 두 끝까지의 작은 거리를 최대로
          만드는 중앙값을 권합니다. 계산한 중앙이 음수이면 0으로 제한합니다. 여유가 음수이면 모든 경우에
          통하는 구간이 없습니다.
        </p>
        <p className={s.tip}>
          별도로 반대 전하를 100%에 두고 두께와 틈 등도 바꾼 검산에서는 같은 용량과 받침에서 {hold.pass} /
          96개가 통과합니다. {96 - hold.valid}개는 부호를 보기 전에 제외됩니다.
        </p>
      </div>
    </div>
  );
}
