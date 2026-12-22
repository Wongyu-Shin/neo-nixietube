"use client";
import { useState, useMemo } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, short, f } from "../charts";
import { conditions, distance, screen, history, implied, parse, uniform } from "./model";

const gapList = [0, 10, 20, 40, 80];
const limitNames = {
  all: "모든 편차와 조합",
  base: "기준 기판만",
  glass: "유리 물성 포함",
  radial: "고리 위치 ±30 µm",
  angle: "후퇴각 ±2°",
  front: "전진각 ±2°",
  mass: "질량 ±5 mg",
  start: "초기 간격 ±10 µm",
  width: "구리 사이 틈 ±40 µm",
  rear: "뒷면 차폐 제거",
  wall: "반지름 10.5 mm까지",
  grid: "격자 세분화",
  mixed: "여러 항목 동시 편차",
};

function controls(z: {
  gap: number;
  setGap: (s: number) => void;
  mv: number;
  wet: (v: number) => void;
  err: number;
  noise: (v: number) => void;
}) {
  return (
    <div className={p.two}>
      <Range
        name="검토할 가장 큰 공기층"
        value={gapList.indexOf(z.gap)}
        min={0}
        max={4}
        onChange={(v) => z.setGap(gapList[v])}
        format={(i) => gapList[i] + " µm"}
      />
      <Range name="젖은 면의 불균일한 전위" min={0} max={20} value={z.mv} onChange={z.wet} unit="mV" />
      <Range
        name="각 단자에 허용할 절대 오차"
        min={0}
        max={0.2}
        step={0.005}
        value={z.err}
        onChange={z.noise}
        unit="pC"
      />
    </div>
  );
}
function useBudget() {
  const [gap, setGap] = useState(20),
    [mv, wet] = useState(3),
    [err, noise] = useState(0.05);
  return { gap, setGap, mv, wet, err, noise };
}

export function Motion() {
  const u = useBudget(),
    [mode, select] = useState("all"),
    [gate, cap] = useState(0.25),
    [at, mark] = useState(10),
    [us, time] = useState(100);
  const a = useMemo(() => conditions(u.gap, mode), [u.gap, mode]);
  const { pass, tests } = useMemo(() => screen(a, gate, u.mv, u.err), [a, gate, u.mv, u.err]);
  const t = tests[at],
    passHere = t.e > u.err,
    lim = tests.slice(0, 15);
  return (
    <div className={s.plot}>
      <h3>빠르게 사라지는 전하를 읽을 조건</h3>
      <Choice name="추가할 설계 편차" value={mode} onChange={select} options={limitNames} />
      {controls(u)}
      <div className={p.two}>
        <Range
          name="허용할 원판 신호 |R|"
          min={0}
          max={2}
          step={0.05}
          value={gate}
          onChange={cap}
          unit="pC"
        />
        <Range name="전하의 시간 상수 τ" min={25} max={500} step={25} value={us} onChange={time} unit="µs" />
      </div>
      <div className={p.two}>
        <div className={p.result}>
          <strong>처음 구분되는 거리</strong>
          <output>{pass ? pass.d + " µm" : "없음"}</output>
          <span>
            {a.length}개 조건, 거리 표본 {distance.length}개
          </span>
        </div>
        <div className={p.result} data-side="1">
          <strong>필요한 최소 속도</strong>
          <output>{pass ? f((1000 * pass.d) / us, 1) + " mm/s" : "범위 밖"}</output>
          <span>접촉선이 움직이는 동안의 하한</span>
        </div>
      </div>
      <Trace
        label="거리별 구분 가능한 전극당 오차 상한 (pC)"
        x={lim.map((t) => t.d)}
        series={[
          { name: "허용 오차 상한", values: lim.map((t) => t.e) },
          { name: "설정한 단자 오차", values: lim.map(() => u.err) },
        ]}
        unit="pC"
        marker={at < lim.length ? at : undefined}
        cursor={mark}
        dots
      />
      <Range
        name="접촉선의 속도 하한 × τ"
        min={0}
        max={distance.length - 1}
        value={at}
        onChange={mark}
        format={(i) => distance[i] + " µm"}
      />
      <div className={p.result} data-side={passHere ? "1" : "0"}>
        <strong>{passHere ? "두 가설이 떨어짐" : "구분 보류"}</strong>
        <output>{f(t.e, 5)} pC</output>
        <span>
          오차가 이 값보다 작아야 합니다. {t.d} µm는 {f((t.d * 1000) / us, 1)} mm/s × {us} µs에 해당합니다.
        </span>
      </div>
      <p className={s.quiet}>
        그래프는 처음 20 µm까지 확대합니다. 선택한 거리에서 가장 가까워지는 두 경우의 번호는 계산표에서 0부터
        셉니다. 위쪽 전하와 젖은 막의 한도는 양쪽 가설에 똑같이 적용합니다.
      </p>
      <Grid
        heads={["가설", "행 번호", "바깥 공기층", "접촉 반지름", "α"]}
        rows={[t.z, t.o].map((i, k) => [
          k === 0 ? "아래 전하 0" : "처음 −6 µC/m²",
          a[i].idx,
          a[i].gap * 1000 + " µm",
          f(a[i].r0, 4) + " mm",
          f(a[i].alpha, 4),
        ])}
      />
    </div>
  );
}

