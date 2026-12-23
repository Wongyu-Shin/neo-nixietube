"use client";
import { useState } from "react";
import { Grid } from "../../lab/ui";
import Assembly from "../../study/Assembly";
import { Choice, Metrics, Range } from "../../study/Controls";
import { options, F, time } from "../memory/model";
import { Curves } from "../memory/Bench";
import {
  variants,
  first,
  forRead,
  run,
  labels,
  names,
  modes,
  reading,
  point,
  order,
  rates,
  template,
  analyze,
} from "./model";
import v from "../orbit/drum.module.css";
import s from "../pass/bench.module.css";

function Buttons({
  value,
  set,
  items = labels,
}: {
  value: number;
  set: (v: number) => void;
  items?: string[];
}) {
  return (
    <div className="picks">
      {items.map((label, i) => (
        <button key={label} aria-pressed={i === value} onClick={() => set(i)}>
          {label}
        </button>
      ))}
    </div>
  );
}
const types = ["모양이 고정된 경우", "방울이 막 도착한 경우"];
export function Parts() {
  const [which, set] = useState(0);
  return (
    <>
      <Buttons items={["두 선을 읽는 기판", "한 선을 읽는 기판"]} value={which} set={set} />
      <Assembly key={which} kind={which === 0 ? "quiet" : "coin"} />
      <p>
        {which === 0
          ? "NXL-03은 원판과 바깥의 얇은 고리를 R에 같이 연결합니다. 중간 고리 Q도 따로 읽습니다."
          : "NXL-04는 지름 5 mm 원판 R만 읽습니다. 가운데 고리 Q와 외곽 G를 외부에서 같은 기준 전위에 연결합니다. 뒤집으면 R이 오른쪽입니다."}
      </p>
    </>
  );
}

