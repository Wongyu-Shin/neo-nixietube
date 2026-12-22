"use client";
import { Fragment, useState } from "react";
import { Choice, Metrics, Range } from "../../study/Controls";
import s from "../../study/study.module.css";
import css from "./chain.module.css";
import data from "../feedback.json";
import matrices from "../matrices.json";
import {
  labels,
  multipliers,
  patterns,
  releases,
  probability,
  propagate,
  start,
  total,
  percent,
} from "./chain";
const selected = data.rows.filter((c) => c.group === "late");
const rowLabel = ["중심", "중간", "가장자리"];
const short = (v: number) =>
  v === 0
    ? "0"
    : v < 0.001
      ? "<.001"
      : v > 100
        ? v.toFixed(0)
        : v > 9
          ? v.toFixed(1)
          : v.toFixed(3).replace(/^0/, "");
const number = (v: number) => (v === 0 ? "0" : v >= 10000 || v < 0.001 ? v.toExponential(2) : v.toFixed(3));
export function Chain() {
  const [key, choose] = useState("clear"),
    [step, set] = useState(2),
    [release, change] = useState(1),
    [origin, point] = useState(-1),
    [time, move] = useState(1);
  const index = 3 * step + patterns.findIndex((p) => p === key);
  const selectedRow = selected[index];
  const row = matrices[index];
  const r = releases[release],
    seed = start(row.seeds, origin);
  const path = propagate(row.matrix, seed, r, 6);
  const p = probability(row.survive[release], seed);
  const next = path[time];
  const peak = Math.max(...next);
  const fraction = selectedRow.rho * r;
  return (
    <div className={s.plot}>
      <div className={s.panes}>
        <Choice
          name="금속이 남은 면적"
          value={key}
          onChange={choose}
          options={Object.fromEntries(patterns.map((p, i) => [p, labels[i]]))}
        />
        <Choice
          name="자국의 전하 밀도"
          value={String(step)}
          onChange={(v) => set(+v)}
          options={Object.fromEntries(
            multipliers.map((m, i) => [
              i,
              `${m.toFixed(2)}배 · ${selected[i * 3 + (index % 3)].density!.toFixed(2)} µC/m²`,
            ]),
          )}
        />
      </div>
      <div className="picks" aria-label="2차 방출 가정">
        {releases.map((v, i) => (
          <button key={v} onClick={() => change(i)} aria-pressed={i === release}>
            γ = {v.toFixed(2)}
          </button>
        ))}
      </div>
      <Metrics
        items={[
          ["남은 전하", selectedRow.pC!.toFixed(1), "pC"],
          ["장기 세대 배율", fraction.toFixed(3), "배"],
          ["6세대 도달 확률", percent(p.at(-1)!)],
        ]}
      />
      <p className={s.quiet}>
        전기장이 계속 유지된다는 가정에서 평균 개수는 세대가 거듭되면 {fraction > 1 ? "증가하는" : "감소하는"}{" "}
        쪽입니다. 방출의 우연성과 표면으로의 회수 때문에 한 번 시작한 전자 집단이 중간에 사라질 수 있습니다.
      </p>
      <h3>첫 전자 하나를 어디서 내보낼까요?</h3>
      <p className={s.quiet}>
        칸을 누르면 그곳에서 시작합니다. 칸의 숫자는 선택한 세대에 그 구역에서 나올 것으로 기대하는 전자
        수입니다. 한 번에 전자의 일부가 나오는 뜻은 아닙니다.
      </p>
      <div className={css.inside}>
        <div className={css.axis}>
          <span>먼 쪽</span>
          <i />
          방울이 움직인 방향 →<i />
          <span>금속 쪽</span>
        </div>
        <div className={css.map}>
          {rowLabel.map((label, i) => (
            <Fragment key={i}>
              <span>{label}</span>
              {next.slice(5 * i, 5 * i + 5).map((v, j) => {
                const k = 5 * i + j;
                const a = peak ? Math.sqrt(v / peak) : 0;
                return (
                  <button
                    key={k}
                    aria-label={label + " " + (j + 1) + "열 시작, " + number(v) + "개"}
                    title={number(v)}
                    aria-pressed={k === origin}
                    style={{ background: `rgb(${25 + a * 146},${34 + a * 37},${45 - a * 28})` }}
                    onClick={() => point(k)}
                  >
                    {short(v)}
                  </button>
                );
              })}
            </Fragment>
          ))}
        </div>
        <div className={css.axis}>
          <span>출발 위치</span>
          <span>
            {origin === -1
              ? "노출 면적 전체에서 무작위"
              : rowLabel[Math.floor(origin / 5)] + " · " + ((origin % 5) + 1) + "열"}
          </span>
        </div>
        <div className="picks">
          <button aria-pressed={origin === -1} onClick={() => point(-1)}>
            전체에서 무작위
          </button>
          <button aria-pressed={origin === 2} onClick={() => point(2)}>
            중심 3열
          </button>
        </div>
      </div>
      <Range
        name="살펴볼 세대"
        value={time}
        min={0}
        max={6}
        onChange={move}
        format={(x) => (x ? x + "세대" : "첫 전자")}
      />
      <Metrics
        items={[
          ["전자 수의 평균", number(total(next)), "개"],
          ["1개 이상 남을 확률", percent(time ? p[time - 1] : 1)],
        ]}
      />
      <div className={css.grid} aria-label="첫 전자 한 개가 각 세대에 도달할 확률">
        {[1, ...p].map((v, i) => (
          <Fragment key={i}>
            <b>{i === 0 ? "시작" : i + "세대"}</b>
            <i style={{ width: percent(v), background: i === time ? "#ff975f" : undefined }} />
            <span>{percent(v)}</span>
          </Fragment>
        ))}
      </div>
      <p className={s.quiet}>
        첫 세대에서 시작 전자 1개당 네온의 3p 준위가 직접 들뜬 횟수는 평균{" "}
        {total(row.light.map((v, i) => v * seed[i])).toFixed(2)}회입니다. 양이온이 돌아오기 전에 이미 빛을 낼
        수 있습니다. 색의 농도는 각 지도의 최댓값에 맞춰 다시 정하고, 확률 막대는 항상 100% 기준입니다.
      </p>
    </div>
  );
}

