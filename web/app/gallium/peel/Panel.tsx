"use client";
import { useMemo, useState } from "react";
import { Grid } from "../../lab/ui";
import { Plot, Switch, cool, warm, purple, f } from "../tilt/Chart";
import data from "./electrical.json";
import family from "./joint.json";
import { series, zones, timeLabel } from "./charge";
import s from "../loupe/loupe.module.css";
import c from "./peel.module.css";
import d from "../core/slate.module.css";

const palette = [cool, warm, purple, "#e7cf88", "#d395c0"];
const pitch = (v: number) => f(v, 2);
const vents = (ed: number[], i: number) => [i ? ed[i - 1] + 0.05 : 0, ed[i] - 0.05];
function MapView({ edges, r = series.hold.radius[0] }: { edges: number[]; r?: number }) {
  return (
    <svg
      viewBox="0 0 576 284"
      className={c.figure}
      aria-label="전극의 반지름과 현재 금속 접촉면을 위에서 비교"
      role="img"
    >
      <circle cx="147" cy="143" r="127" fill="#37505e" />
      <circle cx="147" cy="143" r={60 * (edges.at(-1)! + 0.05)} fill="#0b121a" />
      {edges.map((p, i) => {
        const [a, b] = vents(edges, i);
        return (
          <g key={i}>
            <circle
              cx={147}
              cy={143}
              r={30 * (a + b)}
              fill="none"
              stroke={palette[i]}
              strokeOpacity=".84"
              strokeWidth={60 * (b - a)}
            />
            <rect x={303} y={51 + 34 * i} width="16" height="9" rx="3" fill={palette[i]} />
            <text x={332} y={62 + 34 * i}>
              {String.fromCharCode(65 + i)}　{pitch(a)} ~ {pitch(b)}
            </text>
          </g>
        );
      })}
      <text x={303} y={29}>
        전극의 안팎 반지름 · mm
      </text>
      {r > 0 && (
        <circle
          cx={147}
          cy={143}
          r={r * 60}
          fill="#131f2c33"
          stroke="white"
          strokeDasharray="4 4"
          strokeWidth={2}
        />
      )}
      <path d="M303 244h20" stroke="white" strokeWidth={2} strokeDasharray="4 4" />
      <text x={332} y={250}>
        {r === 0 ? "접촉 종료" : "접촉 반지름 " + f(r, 3)}
      </text>
    </svg>
  );
}