export function TimeTrace() {
  const [i, choose] = useState(0),
    [m, metal] = useState(40),
    [q, ring] = useState(1),
    [source, pick] = useState(0);
  const [early, mode] = useState(1),
    [method, set] = useState(2),
    [drift, curve] = useState(0),
    [at, tick] = useState(13);
  const d = forRead(i, !!early),
    row = reading(i, method, m, q, source, drift, !!early);
  const b = run.times.map((_, j) => row.trace.slice(j * 2, j * 2 + 2));
  const R = (i === 2 ? [0] : [0, 1]).map((j) => b.map((a) => a[j]));
  const stress = row.y - (source < 2 ? q : 0);
  return (
    <div className={v.lab}>
      <h3>누적 전하에서 안쪽 성분 읽기</h3>
      <Buttons
        value={i}
        set={(n) => {
          choose(n);
          set(order(n));
        }}
      />
      <Buttons value={early} set={mode} items={types} />
      <div className={v.pair}>
        <Choice
          name="전하가 처음 놓인 면"
          options={options(names)}
          value={String(source)}
          onChange={(s) => pick(+s)}
        />
        <Choice
          name="판독할 계수표"
          options={options(early ? ["모양 고정용 기존 계수", ...modes.slice(1)] : modes)}
          value={String(method)}
          onChange={(s) => set(+s)}
        />
        <Range name="방울에 남은 전하" min={-40} max={40} value={m} unit="pC" onChange={metal} />
        <Range name="시험 전하의 배수" min={-1} max={1} step={0.05} value={q} onChange={ring} />
      </div>
      <Range
        name="마지막에 더해진 2차 드리프트"
        min={-0.1}
        max={0.1}
        step={0.005}
        value={drift}
        onChange={curve}
        unit="pC"
      />
      <Curves
        curves={R}
        labels={i === 2 ? ["R 누적"] : ["R 누적", "Q 누적"]}
        index={at}
        tags={run.times.map((x) => F(x * run.tau, 1) + "초")}
        unit="pC"
      />
      <Range
        name="누적값을 볼 시각"
        min={0}
        max={23}
        value={at}
        onChange={tick}
        format={(x) => point(run.times[x])}
        unit="s"
      />
      <p className={v.caption}>
        선택 시각의{" "}
        {R.map((r, j) => ["R", "Q"][j] + " " + F(r[at], 5) + " pC × " + F(row.k[2 * at + j], 4)).join(" · ")}.
        기여량은 {F(b[at][0] * row.k[2 * at] + b[at][1] * row.k[2 * at + 1], 5)} pC입니다. 이 곱을 24개 시각에
        걸쳐 더합니다.
      </p>
      <Metrics
        items={[
          [source < 2 ? "실제 안쪽" : "실제 바깥", F(row.count, 4), "pC"],
          ["안쪽으로 읽은 양", F(row.y, 4), "pC"],
          ["오차", F(stress, 4), "pC"],
        ]}
      />
      <p className={v.note} data-bad={Math.abs(stress) >= 0.5}>
        {source === 2
          ? "안쪽 1 pC와 같은 초기 전위를 만드는 바깥 분포입니다. 초기 측정만으로는 구분할 수 없습니다."
          : source === 4
            ? "선택한 계수에 가장 민감한 바깥 반지름 " + F(row.h, 3) + " mm에 몰아 놓았습니다."
            : source === 1
              ? "고리와 같은 양을 반지름 1 mm인 원판에 퍼뜨렸습니다."
              : source === 3
                ? "바깥 유리의 한가운데 놓았습니다."
                : "가까운 유리의 폭 77 µm인 고리에서 시작합니다."}{" "}
        {method === 2
          ? "각 채널에서 2차식까지 지웁니다."
          : method === 0 && early
            ? "방울이 천천히 변하는 구간에서 고른 계수를 적용했습니다."
            : "일정한 영점과 직선 변화까지 지웁니다."}
      </p>
      <p className={v.caption}>
        오일의 완화 시간은 {F(run.tau, 2)}초, 유리는 {F(d.ratio * run.tau, 2)}초입니다. 가로축은 판독 순서로,
        뒤로 갈수록 뜸하게 읽습니다. 2차 변화는 마지막에 R에는 표시한 값, Q에는 그 −0.6배가 쌓이도록 더합니다.
        표면 누설과 임의 잡음은 이 예시에서 껐습니다.
      </p>
      <details>
        <summary>24개 시각과 실제로 쓰인 계수</summary>
        <Grid
          heads={["번호", "초", "R 계수", "Q 계수", "더한 양 pC"]}
          rows={b.map(([r, q], j) => [
            j + 1,
            point(run.times[j]),
            F(row.k[j * 2], 5),
            i === 2 ? "—" : F(row.k[j * 2 + 1], 5),
            F(r * row.k[j * 2] + q * row.k[j * 2 + 1], 6),
          ])}
        />
      </details>
    </div>
  );
}

export function Ratio() {
  const [i, choose] = useState(1),
    [x, set] = useState(5);
  const a = rates(i),
    r = a[x];
  return (
    <div className={v.lab}>
      <h3>같은 순간에 보인 신호가 갈라질 조건</h3>
      <Buttons value={i} set={choose} />
      <Range
        name="유리 시간 ÷ 오일 시간"
        value={x}
        min={0}
        max={a.length - 1}
        onChange={set}
        format={(j) => String(a[j].ratio)}
        unit="배"
      />
      <Curves
        curves={[a.map((q) => q.worst), a.map(() => 0.5)]}
        unit="pC"
        labels={["오차 상한", "판정 기준"]}
        index={x}
        tags={a.map((x) => x.ratio + "배")}
      />
      <Metrics
        items={[
          ["두 신호의 최대 차이", F(r.alias * 1000, 2), "fC"],
          ["읽기 오차 기여", F(r.budget, 4), "pC"],
          ["합계 한계", F(r.worst, 4), "pC"],
        ]}
      />
      <p className={v.note} data-bad={r.worst >= 0.5}>
        {r.ratio === 1
          ? "유리와 오일의 시간이 같아 안과 밖을 구별할 수 없습니다."
          : r.worst < 0.5
            ? "이 비율을 알고 있으면 표준 치수의 판독식에서 오차 상한이 0.5 pC보다 작습니다."
            : "24개 시각으로 0.5 pC 미만을 보장할 수 없습니다."}{" "}
        {r.miss === null
          ? "두 원인을 분리하는 최소제곱 계수도 존재하지 않습니다."
          : "바깥 전하의 모양을 한 가지로 가정해 최소제곱으로 풀면, 다른 모양이 들어왔을 때 오차 상한은 " +
            F(r.miss, 3) +
            " pC입니다."}
      </p>
      <p className={v.caption}>
        가로축은 0.1~100배 열 가지 비율입니다. 둘 다 처음의 방울 모양을 고정하고 영점과 직선 변화를
        제거합니다. 비율마다 새로 계수를 구합니다. 이 표에서는 기판 치수와 재료의 오차가 없습니다.
      </p>
    </div>
  );
}

