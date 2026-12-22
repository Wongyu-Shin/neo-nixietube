"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, short, f } from "../charts";
import { pct } from "../charts";
import { type Tag, plates } from "../split/model";
import {
  pressures,
  models,
  detail,
  fixed,
  feedback,
  prob,
  column,
  greturn,
  labels,
  trials,
  binRows,
  binsByF,
  fractions,
  yieldValues,
  firstPass,
} from "./model";
import css from "./gas.module.css";

function Ion({ i, pick }: { i: number; pick: (i: number) => void }) {
  return (
    <Choice
      name="귀환 전하 한 단위당 전자 방출 가정"
      options={labels}
      value={String(i)}
      onChange={(v) => pick(+v)}
    />
  );
}
const zone = (i: number) => ["아래", "중간", "위"][Math.floor(i / 8)] + " · " + ((i % 8) + 1);
const probText = (x: number) => (x === 0 ? "0" : x < 0.0001 ? "<0.01%" : pct(x, 2));
const total = (x: number[]) => x.reduce((a, b) => a + b, 0);
function Map({
  v,
  index,
  select,
  unit,
}: {
  v: number[];
  index: number;
  select?: (i: number) => void;
  unit: string;
}) {
  const high = Math.max(...v);
  return (
    <div className={css.strip} aria-label={unit}>
      {[2, 1, 0].map((j) => (
        <div key={j}>
          <span>{["아래", "중간", "위"][j]}</span>
          {v.slice(8 * j, 8 * j + 8).map((a, k) => {
            const i = j * 8 + k;
            const z = Math.sqrt(a / (high || 1));
            const style = {
              backgroundColor: `rgba(235,116,48,${0.04 + z * 0.93})`,
              color: z > 0.77 ? "#120f0d" : "#edeae4",
            };
            const name = zone(i) + " " + unit + " " + short(a);
            return select ? (
              <button
                key={i}
                style={style}
                onClick={() => select(i)}
                aria-pressed={i === index}
                aria-label={name}
                title={name}
              >
                {k + 1}
              </button>
            ) : (
              <i key={i} style={style} title={name} aria-label={name}>
                {k + 1}
              </i>
            );
          })}
        </div>
      ))}
      <div className={css.caption}>
        <span>상대 방울 쪽</span>
        <span>바깥쪽</span>
      </div>
    </div>
  );
}
export function Matrix() {
  const [tag, select] = useState<Tag>("large"),
    [pi, pressure] = useState(5),
    [i, choose] = useState(1),
    [k, touch] = useState(8),
    [n, set] = useState(1);
  const p0 = pressures[pi],
    a = feedback(tag, p0),
    r = fixed(tag, p0),
    gamma = yieldValues[i];
  const v = a.survive[i],
    high = a.M[k].indexOf(Math.max(...a.M[k]));
  const series = pressures.map((t) => fixed(tag, t));
  return (
    <div className={s.plot}>
      <h3>전자 한 개가 어디서 출발했을까</h3>
      <div className={p.two}>
        <Choice name="금속과 유리" options={models} value={tag} onChange={(t) => select(t as Tag)} />
        <Ion i={i} pick={choose} />
        <Range
          name="네온 압력"
          unit="Torr"
          min={0}
          max={8}
          value={pi}
          format={(u) => String(pressures[u])}
          onChange={pressure}
        />
        <Range name="서로 독립인 첫 전자 수" min={1} max={100} value={n} onChange={set} />
      </div>
      <Metrics
        items={[
          ["전위차", short(r.potential), "V"],
          ["전하 한쪽", short(r.q), "pC"],
          ["간극", f(r.w, 1), "mm"],
        ]}
      />
      <Trace
        x={pressures}
        series={[{ name: "되돌아와 이어지는 배수", values: series.map((t) => gamma * t.rho) }]}
        marker={pi}
        cursor={pressure}
        unit="Torr"
        baseline={1}
        label="세대당 배수 · 압력"
        dots
      />
      <p>
        주황 선이 1을 넘으면 가장 유리한 위치들이 서로 전자를 되돌려 주며 평균적으로 성장할 수 있습니다.
        이번에는 <strong>{short(gamma * r.rho)}배</strong>입니다. 균일하게 흩어진 전자가 첫 세대에 되돌려 주는
        평균은 {short(gamma * r.returned)}개입니다.
      </p>
      <p className="hint">
        오른쪽 방울의 옆면을 펼쳤습니다. 1번이 왼쪽 방울과 마주 보는 곳, 8번이 등진 곳입니다. 정면을 기준으로
        앞뒤 각도를 접어 같은 칸에 모았습니다. 위아래는 판 사이 높이입니다. 진한 주황색일수록 값이 큽니다.
      </p>
      <h3>첫 전자를 놓을 칸을 누르세요</h3>
      <Map v={v} index={k} select={touch} unit="6세대 생존율" />
      <div className={p.result}>
        <strong>{zone(k)}번에서 출발</strong>
        <output>{probText(v[k])}</output>
        <span>한 전자의 여섯 세대 생존율 · 전체 옆면 중 {pct(a.fraction[k], 2)}를 차지합니다.</span>
      </div>
      <Metrics
        items={[
          ["이온 전하 수", short(a.ions[k])],
          ["돌아온 수", short(total(a.M[k]))],
          ["3p 들뜸", short(a.light[k])],
        ]}
      />
      <h3>그 전자가 만든 이온이 돌아가는 칸</h3>
      <Map v={a.M[k]} index={high} unit="돌아온 이온 전하" />
      <p>
        두 번째 지도는 귀환 행렬의 한 행입니다.{" "}
        {total(a.M[k]) ? (
          <>
            가장 많이 돌아간 곳은 {zone(high)}번으로, 첫 전자당 평균 {short(a.M[k][high])}단위입니다. 이
            칸으로 돌아온 전하가 새로 내보낼 전자 수의 기댓값은 {short(gamma * a.M[k][high])}입니다.
          </>
        ) : (
          "이 칸에서 출발한 표본에서 귀환한 이온을 세지 못했습니다."
        )}{" "}
        두 지도의 색은 각각 최댓값에 맞췄습니다.
      </p>
      <Trace
        x={[1, 2, 3, 4, 5, 6]}
        series={[{ name: "전체 면에서 무작위 출발", values: a.series[i].map((v) => 100 * v) }]}
        label="적어도 한 전자가 남을 확률 % · 세대"
        unit="세대"
        dots
      />
      <p>
        어디서 튀어나올지 모르는 전자 하나의 6세대 생존율은 {probText(greturn(r, i))}입니다. 첫 전자 {n}개가
        모두 독립적으로 위치를 고르고 뒤에도 상호작용하지 않으면 적어도 한 계보가 남을 확률은{" "}
        <b>{probText(prob(r, i, n))}</b>입니다. 첫 전자가 아예 없으면 0입니다.
      </p>
      <p className="hint">
        옆면의 면적에 비례해 출발점을 고릅니다. 최초 전자의 실제 발생률과 발생 위치는 미지수입니다. 화면의 0은
        표본과 표시 정밀도 안에서의 값입니다.
      </p>
    </div>
  );
}