const goals = {
  "0": "균일 · 측정당 잡음 고정",
  "1": "균일 · 총 읽기 횟수 고정",
  "2": "두 구역 · 측정당 잡음 고정",
  "3": "두 구역 · 총 읽기 횟수 고정",
};
type Goal = keyof typeof goals;
const stopName = (j: number) => (data.holds[j].stop ? data.holds[j].stop + "번" : "정지 없음");
export function Layouts() {
  const [goal, choose] = useState<Goal>("3"),
    [n, setN] = useState(3),
    [pause, setP] = useState(-1),
    [slot, focus] = useState(0);
  const ranked = useMemo(
    () =>
      family
        .flatMap((v) => {
          if (n && v.edges.length !== n) return [];
          const options = v.score[Number(goal)];
          const j = pause < 0 ? options.indexOf(Math.max(...options)) : pause;
          return [{ ...v, j, rank: options[j] }];
        })
        .sort((a, b) => b.rank - a.rank),
    [goal, n, pause],
  );
  const selected = ranked[slot];
  const best = Math.max(...family.map((row) => Math.max(...row.score[Number(goal)])));
  const current = family.find((row) => row.edges.join() === "0.5,1.1,1.9")!;
  return (
    <div className={s.lab + " " + c.labcontrol}>
      <div className={s.head}>
        <b>전극과 정지 시점 동시 비교</b>
        <span>11,168가지</span>
      </div>
      <Switch
        name="전극과 정지의 비교 기준"
        options={goals}
        value={goal}
        change={(k) => {
          choose(k);
          focus(0);
        }}
      />
      <div className={s.two}>
        <label>
          전극 수
          <select
            value={n}
            onChange={(e) => {
              setN(+e.target.value);
              focus(0);
            }}
          >
            {[0, 2, 3, 4, 5].map((v) => (
              <option value={v} key={v}>
                {v ? v + "개" : "전체"}
              </option>
            ))}
          </select>
        </label>
        <label>
          정지 시점
          <select
            value={pause}
            onChange={(e) => {
              setP(+e.target.value);
              focus(0);
            }}
          >
            <option value={-1}>각 배열에 가장 좋은 시점</option>
            {data.holds.map((_, i) => (
              <option key={i} value={i}>
                {stopName(i)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <MapView edges={selected.edges} />
      <label>
        조건에 맞는 배열 {ranked.length}개 중 {slot + 1}위
        <input
          type="range"
          min={0}
          max={ranked.length - 1}
          step={1}
          value={slot}
          aria-label="전극 배열 순위"
          onChange={(e) => focus(+e.target.value)}
        />
      </label>
      <div className={c.metrics}>
        <div>
          <span>선택한 배열 · {stopName(selected.j)}</span>
          <b data-testid="design-gain">{f(selected.rank, 4)}</b>
        </div>
        <div>
          <span>기준 전극 · 276번</span>
          <b>{f(current.score[+goal][13], 4)}</b>
        </div>
        <div>
          <span>전체 중 최고점</span>
          <b>{f(best, 4)}</b>
        </div>
      </div>
      <div className={d.result}>
        <strong>틈의 중심 반지름 {selected.edges.map(pitch).join(" / ")} mm</strong>
        {selected.edges.length > 3 ? "세 입력으로 동시에 다룰 수 없어 추가 판독 회로가 필요합니다. " : ""}
        {+goal >= 2
          ? "안팎의 밀도 차이가 조금 생겨도 평균과 소실 시간을 추정하는 조건입니다. "
          : "유리 전체에서 같은 밀도가 생기는 조건입니다. "}
        각 기준은 별도로 정규화했습니다. 기준을 바꾼 점수끼리는 바로 비교할 수 없습니다.
      </div>
      <details className={c.expand}>
        <summary>선택한 배열의 16가지 정지 시점</summary>
        <Grid
          heads={["멈추는 곳", "선택한 점수", "해당 줄 선택"]}
          rows={selected.score[+goal].map((v, i) => [
            stopName(i),
            f(v, 4),
            <button
              className="btn"
              key={i}
              type="button"
              onClick={() => {
                setP(i);
                focus(0);
              }}
            >
              이때의 1위
            </button>,
          ])}
        />
      </details>
    </div>
  );
}

export function Response() {
  const [ix, setIndex] = useState(12),
    [tau, setT] = useState(20),
    [voltage, setV] = useState(0);
  const t = series.hold,
    now = t.t[ix],
    radius = t.radius[t.i[ix] - 80];
  const { total } = zones(t, tau);
  const combined = total.map((row, i) => row.map((x, k) => x + voltage * t.c[i][k]));
  let rem = 0;
  t.epoch.forEach((e, j) => {
    if (e > now + 1e-8) return;
    const a = Math.PI * (t.radius[j] ** 2 - t.radius[j + 1] ** 2),
      u = t.dt[j] / tau;
    rem += a * Math.exp(-Math.max(0, now - e) / tau) * (u ? -Math.expm1(-u) / u : 1);
  });
  return (
    <div className={s.lab + " " + c.labcontrol}>
      <div className={s.head}>
        <b>유리에 +1 µC/m²씩 남길 때</b>
        <span>기준 전극</span>
      </div>
      <MapView edges={[0.5, 1.1, 1.9]} r={radius} />
      <label>
        ②의 {t.i[ix]}번 모양 · {f(now)}초
        <input
          type="range"
          aria-label="판독 시점"
          min={0}
          max={19}
          step={1}
          value={ix}
          onChange={(e) => setIndex(+e.target.value)}
        />
      </label>
      <div className={c.actions}>
        {[
          [0, "시작"],
          [8, "분리 전"],
          [12, "멈춤"],
          [17, "60초 후"],
          [19, "끝"],
        ].map(([j, name]) => (
          <button type="button" key={j} onClick={() => setIndex(Number(j))}>
            {name}
          </button>
        ))}
      </div>
      <label>
        전하가 약 37%로 줄어드는 시간
        <select value={String(tau)} onChange={(e) => setT(+e.target.value)}>
          {[1, 5, 20, 80, Infinity].map((v) => (
            <option key={v} value={String(v)}>
              {timeLabel(v)}
            </option>
          ))}
        </select>
      </label>
      <label>
        금속 전압 가정 · {f(voltage)} V
        <input
          type="range"
          aria-label="금속 전압 가정"
          min={-1}
          max={1}
          step={0.01}
          value={voltage}
          onChange={(e) => setV(+e.target.value)}
        />
      </label>
      <div className={d.result}>
        <strong>유리에 남은 전하 {f(rem, 4)} pC</strong>지금까지 드러난 넓이는{" "}
        {f(Math.PI * (t.radius[0] ** 2 - radius ** 2), 3)} mm²입니다. 유리의 전하가 같아도 방울의 전압이
        바뀌면 아래 세 값이 달라집니다.
      </div>
      <Plot
        title="방울 전압까지 반영한 전극의 전하"
        x={t.t}
        unit="pC"
        digits={3}
        domain={["시작", "198.67초"]}
        index={ix}
        markers
        band={[t.t[12], t.t[17]]}
        lines={[0, 1, 2].map((k) => [String.fromCharCode(65 + k), palette[k], combined.map((v) => v[k])])}
      />
      <Grid
        heads={["전극", "유리로 인한 양", "금속으로 인한 양", "합계 pC"]}
        rows={t.c[ix].map((v, k) => [
          String.fromCharCode(65 + k),
          f(total[ix][k], 4),
          f(v * voltage, 4),
          f(combined[ix][k], 4),
        ])}
      />
      <p className={s.note}>
        그래프의 각 점은 계산한 시점입니다. 같은 금속 전압을 모든 시점에 넣어 두 효과를 보여 줍니다. 판독기는
        시점별로 다른 전압도 허용합니다.
      </p>
    </div>
  );
}
