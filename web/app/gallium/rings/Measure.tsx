"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import { f } from "../charts";
import p from "./panel.module.css";
import { decode, template, invert, synthesize, nominalLimits, type Reading } from "./inverse";
import { devices, spec, frame } from "./model";
function sample(label = "thin", h = 3, x = -6, y = 3, charge = 20, after = false) {
  const pose = spec(label).rows;
  return template(synthesize(pose[frame(h)], x, y, charge, after ? pose[0] : undefined));
}
const cases = [
  ["기본 입력", sample()],
  ["젖은 원판", sample("thin", 2.2, 0, 0, 30)],
  ["빈 시험대 영점", sample("thin", 3, 0, 0, 30)],
  ["놓은 뒤 영점", sample("thin", 3, 0, 0, 30, true)],
  ["상하 대조", sample("fast", 2.5, -6, 6, 0)],
];
function Table({ reading: r }: { reading: Reading }) {
  return (
    <>
      <Grid
        heads={["전극", "기록 pC", "아래 공통 pF", "위 공통 pF", "교정 pF"]}
        rows={["아래 원판", "아래 고리", "위 원판", "위 고리"].map((e, i) => [
          e,
          ...[r.q, r.lower, r.upper, r.wet].map((a) => f(a[i], 5)),
        ])}
      />
      <p className={s.quiet}>
        원판 ↔ 원판 {f(r.mutual[0] * 1000, 2)} fF · 아래 고리 ↔ 위 원판 {f(r.mutual[1] * 1000, 2)} fF · 아래
        원판 ↔ 위 고리 {f(r.mutual[2] * 1000, 2)} fF
      </p>
    </>
  );
}
export function Measure() {
  const [v, edit] = useState(cases[0][1]);
  const [label, change] = useState("thin");
  const [h, setH] = useState(3);
  const [limits, update] = useState(nominalLimits);
  const row = decode(v),
    result = row && invert(row, limits);
  const selected = cases.findIndex((c) => c[1] === v);
  const choose = (i: number) => {
    edit(cases[i][1]);
    update(nominalLimits);
  };
  return (
    <div className={s.plot}>
      <h3>한 시각의 전하와 정전용량을 함께 넣습니다</h3>
      <div className="picks">
        {cases.map(([s], i) => (
          <button key={s} aria-pressed={selected === i} onClick={() => choose(i)}>
            {s}
          </button>
        ))}
      </div>
      <details>
        <summary>다른 시편에서 합성 입력 만들기</summary>
        <Choice name="입력용 전극" options={devices} value={label} onChange={change} />
        <Range name="입력용 판 간격" min={2} max={3.2} step={0.05} unit="mm" value={h} onChange={setH} />
        <button type="button" className="btn" onClick={() => edit(sample(label, h))}>
          현재 입력을 예제로 교체
        </button>
        <p className={s.quiet}>
          아래 −6, 위 +3 µC/m², 처음 방울 +20 pC로 생성합니다. 역산에는 이 세 값과 방울 모양을 넘기지
          않습니다.
        </p>
      </details>
      <label>
        첫 줄은 열 이름, 둘째 줄은 숫자 20개입니다.
        <textarea
          className={p.samples}
          rows={5}
          aria-label="전극 기록 두 줄"
          spellCheck={false}
          value={v}
          onChange={(e) => edit(e.target.value)}
          maxLength={5000}
        />
      </label>
      <div className={s.toolbar}>
        <a
          className="btn"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(row ? template(row) : cases[0][1])}
          download="ring-port.csv"
        >
          {row ? "입력 CSV 저장" : "예제 CSV 저장"}
        </a>
        <button className="btn" onClick={() => choose(0)}>
          처음 값
        </button>
      </div>
      <p className={s.quiet}>
        수치 처리는 이 브라우저에서만 합니다. 교정값과 공통 전압 응답 단위는 pF입니다. 1 pF는 1,000 fF입니다.
      </p>
      <div className={s.panes}>
        <Range
          name="전하 오차 ±"
          min={0}
          max={0.5}
          step={0.005}
          unit="pC"
          value={limits.q}
          onChange={(q) => update({ ...limits, q })}
        />
        <Range
          name="용량 오차 ±"
          min={0}
          max={10}
          step={0.1}
          unit="fF"
          value={limits.fF}
          onChange={(fF) => update({ ...limits, fF })}
        />
        <Range
          name="면적당 용량 오차 ±"
          min={0}
          max={10}
          step={0.1}
          unit="%"
          value={Math.round(limits.gain * 1000) / 10}
          onChange={(gain) => update({ ...limits, gain: gain * 0.01 })}
        />
      </div>
      {row && <Table reading={row} />}
      <div aria-live="polite">
        {!result ? (
          <p className={s.warn}>
            열 이름과 순서를 유지하고 쉼표로 숫자만 분리해 주세요. 한 시각의 기록만 받습니다.
          </p>
        ) : !result.ok ? (
          <p className={s.warn}>판정 보류 · {result.reason}</p>
        ) : (
          <>
            <div className={p.two}>
              {result.sigma.map((value, i) => (
                <div className={p.result} key={i} data-side={i}>
                  <strong>{i ? "위" : "아래"} 추정</strong>
                  <output>{f(value, 3)}</output>
                  <span>
                    계기 오차 범위 · µC/m²
                    <br />
                    {result.bounds[i].map((t) => f(t, 3)).join(" ~ ")}
                    <br />
                    {result.bounds[i][0] <= 0 && result.bounds[i][1] >= 0 ? "0 포함" : "0 제외"}
                  </span>
                </div>
              ))}
            </div>
            <Grid
              heads={["고리", "원판을 빼는 비율", "보정 신호 pC", "아래 기여 mm²", "위 기여 mm²"]}
              rows={result.area.map((a, i) => [
                i ? "위" : "아래",
                f(result.alpha[i], 5),
                f(result.net[i], 5),
                ...a.map((x) => f(x, 5)),
              ])}
            />
          </>
        )}
      </div>
      {selected === 3 && (
        <p className={s.warn}>
          영점을 잘못 잡은 대조 기록입니다. 양쪽의 실제 입력은 0입니다. 숫자만으로는 이 실수를 찾아낼 수
          없습니다.
        </p>
      )}
      <p className={s.quiet}>
        이 표는 계기 측정 한계만 전파합니다. 마르지 않은 부분, 전하가 얼룩처럼 섞인 부분, 전극 위치, 전하 발생
        전의 영점과 운반 중 소실은 별도 대조가 필요합니다.
      </p>
    </div>
  );
}