export function Retention() {
  const [tag, select] = useState<Tag>("large"),
    [p0, pressure] = useState(30),
    [i, pick] = useState(1),
    [target, set] = useState(0.75);
  const rows = column(tag, p0);
  const idx = rows.reduce((a, v, j) => (Math.abs(v.f - target) < Math.abs(rows[a].f - target) ? j : a), 0);
  const r = rows[idx],
    gamma = yieldValues[i],
    top = plates[tag],
    pass = firstPass(rows, gamma);
  const all = tag === "large" ? [14, 24, 30, 44] : [18, 30, 44];
  const sh = pass === undefined ? "없음" : pct(pass, 0);
  return (
    <div className={s.plot}>
      <h3>충전하고 남아야 할 비율</h3>
      <div className={p.two}>
        <Choice
          name="방울과 전극"
          options={detail}
          value={tag}
          onChange={(t) => {
            select(t as Tag);
            pressure(30);
          }}
        />
        <Ion i={i} pick={pick} />
        <Choice
          name="기체 압력"
          options={Object.fromEntries(all.map((t) => [String(t), t + " Torr"]))}
          value={String(p0)}
          onChange={(v) => pressure(+v)}
        />
        <Range
          name="남은 비율"
          min={0}
          max={rows.length - 1}
          value={idx}
          format={(j) => pct(rows[j].f, 0)}
          onChange={(i) => set(rows[i].f)}
        />
      </div>
      <Metrics
        items={[
          ["남은 전하", f(r.q, 1), "pC"],
          ["세대당 배수", short(gamma * r.rho)],
          ["6세대 생존율", probText(greturn(r, i))],
        ]}
      />
      <Trace
        x={rows.map((r) => 100 * r.f)}
        series={[
          { name: "평균의 성장 배수", values: rows.map((z) => gamma * z.rho) },
          { name: "재표집 2.5%", values: rows.map((z) => gamma * z.low!) },
          { name: "97.5%", values: rows.map((z) => gamma * z.high!) },
        ]}
        unit="%"
        label="세대당 배수 · 남은 전하"
        baseline={1}
        marker={idx}
        cursor={(i) => set(rows[i].f)}
        dots
      />
      <div className={p.result}>
        <strong>시험한 값 중 첫 통과</strong>
        <output>{sh}</output>
        <span>
          {pass !== undefined ? (
            <>
              한쪽 {f(pass * top.start, 1)} pC · 누설과 충전 손실이 없을 때 출발 전압 차 {f(5 * pass)} V에
              해당합니다.
            </>
          ) : (
            "전하를 모두 유지해도 재표집 하한이 1을 넘지 않습니다."
          )}
        </span>
      </div>
      <p>
        초기 충전이 80%이고 그중 90%가 남았다면 전체의 72%입니다. 계산점 사이에 임의로 선을 그어 통과로
        처리하지 않습니다. 전압 차, 충전율, 누설이 같은 최종 전하를 만들더라도 그 전까지 온 경로는 서로 다를
        수 있습니다.
      </p>
    </div>
  );
}

