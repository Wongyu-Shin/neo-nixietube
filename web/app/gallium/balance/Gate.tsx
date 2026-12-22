"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";

import { short, f, inks } from "../charts";
import { materials, guardOrder, mv, labelBox } from "../rim/model";
import { bounds, group, severity, labels, envelope } from "./model";

export function Bands({ zero, one }: { zero: number[]; one: number[] }) {
  const base = Math.min(zero[0], one[0]),
    len = Math.max(zero[1], one[1]) - base || 1;
  return (
    <figure>
      {[[...zero], [...one]].map(([a, b], i) => (
        <div key={i} style={{ margin: "18px 0", color: inks[i] }}>
          <div>
            {["아래 전하 없음", "아래 전하 있음"][i]} · {f(a, 4)}~{f(b, 4)} pC
          </div>
          <div style={{ height: "16px", background: "#222e38", marginTop: "7px", borderRadius: "5px" }}>
            <div
              style={{
                marginLeft: ((a - base) / len) * 100 + "%",
                width: ((b - a) / len) * 100 + "%",
                minWidth: "2px",
                height: "100%",
                borderRadius: "4px",
                background: inks[i],
              }}
            />
          </div>
        </div>
      ))}
      <figcaption>
        아래 고리에서 읽을 수 있는 전하 구간입니다. 가로축을 공유합니다. 두 구간이 겹치면 지금 설정한 영향과
        오차를 이 방식으로 분리하기 어렵습니다.
      </figcaption>
    </figure>
  );
}
export function Gate() {
  const [glass, pick] = useState("sheet"),
    [kind, choose] = useState("base"),
    [n, level] = useState(0);
  const [gate, guard] = useState(0.1),
    [m, film] = useState(1),
    [e, noise] = useState(0.05),
    [r, ref] = useState(0);
  const [i, ac] = useState("active"),
    [rad, step] = useState(2);
  const { a, bad, count } = group(glass, kind, n, rad * 5),
    feed = i === "active" ? 0.0005 : 0;
  const y = (gate * r) / 100,
    allowed = bounds(a, gate, m, feed),
    signal = envelope(a, y, m, e, feed);
  return (
    <div className={s.plot}>
      <h3>원판 값에 따라 달라지는 고리의 판독 구간</h3>
      <div className={s.panes}>
        <Choice name="바깥 고리 시편" value={glass} options={materials} onChange={pick} />
        <Choice
          name="원판을 작게 유지하는 방법"
          value={i}
          options={{ passive: "전압 없이 조건에 맞는 기록만 선택", active: "전압 인가 · 최대 1 V" }}
          onChange={ac}
        />
        <Choice name="추가 편차" value={kind} onChange={choose} options={labels} />
        {kind !== "base" && (
          <Range
            name="편차 범위"
            min={0}
            max={1}
            value={n}
            onChange={level}
            format={(j) => severity(kind, j)}
          />
        )}
        <Range
          name="자리 오차"
          min={0}
          max={2}
          value={rad}
          onChange={step}
          format={(j) => (j ? "±" + j * 5 + " µm" : "한 위치")}
        />
        <Range
          name="허용할 원판 값의 최대 크기"
          min={0}
          max={2}
          step={0.05}
          value={gate}
          onChange={guard}
          unit="pC"
        />
        <Range name="젖은 곳의 전위 편차" min={0} max={10} step={0.1} value={m} onChange={film} unit="mV" />
        <Range
          name="각 단자에 허용할 오차"
          min={0}
          max={0.1}
          step={0.001}
          value={e}
          onChange={noise}
          unit="pC"
        />
      </div>
      {bad ? (
        <p className={s.warn} role="status">
          {f(bad.h)} mm에서 접촉선 하나가 아직 고정된 조건이 있습니다. 양쪽이 모두 움직이기 시작해야 하므로
          판정하지 않습니다. 자리 오차나 편차를 줄여 다시 확인하세요.
        </p>
      ) : (
        <>
          <p className={s.quiet}>
            간격 2.25 mm 주변 {count}개 조건을 함께 넣었습니다. 아직 기준 원판 값을 모르더라도 허용 범위에
            들어온 모든 기록을 구별하려면 아래 경계보다 오차가 작아야 합니다.
          </p>
          <div className={p.two}>
            <div className={p.result}>
              <strong>오차 경계</strong>
              <output>{f(allowed.e, 5)} pC</output>
              <span>{allowed.e > e ? "계산한 조건에서 구분 가능" : "모든 경우의 구분은 보장 못함"}</span>
            </div>
            <div className={p.result} data-side="1">
              <strong>남은 여유</strong>
              <output>{f(allowed.e - e, 5)} pC</output>
              <span>계산한 경계에서 입력 오차를 뺀 값</span>
            </div>
          </div>
          <Range
            name="측정한 아래 원판"
            min={-100}
            max={100}
            value={r}
            onChange={ref}
            format={(j) => f((gate * j) / 100, 4) + " pC"}
          />
          <Bands {...signal} />
          <p className={signal.zero[1] < signal.one[0] ? s.status : s.warn}>
            {signal.zero[1] < signal.one[0]
              ? "이 원판 값에서는 아래 고리 " +
                f((signal.zero[1] + signal.one[0]) / 2, 4) +
                " pC를 기준으로 두 구간을 나눌 수 있습니다."
              : "이 원판 값에서는 두 구간이 겹치거나 맞닿습니다."}{" "}
            이 구간 밖의 기록은 가정과 맞지 않으므로 다시 확인합니다.
          </p>
          <Metrics
            items={[
              ["보정 계수 최솟값", short(Math.min(...a.map((r) => r.alpha)))],
              ["최댓값", short(Math.max(...a.map((r) => r.alpha)))],
              ["고리에서 최소 차이", short(Math.min(...a.map((r) => r.signal))), "pC"],
            ]}
          />
        </>
      )}
      <p className={s.quiet}>
        ‘각 항목을 한 가지씩’은 질량, 각도, 반지름, 유전율, 두께를 개별적으로 바꾼 결과를 함께 봅니다. 여러
        오차가 한 시편에 동시에 나타나는 시험은 별개입니다. 전압을 걸면 배선에 남은 결합 0.5 fF에 대해 단자별
        0.0005 pC를 더 잡습니다.
      </p>
    </div>
  );
}
export function GridSearch() {
  const [glass, pick] = useState("sheet"),
    [j, set] = useState(1);
  const a = guardOrder(glass, j),
    best = a[0];
  return (
    <div className={s.plot}>
      <h3>젖은 면의 영향이 크면 고리도 달라집니다</h3>
      <div className={s.panes}>
        <Choice name="비교 시편" options={materials} value={glass} onChange={pick} />
        <Range
          name="가정한 전위 편차"
          min={0}
          max={mv.length - 1}
          value={j}
          onChange={set}
          format={(k) => mv[k] + " mV"}
        />
      </div>
      <p>
        156개 중 {a.filter((z) => z.allowed[j] > 0.05).length}개가 오차 0.05 pC를 견딥니다. 가장 여유 있는
        후보는 {labelBox(best)}입니다.
      </p>
      <Grid
        heads={["폭 / 바깥 거리 / 원판 (µm)", "고리 최솟값 (pC)", "영향 (pC/mV)", "오차 경계 (pC)"]}
        rows={a
          .slice(0, 5)
          .map((r) => [labelBox(r), f(r.signal, 5), f(0.001 * r.pattern, 5), f(r.allowed[j], 5)])}
      />
      <p className={s.quiet}>
        세 간격 2.24, 2.25, 2.26 mm와 원판 ±0.10 pC, 최대 1 V로 비교했습니다. 폭은 금속 부분만의 너비, 바깥
        거리는 처음 반지름에서 바깥 틈 중심까지, 원판은 첫 틈 중심의 반지름입니다. 영향 열에는 젖은 면
        전체에서 1 mV당 가능한 최대 변화를 표시합니다.
      </p>
    </div>
  );
}