export function Change() {
  const [i, set] = useState(0),
    [p, wait] = useState(0);
  const d = variants[i],
    e = first.choices[i];
  const rows = run.motion.filter((x) => x.key === d.key && x.frac === 0.5);
  const now = rows[p];
  return (
    <div className={v.lab}>
      <h3>오일이 빠지는 동안에 생기는 오차</h3>
      <Buttons value={i} set={set} />
      <Range
        name="판독 시작을 늦춘 시간"
        min={0}
        max={rows.length - 1}
        value={p}
        onChange={wait}
        format={(j) => time(rows[j].start)}
      />
      <Curves
        curves={[rows.map((x) => x.bound), rows.map((x) => x.metal), rows.map(() => 0.5)]}
        unit="pC"
        labels={["오차 상한", "40 pC가 남긴 값", "판정 기준"]}
        index={p}
        tags={rows.map((r) => time(r.start))}
      />
      <Metrics
        items={[
          ["고정 모양 계수의 오차 상한", F(now.bound, 3), "pC"],
          ["기다린 뒤 방울 전하 비율", F(Math.exp(-now.start / run.tau) * 100, 2), "%"],
          ["도착 시각 전용 계수", F(e.summary[e.degree].reference, 3), "pC"],
        ]}
      />
      <p className={v.caption}>
        가로축은 측정 시작을 늦춘 순서입니다. 각 시험의 시작 시각에 같은 전하를 새로 준 뒤 비교합니다. 가운데
        비율만 실제로 기다리는 동안 방울의 전하가 줄어드는 양을 계산했습니다. 세 번째 값은 시각 0에서 곧장
        읽을 때의 기준 조건입니다.
      </p>
      <Grid
        heads={["도착 시점부터 읽는 식", "210조건 최대", "별도 64조건 최대", "0.5 pC 이상"]}
        rows={e.summary.map((s, j) => [
          ["모양 고정용 그대로", "직선 제거", "곡선 제거"][j],
          F(s.error, 3),
          F(e.check[j].worst, 3),
          e.check[j].failed + " / 64",
        ])}
      />
      <p className={v.note} data-bad={e.check[e.degree].failed > 0}>
        현재 선택은 {e.degree === 1 ? "영점과 1차 변화" : "영점과 1·2차 변화"}를 지웁니다.{" "}
        {e.check[e.degree].failed > 0
          ? "기준을 벗어난 입력이 있어 이 간격은 우선순위를 낮췄습니다."
          : "추가 64조건에서는 계산 상한이 기준 안에 들었습니다."}
      </p>
    </div>
  );
}

export function Sheet() {
  const [i, set] = useState(0),
    [j, choose] = useState(4);
  const rows = variants[i].leak,
    now = rows[j];
  const label = (x: number) => (x ? "10^" + x + " Ω/□" : "표면 누설 없음");
  return (
    <div className={v.lab}>
      <Buttons value={i} set={set} />
      <Range
        name="유리 바깥면의 시트 저항"
        min={0}
        max={rows.length - 1}
        value={j}
        format={(x) => label(rows[x].exponent)}
        onChange={choose}
      />
      <Curves
        curves={[rows.map((x) => x.limit), rows.map(() => 0.5)]}
        unit="pC"
        labels={["고정 모양 상한", "판정 기준"]}
        index={j}
        tags={rows.map((x) => (x.exponent ? "10^" + x.exponent : "없음"))}
      />
      <Metrics
        items={[
          ["금속만 +40 pC", F(now.m, 3), "pC"],
          ["고리만 +1 pC", F(now.r, 3), "pC"],
          ["오차 상한", F(now.limit, 3), "pC"],
        ]}
      />
      <p className={v.note} data-bad={now.limit >= 0.5}>
        {now.limit >= 0.5
          ? "이 상태에서는 판정을 보류합니다."
          : "이 계산에서는 표면 누설을 더해도 오차 기준 안에 있습니다."}{" "}
        가로축 오른쪽일수록 바깥을 따라 전하가 빠르게 샙니다. 고정된 방울, 기준 치수와 계수에서 표면 저항만
        바꿨습니다.
      </p>
    </div>
  );
}