export function Convergence() {
  const [g, select] = useState(1),
    [h, step] = useState(0.1),
    [cut, change] = useState(0.995),
    [idx, mark] = useState(10);
  const x = fractions.map((v) => 100 * v);
  const rows = binsByF(h, cut);
  const now = binRows(h, cut, fractions[idx]),
    gamma = yieldValues[g];
  return (
    <div className={s.plot}>
      <h3>같은 궤적, 여섯 가지 집계</h3>
      <div className={p.two}>
        <Choice
          name="가로 격자"
          options={{ "0.1": "100 µm", "0.08": "80 µm", "0.05": "50 µm" }}
          value={String(h)}
          onChange={(v) => step(+v)}
        />
        <Choice
          name="금속 표면 판정값"
          options={{ "0.5": "50%", "0.9": "90%", "0.995": "99.5%" }}
          value={String(cut)}
          onChange={(v) => change(+v)}
        />
        <Ion i={g} pick={select} />
        <Range
          name="출발 전하에서 남은 비율"
          value={idx}
          format={(i) => pct(fractions[i], 1)}
          min={0}
          max={10}
          onChange={mark}
        />
      </div>
      <Trace
        x={x}
        series={[
          { name: "64칸", values: rows.map((z) => gamma * z.rho) },
          { name: "한 칸", values: rows.map((z) => gamma * z.once) },
        ]}
        marker={idx}
        cursor={mark}
        label="다음 세대로 이어지는 배수 · 남은 비율"
        unit="%"
        baseline={1}
        dots
      />
      <Grid
        heads={["높이 × 방향", "평균 귀환 수", "성장 배수", "재표집 하한", "6세대 생존"]}
        rows={now.map((r) => [
          r.rows + " × " + r.cols,
          short(r.once),
          short(r.rho * gamma),
          short(r.low * gamma),
          probText([r.s1, r.s3, r.s5, r.s10][g]),
        ])}
      />
      <p>
        각 행이 같은 첫 전자 {now[0].samples.toLocaleString("ko-KR")}개를 썼습니다. 어느 칸에 속한 이온을 다음
        번에 어디에서 다시 내보내는지만 다릅니다. 한 칸으로 합치면 귀환한 위치를 모조리 잊고 방울 전체에서
        다시 출발합니다.
      </p>
      <Grid
        heads={["가로 격자", "경계 50%", "경계 90%", "경계 99.5%"]}
        rows={[0.1, 0.08, 0.05].map((s) => [
          s * 1000 + " µm",
          ...[0.5, 0.9, 0.995].map((c) => {
            const t = firstPass(binsByF(s, c), gamma);
            return t === undefined ? "범위 내 없음" : pct(t, 1);
          }),
        ])}
      />
      <p>
        위 표는 64칸으로 계산한 11개 보존율에서 재표집 하한도 성장 배수 1을 넘은 최초 값입니다. 1 g · 30
        Torr로 고정했습니다. 금속으로 간주할 위치와 격자 폭은 실험에서 돌릴 손잡이가 아닙니다. 계산 방법이
        바뀌었을 때 설계 기준이 얼마나 흔들리는지 봅니다.
      </p>
    </div>
  );
}