export function Sweep() {
  const [g, set] = useState(0.03),
    [key, change] = useState("clear");
  const cases = selected.filter((v) => v.key === key);
  const next = cases.find((x) => x.rho * g >= 1);
  return (
    <div className={s.plot}>
      <div className={s.panes}>
        <Choice
          name="노출 상태"
          value={key}
          onChange={change}
          options={Object.fromEntries(patterns.map((p, i) => [p, labels[i]]))}
        />
        <Range
          name="2차 방출 계수 γ"
          min={0}
          max={0.2}
          step={0.001}
          value={g}
          format={(x) => x.toFixed(3)}
          onChange={set}
        />
      </div>
      <p className={s.status}>
        {next
          ? `네 번의 계산 중 장기 배율이 처음 1 이상인 점은 ${next.density!.toFixed(2)} µC/m²입니다.`
          : "네 점 모두 평균 세대 배율이 1에 미치지 않습니다."}{" "}
        첫 열은 기존 기준량의 배수입니다. 첫 기준량을 정할 때의 γ는 0.03으로 고정합니다.
      </p>
      <div className={css.grid} aria-label="장기 배율과 기준선">
        {cases.map((v, i) => {
          const scale = Math.max(1.2, cases[3].rho * g * 1.05);
          return (
            <Fragment key={v.id}>
              <b>{multipliers[i].toFixed(2)}</b>
              <div style={{ position: "relative", background: "#22282c" }}>
                <i
                  style={{
                    display: "block",
                    width: (100 * g * v.rho) / scale + "%",
                    background: v.rho * g >= 1 ? "#ff9156" : "#8fccd6",
                  }}
                />
                <div
                  style={{
                    position: "absolute",
                    top: -3,
                    bottom: -3,
                    width: 1,
                    background: "#fff",
                    left: 100 / scale + "%",
                  }}
                />
              </div>
              <span>{(v.rho * g).toFixed(2)}</span>
            </Fragment>
          );
        })}
      </div>
      <p className={s.quiet}>
        흰 세로선은 1배 기준입니다. 네 지점 사이의 값은 실험이나 추가 계산 없이 채우지 않았습니다.
      </p>
    </div>
  );
}