export function Inverse() {
  const u = useBudget(),
    [q, read] = useState(0.35),
    [r, reference] = useState(0.1);
  const a = conditions(u.gap);
  const z = implied(a, q, r, u.mv, u.err);
  return (
    <div className={s.plot}>
      <h3>두 단자의 실측값을 갖게 되면</h3>
      <div className={p.two}>
        <Range name="아래 원판 R" min={-2} max={2} value={r} step={0.01} onChange={reference} unit="pC" />
        <Range name="아래 고리 Q" min={-2} max={2} value={q} step={0.01} onChange={read} unit="pC" />
      </div>
      {controls(u)}
      <p className={s.quiet}>
        처음 보이는 값은 계산 예시입니다. 아래 면에 전하가 없을 때 고리 신호를 모두 감싸는 범위는{" "}
        {f(z.zero[0], 4)} ~ {f(z.zero[1], 4)} pC입니다.
      </p>
      <Metrics
        items={[
          ["설명되지 않는 신호", short(z.signal), "pC"],
          ["절댓값 합 하한", short(z.mass), "pC"],
          ["국소 밀도 최댓값 하한", short(z.density), "µC/m²"],
        ]}
      />
      <div className={p.result} data-side={z.signal > 0 ? "1" : "0"}>
        <strong>{a.length}개 조건</strong>
        <output>{z.signal > 0 ? "0과 구분" : "보류"}</output>
        <span>
          {z.signal > 0
            ? "지정한 오차와 교란으로 전부 설명할 수 없습니다."
            : "아래 면에 전하가 없어도 비슷하게 보일 수 있습니다. 전하가 0이라는 증거로 쓸 수 없습니다."}
        </span>
      </div>
      <div className="picks">
        <button
          onClick={() => {
            read(0.35);
            reference(0.1);
          }}
        >
          양의 신호 예시
        </button>
        <button
          onClick={() => {
            read(0.02);
            reference(0.1);
          }}
        >
          작은 신호 예시
        </button>
        <button
          onClick={() => {
            read(-0.35);
            reference(-0.1);
          }}
        >
          부호 반전
        </button>
      </div>
    </div>
  );
}

function tabulate(interval: number, speed: number) {
  return uniform(interval, speed)
    .map((z) => z.age + ", " + z.travel)
    .join("\n");
}

export function Sequence() {
  const [data, set] = useState(() => tabulate(25, 150)),
    [tau, decay] = useState(100),
    [err, change] = useState(2),
    [lag, delay] = useState(0);
  const result = useMemo(() => {
    try {
      return history(conditions(20), parse(data), err, tau, lag, 0.25, 3);
    } catch (e) {
      return e instanceof Error ? e.message : "입력을 확인하세요.";
    }
  }, [data, tau, err, lag]);
  return (
    <div className={s.plot}>
      <h3>두 시점 사이의 움직임은 비워 두기</h3>
      <p className={s.quiet}>
        왼쪽 숫자는 지금부터 몇 µs 전인지, 오른쪽은 지금보다 반지름이 몇 µm 컸는지입니다. 처음 표는 150 mm/s
        예시입니다. 원하는 측정값으로 바꿀 수 있습니다.
      </p>
      <div className="picks">
        {[10, 25, 50, 100].map((d) => (
          <button key={d} onClick={() => set(tabulate(d, 150))}>
            {d} µs 간격
          </button>
        ))}
        <button onClick={() => set("25, 0\n50, 0\n100, 0\n125, 19\n250, 45")}>멈췄다 움직임</button>
      </div>
      <div className={p.two}>
        <label className={p.tag}>
          경과 시간 (µs), 반지름 차 (µm)
          <textarea
            spellCheck={false}
            className={p.samples}
            rows={7}
            value={data}
            onChange={(event) => set(event.target.value)}
          />
        </label>
        <div>
          <Range
            name="시점마다 반지름 오차"
            min={0}
            max={12}
            step={0.5}
            unit="µm"
            value={err}
            onChange={change}
          />
          <Range name="위치와 전하의 시간차 상한" min={0} max={50} unit="µs" value={lag} onChange={delay} />
          <Range
            name="전하가 37%로 줄어드는 시간"
            min={20}
            max={400}
            step={5}
            unit="µs"
            value={tau}
            onChange={decay}
          />
        </div>
      </div>
      {typeof result === "string" ? (
        <p className={s.warn} role="alert">
          {result}
        </p>
      ) : (
        <>
          <Trace
            label="지금보다 반지름이 컸던 거리 (µm), 가로는 지금부터 지난 시간 (µs)"
            x={[0, ...result.frames.map((z) => z.age)]}
            series={[
              { name: "입력한 반지름 차", values: [0, ...result.frames.map((z) => z.travel)] },
              { name: "적분에 쓴 거리", values: [0, ...result.frames.map((z) => z.at)] },
            ]}
            unit="µm"
            baseline={0}
            dots
          />
          <div className={p.two}>
            <div className={p.result}>
              <strong>아래 띠의 신호 하한</strong>
              <output>{f(result.lo, 4)} pC</output>
              <span>이동 거리와 양립하는 {result.rows.length}개 조건</span>
            </div>
            <div className={p.result} data-side={result.e > 0.05 ? "1" : "0"}>
              <strong>단자당 오차 상한</strong>
              <output>{f(result.e, 5)} pC</output>
              <span>{result.e > 0.05 ? "0.05 pC에서도 구분" : "0.05 pC에서는 보류"}</span>
            </div>
          </div>
          <p className={s.quiet}>
            처음 −6 µC/m², 공기층 0~20 µm 표본, |R| ≤ 0.25 pC, 젖은 면 ±3 mV로 고정합니다. 설정한 전하 소실과
            한 방향 후퇴가 성립할 때의 하한입니다. 선은 시점을 잇는 표시이고 적분에는 점만 씁니다.
          </p>
        </>
      )}
    </div>
  );
}