function save(text: string, name: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function Check() {
  const [i, choose] = useState(0),
    [m, mode] = useState(1),
    [raw, edit] = useState<string | null>(null),
    [q, set] = useState(1);
  const e = !!m;
  const init = template(i, q, 40, run.tau, false, e);
  const current = raw ?? init;
  const r = analyze(i, current, run.tau, e);
  const d = forRead(i, e);
  const example = (u: number) => {
    set(u);
    edit(template(i, u, 40, run.tau, false, e));
  };
  return (
    <div className={v.lab}>
      <h3>24행 판독 도구</h3>
      <Buttons value={i} set={choose} />
      <Buttons value={m} set={mode} items={types} />
      <p className={v.caption}>
        기준 시각표를 쓰는 <b>{i === 2 ? "R 한 채널" : "R·Q 두 채널"}</b> 누적 전하(pC)입니다. 선택한 식은{" "}
        {d.degree === 2 ? "2차" : "1차"}까지 영점 변화를 지웁니다. 시각은 초로 입력합니다. 데이터는 브라우저
        안에서 계산합니다.
      </p>
      <div className="picks">
        {[-1, 0, 1].map((y) => (
          <button key={y} onClick={() => example(y)}>
            {y > 0 ? "+1" : y} pC 예시
          </button>
        ))}
        <button onClick={() => edit(template(i, 1, 40, run.tau, true, e))}>한 행이 튄 예시</button>
        <button onClick={() => save(init, "witness-" + d.key + (e ? "-arrival" : "-fixed") + ".csv")}>
          예시 CSV 저장
        </button>
      </div>
      <textarea
        value={current}
        onChange={(x) => edit(x.target.value)}
        aria-label="경과 시간과 누적 전하 CSV"
        spellCheck={false}
        aria-invalid={"error" in r}
        className={s.paste}
      />
      {"error" in r ? (
        <p role="alert" className={v.note} data-bad="true">
          {r.error}
        </p>
      ) : (
        <>
          <Metrics
            items={[
              ["신호 크기 ÷ 한계", F(r.peak, 3), "배"],
              ["조건표의 오차 한계", F(r.errorMax, 3), "pC"],
              ["후보 구간", r.ok ? F(r.lower, 3) + " ~ " + F(r.upper, 3) : "판정 보류", "pC"],
            ]}
          />
          <p className={v.note} data-bad={!r.ok || !r.which.length} aria-live="polite">
            {!r.ok ? (
              "판정 보류. 변화량이 가정한 신호 범위를 벗어나거나 ±1 pC 안에 후보가 없습니다. 시각, 단위, 포화와 외부 간섭을 확인하세요."
            ) : (
              <>
                계수의 합산 결과는 {F(r.y, 4)} pC입니다.{" "}
                {r.which.length
                  ? "세 가지 시험 입력 중 이 구간에는 " + r.which.join(", ") + " pC가 들어옵니다."
                  : "−1·0·+1 pC 중 일치하는 시험 입력은 없습니다."}
              </>
            )}
          </p>
        </>
      )}
      <p className={v.caption}>
        다른 기판이나 시점으로 전환해도 붙여 넣은 값은 남습니다. 새 예시는 버튼을 눌러 불러옵니다. 자동 검사는
        명백히 맞지 않는 기록을 거릅니다. 범위 안에 든 데이터도 원인이 여러 가지일 수 있습니다.
      </p>
    </div>
  );
}