export function Position() {
  const [mode, set] = useState("travel"),
    [state, choose] = useState(30),
    [index, pick] = useState(4);
  const travel = mode === "travel";
  const rows = [
    ...trials.filter((t) => t.tag === "large" && t.torr === state && t.kind === mode),
    fixed("large", state),
  ].sort((a, b) => (travel ? a.y - b.y : a.w - b.w));
  const j = Math.min(index, rows.length - 1),
    a = rows[j],
    x = rows.map((z) => (travel ? z.y : z.w));
  return (
    <div className={s.plot}>
      <h3>이동 경로와 최종 틈을 따로 보기</h3>
      <div className={p.two}>
        <Choice
          name="변경할 치수"
          options={{ travel: "중심이 이동한 거리", separation: "마지막 위치에서 두 방울 사이 틈" }}
          value={mode}
          onChange={(v) => {
            set(v);
            pick(4);
          }}
        />
        <Choice
          name="기체 압력 선택"
          options={{ 18: "18 Torr", 30: "30 Torr" }}
          value={String(state)}
          onChange={(v) => choose(+v)}
        />
      </div>
      <Range
        name="비교 위치"
        min={0}
        max={x.length - 1}
        value={j}
        onChange={pick}
        format={(i) => String(x[i])}
        unit="mm"
      />
      <Trace
        x={x}
        series={[{ name: "성장 배수", values: rows.map((t) => t.rho * 0.03) }]}
        marker={j}
        cursor={pick}
        label={travel ? "세대당 배수 · 이동 거리" : "세대당 배수 · 끝점의 틈"}
        unit="mm"
        baseline={1}
        dots
      />
      <Metrics
        items={[
          ["전위차", short(a.potential), "V"],
          ["이온 한 단위당 필요한 방출률", a.rho >= 1 ? pct(1 / a.rho, 2) : "100% 초과"],
          ["6세대 생존", probText(a.survival6)],
        ]}
      />
      <p>
        각 점은 전하가 모두 남은 별개의 정지 장면입니다. 3%의 이온 귀환 방출, {a.y} mm 이동, {a.w} mm
        간격입니다.{" "}
        {travel
          ? "도중에 먼저 빛나거나 전하가 새면 이후 점으로 그대로 이어지지 않습니다."
          : "마지막에 틈을 바꿀 때는 두 방울 중심이 바깥쪽으로 움직이고 용량도 다시 계산합니다."}
      </p>
    </div>
  );
}
