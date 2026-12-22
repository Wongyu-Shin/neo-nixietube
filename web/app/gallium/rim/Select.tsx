"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { Trace, short, f } from "../charts";
import { heights, materials, rank, labelBox } from "./model";
export function Select() {
  const [name, glass] = useState("sheet"),
    [n, count] = useState(6),
    [e, noise] = useState(0.05),
    [which, select] = useState(0);
  const x = rank(name, n),
    a = x[which];
  const eligible = x.filter((y) => y.min > e).length;
  return (
    <div className={s.plot}>
      <h3>간격을 바꿔도 계속 읽히는 고리 찾기</h3>
      <div className={s.panes}>
        <Choice
          name="유리 두께와 상대유전율"
          value={name}
          options={materials}
          onChange={(v) => {
            glass(v);
            select(0);
          }}
        />
        <Range
          name="연속으로 볼 위치 수"
          min={1}
          max={heights.length}
          value={n}
          onChange={(v) => {
            count(v);
            select(0);
          }}
        />
        <Range
          name="각 전극에 남는 오차"
          min={0}
          max={0.1}
          step={0.001}
          value={e}
          onChange={noise}
          unit="pC"
        />
        <Range
          name="설계 순위"
          min={1}
          max={x.length}
          value={which + 1}
          onChange={(i) => select(i - 1)}
          unit="위"
        />
      </div>
      <p className={s.quiet}>
        너비 / 처음 반지름에서 바깥 틈까지 / 원판 틈의 반지름 순으로 {labelBox(a)}입니다. 전극 사이의 틈은
        모두 20 µm입니다. 각 설계에서 가장 좋은 연속 구간을 자동으로 골랐습니다.
      </p>
      <div className={p.two}>
        <div className={p.result}>
          <strong>가장 좋은 구간</strong>
          <output>
            {f(heights[a.idx])}~{f(heights[a.end])}
          </output>
          <span>mm · 첫 위치부터 마지막까지 {f((heights[a.end] - heights[a.idx]) * 20, 1)} ms</span>
        </div>
        <div className={p.result} data-side="1">
          <strong>오차 경계</strong>
          <output>{f(a.min, 5)} pC</output>
          <span>
            입력한 오차보다 {short(Math.abs(a.min - e))} pC{" "}
            {a.min > e ? "큼" : a.min === e ? "차이 없음" : "작음"}
          </span>
        </div>
      </div>
      <p className={a.min > e ? s.status : s.warn}>
        조건을 만족하는 설계 {eligible} / {x.length}개 · 선택한 구간은{" "}
        {a.min > e ? "모든 계산점에서 기준을 넘습니다." : "한 곳 이상에서 구분을 보장할 수 없습니다."}
      </p>
      <Trace
        x={heights}
        series={[
          { name: "허용할 수 있는 오차의 경계", values: a.allowed },
          { name: "입력 오차", values: heights.map(() => e) },
        ]}
        unit="pC"
        label="간격에 따른 오차 한도"
        ticks={[2.22, 2.24, 2.26, 2.28, 2.3, 2.32]}
        dots
      />
      <p className={s.quiet}>
        가로축은 판 간격(mm)입니다. 0보다 작으면 잡음을 없애도 이 계산 방식으로 구분하기 어렵습니다.{" "}
        {n === 1 ? "한 지점에서만 비교합니다." : "계산점과 계산점 사이에는 별도 보장이 없습니다."}
      </p>
      <details>
        <summary>고리 신호와 기준 원판의 보정 계수</summary>
        <Grid
          heads={["간격 (mm)", "고리 신호 (pC)", "원판 계수", "남은 영향 (pC)", "오차 경계 (pC)"]}
          rows={heights.map((h, j) => [
            f(h) + (j >= a.idx && j <= a.end ? " ✓" : ""),
            f(a.signal[j], 5),
            f(a.alpha[j], 5),
            short(a.base[j]),
            f(a.allowed[j], 5),
          ])}
        />
        <p>
          남은 영향은 방울의 초기 순전하, 위쪽 유리의 전하, 보정 계수의 오차에서 옵니다. 아래쪽 유리에 전하가
          있는 경우에는 기준 원판에도 신호가 들어오므로 오차를 한 번 더 더합니다.
        </p>
      </details>
    </div>
  );
}
