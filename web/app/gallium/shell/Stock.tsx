"use client";
import { useState } from "react";
import Link from "next/link";
import { Grid } from "../../lab/ui";
import { Metrics, Range } from "../../study/Controls";
import { Switch, f, cool, warm } from "../tilt/Chart";
import { materialCases, choices, testWindow, type SetName } from "./tolerance";
import s from "./shell.module.css";
const mode = { stock: "유리 10종", spread: "자국 폭도 변경", detail: "48 µm 재검산" };
export default function Stock() {
  const [kind, view] = useState<SetName>("stock"),
    [q, charge] = useState(100),
    [h, gap] = useState(0.048),
    [pf, cap] = useState(400),
    [k, stiff] = useState(0);
  function swap(name: SetName) {
    const { gaps, charges } = choices(name);
    if (!gaps.includes(h)) gap(0.048);
    if (!charges.includes(q)) charge(100);
    view(name);
  }
  const { gaps, charges } = choices(kind);
  const samples = materialCases[kind].filter((t) => t.gap === h && t.q === q);
  const { data, solved, valid, pass, low, high, weakest, possible, complete } = testWindow(
    samples,
    pf * 0.001,
    k,
  );
  const span = Math.max(
    1000,
    k + 100,
    ...data.flatMap((t) => (t.state ? [Math.abs(t.state.lower), Math.abs(t.state.upper)] : [])),
  );
  const x = (v: number) => 368 + (v * 243) / span;
  const height = data.length * 31 + 96;
  return (
    <div className={s.card} data-shell="stock">
      <div className={s.top}>
        <span>유리와 지지대 한꺼번에 비교</span>
        <span>{samples[0].order}차 · 평판</span>
      </div>
      <div className={s.panel}>
        <Switch name="유리 후보" options={mode} value={kind} change={swap} />
        <div className={s.grid}>
          <label>
            처음 틈
            <select
              aria-label="비교할 틈"
              value={h}
              onChange={(e) => gap(+e.target.value)}
              disabled={gaps.length < 2}
            >
              {gaps.map((v) => (
                <option key={v} value={v}>
                  {v * 1000} µm
                </option>
              ))}
            </select>
          </label>
          <label>
            방울 전하
            <select aria-label="비교할 전하" value={q} onChange={(e) => charge(+e.target.value)}>
              {charges.map((v) => (
                <option key={v} value={v}>
                  {v} pC
                </option>
              ))}
            </select>
          </label>
          <Range name="전극 바깥 용량" min={0} max={1000} step={5} unit="fF" value={pf} onChange={cap} />
          <Range name="기계 가로 강성" min={0} max={1500} step={5} unit="µN/m" value={k} onChange={stiff} />
        </div>
        <Metrics
          items={[
            ["평형을 찾음", solved + " / " + data.length],
            ["틈과 표면 통과", valid],
            ["방향까지 반전", pass],
            ["가장 작은 부호 여유", weakest === null ? "—" : f(weakest, 1), weakest === null ? "" : "µN/m"],
          ]}
        />
        <p className={s.emph} data-issue={pass === data.length ? "no" : "yes"}>
          {possible && low !== null && high !== null
            ? "모든 표본에서 반전하려면 받침 강성은 " +
              (low < 0 ? "0 이상" : f(low, 2) + " 초과") +
              ", " +
              f(high, 2) +
              " µN/m 미만이어야 합니다."
            : complete
              ? "같은 양의 받침 강성으로 모든 표본의 방향을 뒤집을 수 없습니다."
              : "평형, 남은 틈 또는 복원력 조건에서 탈락한 표본이 있어 전부 통과하는 설정이 없습니다."}
        </p>
        <p className={s.tip}>
          왼쪽 숫자는 상대 유전율과 두께(µm){kind === "spread" ? "와 σ(mm)" : ""}입니다. 막대 안에서만 힘의
          방향이 바뀝니다. 점선은 지금의 받침 강성입니다. 음수 영역은 중심을 밀어내는 지지대가 필요하므로
          선택에서 뺐습니다.
        </p>
        <svg
          viewBox={"0 0 640 " + height}
          role="img"
          aria-label={"방향이 바뀌는 기계 강성 구간. " + data.length + "개 중 " + pass + "개 통과"}
          style={{ maxHeight: "none" }}
        >
          <rect x={x(0)} y="21" width={x(span) - x(0)} height={height - 66} rx="5" fill="#253544" />
          {data.map(({ raw: r, state: a }, i) => {
            const y = 40 + 31 * i;
            return (
              <g key={i}>
                <text x="0" y={y + 5} fontSize={kind === "spread" ? 14 : 17} fill="#d4e5ea">
                  {f(r.glass, 1) + " / " + f(r.t * 1000, 0) + (kind === "spread" ? " / " + f(r.sd) : "")}
                </text>
                {a?.usable ? (
                  <rect
                    x={x(a.lower)}
                    y={y - 5}
                    height="10"
                    width={Math.max(x(a.upper) - x(a.lower), 1)}
                    rx="4"
                    fill={a.flip ? cool : warm}
                  />
                ) : (
                  <text x="146" y={y + 6} fontSize={17} fill="#e9b68c">
                    {a ? "틈·복원력 미달" : "미수렴"}
                  </text>
                )}
              </g>
            );
          })}
          <path
            d={"M" + x(k) + " 14 V" + (height - 43)}
            stroke="#fff9cc"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
          <text x="128" y={height - 12} fontSize={18} fill="#cfdee5">
            −{f(span, 0)}
          </text>
          <text x={x(0)} y={height - 12} textAnchor="middle" fontSize={18} fill="#cfdee5">
            0
          </text>
          <text x={x(span)} textAnchor="end" y={height - 12} fontSize={18} fill="#cfdee5">
            +{f(span, 0)} µN/m
          </text>
        </svg>
        <div className={s.legend}>
          <span style={{ color: cool }}>청록　현재 통과</span>
          <span style={{ color: warm }}>주황　점선이 구간 밖</span>아주 짧은 막대는 한 눈금으로 표시
        </div>
        <details>
          <summary>조건별 틈과 강성 수치 보기</summary>
          <Grid
            heads={["유전율", "µm", "σ mm", "남은 µm", "단락 µN/m", "분리 µN/m"]}
            rows={data.map(({ raw: r, state: a }) => [
              r.glass,
              f(r.t * 1000, 0),
              r.sd,
              a ? f(a.room) : "—",
              a ? f(a.tied) : "—",
              a ? f(a.open) : "—",
            ])}
          />
        </details>
        <p className={s.tip}>
          각 표본에서 힘 두 개의 부호가 갈리는 동안 0에 더 가까운 쪽까지의 거리를 여유로 읽습니다. 한
          조건이라도 부호가 어긋나면 여유를 음수로 표시합니다. 표면 기준은{" "}
          <Link href="/gallium/shell/meter#inverse">기울기 판독</Link>과 같습니다.
        </p>
      </div>
    </div>
  );
}
