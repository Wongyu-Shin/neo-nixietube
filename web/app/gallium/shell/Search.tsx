"use client";
import { useState, Fragment, useMemo } from "react";
import { Range, Metrics, saveText } from "../../study/Controls";
import { Switch, f } from "../tilt/Chart";
import { summary, baseline, thickness, gaps, slots, radii, csv, type Criteria, type Cell } from "./screen";
import s from "./shell.module.css";
const id = (t: number, h: number, r: number, d: number) =>
  ((thickness.indexOf(t) * gaps.length + gaps.indexOf(h)) * radii.length + radii.indexOf(r)) * slots.length +
  slots.indexOf(d);
const state = (a: Cell["result"]) => (!a ? "none" : !a.valid ? "no" : a.pass ? "yes" : "weak");
const label = (a: Cell["result"]) =>
  !a ? "해를 찾지 못함" : !a.valid ? "틈 또는 복원력 미달" : a.pass ? "조건 통과" : "강성 변화 미달";
function Cross({ r, d, h, t }: Cell) {
  const axis = 2.362578732,
    a = 1.076;
  const outer = axis + a + h + t,
    scale = 92,
    y = 232 - outer * scale;
  function arc(from: number, to: number, rad = outer) {
    const point = (p: number) =>
      f(320 + scale * rad * Math.sin(p), 3) + " " + f(y + scale * rad * Math.cos(p), 3);
    return (
      "M" +
      point(from) +
      " A" +
      f(rad * scale, 3) +
      " " +
      f(rad * scale, 3) +
      " 0 " +
      (to - from > Math.PI ? 1 : 0) +
      " 0 " +
      point(to)
    );
  }
  const left = d / 2 / outer,
    right = (2 * r + d / 2) / outer;
  return (
    <svg
      viewBox="0 0 640 270"
      role="img"
      aria-label={"반지름 " + r + " mm인 두 금속판이 아래 중앙에서 " + d + " mm 떨어져 있습니다."}
    >
      <clipPath id="windowCut">
        <rect x="0" y="0" width="640" height="270" rx="8" />
      </clipPath>
      <g clipPath="url(#windowCut)">
        <circle
          cx={320}
          cy={f(y + scale * axis, 3)}
          r={scale * a}
          fill="#32495b"
          stroke="#b4cbdf"
          strokeWidth="2"
        />
        <text x="320" y={f(y + scale * axis + 6, 3)} textAnchor="middle" fontSize="18" fill="#e5f2ff">
          +100 pC
        </text>
        <path d={arc(-1.9, 1.9, outer - t / 2)} fill="none" stroke="#61989c" strokeWidth={scale * t} />
        <path d={arc(-1.9, 1.9, outer - t)} fill="none" stroke="#99d8d3" strokeWidth="1.4" />
        <path
          d={arc(left, right, outer + 0.022) + arc(-right, -left, outer + 0.022)}
          fill="none"
          stroke="#f6b67f"
          strokeWidth="5.6"
        />
        <path d="M320 215V254" stroke="#eaf2e9" strokeDasharray="3 5" />
        <text x="320" y="268" textAnchor="middle" fill="#fbd1b0" fontSize="17">
          {f(d, 2)} mm
        </text>
        <path d="M28 244h92m-92 -6v12m92 -12v12" stroke="#92a5b4" fill="none" />
        <text x="74" y="232" textAnchor="middle" fill="#9fb4c4" fontSize="17">
          1 mm
        </text>
      </g>
    </svg>
  );
}
export default function Search() {
  const [i, pick] = useState(46),
    [rule, edit] = useState<Criteria>(baseline),
    [level, mesh] = useState<"fine" | "first">("fine");
  const fine = level === "fine";
  const data = useMemo(() => summary(rule, fine), [rule, fine]);
  const { cells, best } = data,
    cur = cells[i],
    { t, h, r, d, result: a } = cur;
  const change = (k: keyof Criteria) => (v: number) => edit((x) => ({ ...x, [k]: v }));
  return (
    <div className={s.card} data-shell="search">
      <div className={s.top}>
        <span>곡면 설계 768가지</span>
        <span>방울 +100 pC · 유리 −100 pC · σ 1.25 mm</span>
      </div>
      <div className={s.panel}>
        <Switch
          name="계산 해상도"
          options={{ fine: "정밀 · 60차", first: "초기 · 14차" }}
          value={level}
          change={mesh}
        />
        <div className={s.grid}>
          <Range
            name="추가 전기용량"
            unit="fF"
            min={0}
            max={500}
            value={rule.extra}
            onChange={change("extra")}
          />
          <Range
            name="필요한 강성 변화"
            unit="%"
            min={0.5}
            max={20}
            step={0.5}
            value={rule.goal}
            onChange={change("goal")}
          />
          <Range name="남길 틈" unit="µm" min={10} max={60} value={rule.room} onChange={change("room")} />
          <Range
            name="최소 표면 복원력 비율"
            min={0.1}
            max={0.95}
            step={0.05}
            value={rule.minimum}
            onChange={change("minimum")}
          />
        </div>
        <Metrics
          items={[
            ["해를 찾음", data.ok.length],
            ["틈과 복원력 통과", data.valid.length],
            ["모두 통과", data.pass.length],
            ["앞 두 조건 중 최고", best ? f(best.result!.ratio) : "—", "%"],
          ]}
        />
        <div className={s.row}>
          {[0, 10, 20, 30, 300].map((z) => (
            <button key={z} aria-pressed={rule.extra === z} onClick={() => change("extra")(z)}>
              {z} fF
            </button>
          ))}
          <button
            onClick={() => {
              edit(baseline);
              mesh("fine");
              pick(46);
            }}
          >
            처음으로
          </button>
          <button disabled={!best} onClick={() => pick(best!.i)}>
            가장 큰 변화 보기
          </button>
        </div>
        <p className={s.tip}>
          위 집계는 전체에서 고릅니다. 아래에는 같은 두께와 초기 틈을 가진 32개를 보여줍니다. 숫자는 기준과
          비교한 강성 변화율입니다.
        </p>
        <div className={s.grid}>
          {(
            [
              ["유리 두께", thickness, t, (x: number) => pick(id(x, h, r, d))],
              ["처음 틈", gaps, h, (x: number) => pick(id(t, x, r, d))],
            ] as const
          ).map(([k, list, selected, set]) => (
            <label key={k}>
              {k}
              <select aria-label={k} value={selected} onChange={(e) => set(+e.target.value)}>
                {list.map((n) => (
                  <option value={n} key={n}>
                    {n * 1000} µm
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className={s.head}>
          반지름 ↓　원판 사이 →<small>mm　·　수치 %</small>
        </div>
        <div className={s.matrix} role="group" aria-label="전극 크기와 간격">
          <span>R / d</span>
          {slots.map((z) => (
            <span key={z}>{f(z)}</span>
          ))}
          {radii.map((v) => (
            <Fragment key={v}>
              <span>{f(v)}</span>
              {slots.map((u) => {
                const j = id(t, h, v, u),
                  c = cells[j],
                  m = c.result;
                return (
                  <button
                    key={j}
                    aria-label={"반지름 " + v + " 간격 " + u + " · " + label(m)}
                    data-state={state(m)}
                    aria-pressed={j === i}
                    onClick={() => pick(j)}
                  >
                    {m ? f(m.ratio, 1) : "—"}
                  </button>
                );
              })}
            </Fragment>
          ))}
        </div>
        <div className={s.legend}>
          <span style={{ color: "#8ae3d1" }}>청록　통과</span>
          <span style={{ color: "#f6b67f" }}>갈색　틈·복원력 미달</span>
          <span style={{ color: "#aecfea" }}>남색　변화율 미달</span> — 미수렴
        </div>
        <div className={s.head}>
          #{i}　R {f(r)} mm · d {f(d)} mm <small>{label(a)}</small>
        </div>
        <Cross {...cur} />
        <p className={s.tip}>
          처음의 구형 단면과 두 전극의 호 길이를 같은 축척으로 그렸습니다. 그림 밖으로 넘어간 부분과 전극
          두께는 생략했고 금속판은 주황 선으로 강조했습니다.
        </p>
        {a ? (
          <>
            <Metrics
              items={[
                ["변화율", f(a.ratio, 3), "%"],
                ["남은 틈", f(a.room, 3), "µm"],
                ["좌우 대칭 복원력", f(a.e, 3)],
                ["좌우 반대 복원력", f(a.odd, 3)],
                ["전기용량", f(a.cap * 1000, 2), "fF"],
                ["전하 변화율 Γ", f(a.g), "pC/mm"],
              ]}
            />
            <p className={s.emph} data-issue={a.pass ? "no" : "yes"}>
              {!a.valid
                ? "틈 또는 복원력 조건에서 먼저 탈락합니다. "
                : a.pass
                  ? "세 조건을 함께 만족합니다. "
                  : "강성 변화가 목표에 닿지 않습니다. "}
              {a.limit < 0
                ? "추가 용량을 없애도 이 목표에 도달하지 못합니다."
                : "변화율만 본다면 추가 용량의 상한은 " + f(a.limit, 2) + " fF입니다."}
            </p>
          </>
        ) : (
          <p className={s.emph} data-issue="yes">
            이 해상도에서 초기 구형으로 출발해 평형을 찾지 못했습니다. 낮은 전하에서부터 모양을 이어 가는
            계산을 아래에서 따로 확인합니다.
          </p>
        )}
        <div className={s.row} style={{ marginTop: 14 }}>
          {[45, 49, 23, 54, 81].map((j) => (
            <button aria-pressed={i === j} key={j} onClick={() => pick(j)}>
              #{j}
            </button>
          ))}
          <button onClick={() => saveText("shell-search.csv", csv(rule, fine))}>768개 판정 저장</button>
        </div>
      </div>
    </div>
  );
}
