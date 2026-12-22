"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import { f } from "../charts";
import p from "./panel.module.css";
import data from "../rings.json";
import sweep from "../rings-sweep.json";
import flex from "../rings-flex.json";
import { devices, readable } from "./model";
import { Fragment } from "react";

const steps = ["0.05", "0.10", "0.17", "0.50", "1.00"];
const slots = [0.02, 0.04, 0.08];
const widths = [0.15, 0.3, 0.45];
const margins = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3];

export function Selection() {
  const [grade, k] = useState("4.6"),
    [thick, t] = useState("0.10"),
    [slot, setSlot] = useState(0),
    [width, setWidth] = useState(1);
  const [limit, max] = useState(0.6),
    [sep, mode] = useState(true);
  const [row, pick] = useState(3),
    [col, at] = useState(4);
  const groups = sweep.sets.find((g) => g.k === +grade)!.by_mask;
  const vals = (r: (typeof groups)[number]) => (sep ? r.values : r.joined);
  const valid = (n: number | null) => n !== null && n <= limit;
  const earliest = (r: (typeof groups)[number]) => sweep.h.find((_, i) => vals(r).slice(i).every(valid));
  const matching = groups.filter(
    (g) => g.mask[0] === +thick && g.mask[1] === slots[slot] && g.mask[3] === widths[width],
  );
  const detail = matching[row];
  const count = groups.filter((r) => valid(vals(r)[col])).length;
  const all = groups.filter((r) => earliest(r) !== undefined);
  const unit = (v: number) => f(v * 1000, 0) + " µm";
  return (
    <div className={s.plot}>
      <h3>전극 위치와 판 간격을 바꿔 오차를 비교합니다</h3>
      <div className={s.panes}>
        <Choice
          name="유리 두께"
          value={thick}
          options={Object.fromEntries(steps.map((t) => [t, t + " mm"]))}
          onChange={t}
        />
        <Choice
          name="상대유전율"
          value={grade}
          options={{ "4.6": "4.6 · 비교 기준", "6.7": "6.7 · 물성 대조" }}
          onChange={k}
        />
        <Range
          name="전극 사이 틈"
          min={0}
          max={2}
          value={slot}
          onChange={setSlot}
          format={(i) => unit(slots[i])}
        />
        <Range
          name="고리 폭과 한 틈의 합"
          min={0}
          max={2}
          value={width}
          onChange={setWidth}
          format={(i) => unit(widths[i])}
        />
        <Range name="허용 오차" min={0.1} max={3} step={0.05} value={limit} onChange={max} unit="µC/m²" />
        <Choice
          name="모형 오차"
          value={sep ? "sum" : "joined"}
          options={{ sum: "원인별 절댓값 합산", joined: "부호대로 더하기" }}
          onChange={(v) => mode(v === "sum")}
        />
      </div>
      <p className={s.quiet}>
        세로축은 처음 젖은 경계에서 고리 바깥 틈의 중심까지 안쪽으로 물린 거리입니다. 가로축은 판 사이의
        간격입니다. 단위는 모두 mm입니다. 색 칸을 누르면 값을 확인할 수 있습니다.
      </p>
      <div className={p.map}>
        <span>↘</span>
        {sweep.h.map((h) => (
          <span key={h}>{f(h, 1)}</span>
        ))}
        {matching.map((item, i) => (
          <Fragment key={i}>
            <span>{f(item.mask[2])}</span>
            {vals(item).map((n, j) => {
              const a =
                "여백 " + f(item.mask[2]) + " mm, 간격 " + f(sweep.h[j], 1) + " mm, 오차 " + readable(n);
              return (
                <button
                  type="button"
                  key={j}
                  aria-pressed={i === row && j === col}
                  title={a}
                  aria-label={a}
                  onClick={() => {
                    pick(i);
                    at(j);
                  }}
                  style={{ background: valid(n) ? "#22636b" : n === null ? "#232a32" : "#5a3832" }}
                >
                  {valid(n) ? "✓" : n === null ? "–" : "×"}
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>
      <p className={s.quiet}>✓ 목표 안　 × 목표 초과　 – 분리 한계 밖</p>
      <Metrics
        items={[
          ["현재 오차 상한", readable(vals(detail)[col]), "µC/m²"],
          ["현재 여백", unit(detail.mask[2])],
          ["현재 판 간격", f(sweep.h[col], 1), "mm"],
          ["이후 계속 통과", earliest(detail) !== undefined ? f(earliest(detail)!, 1) + " mm부터" : "없음"],
        ]}
      />
      <p className={s.status}>
        상대유전율 {grade}에서 조사한 270개 설계 중 간격 {f(sweep.h[col], 1)} mm에서 {count}개가 목표 안에
        듭니다. 마지막 3.2 mm까지 통과하는 구간이 있는 설계는 {all.length}개입니다.
      </p>
      <Grid
        heads={["유리 두께", "가장 이른 연속 통과", "그때 통과한 설계"]}
        rows={steps.map((s) => {
          const rows = all.filter((r) => r.mask[0] === +s);
          const begin = Math.min(...rows.map((r) => earliest(r)!));
          return [
            s + " mm",
            Number.isFinite(begin) ? f(begin, 1) + " mm" : "없음",
            rows.filter((r) => earliest(r) === begin).length + " / 54",
          ];
        })}
      />
      <p className={s.quiet}>
        ‘연속’은 뒤에 남은 표본 모두에서 통과했다는 뜻입니다. 3.2 mm 한 지점만 남은 경우도 포함합니다. 표본
        사이의 간격과 제작 편차는 추가 확인이 필요합니다.
      </p>
    </div>
  );
}

const testNames: Record<string, string> = {
  clean: "기준",
  wet2nm: "전기 두께 2 nm",
  wet20nm: "전기 두께 20 nm",
  wet200nm: "전기 두께 200 nm",
  wet1um: "전기 두께 1 µm",
  far: "바깥 경계 16 mm",
  shifted: "양면 시작각 134.15°",
  heavy: "0.55 g",
  light: "0.45 g",
  early: "후퇴각 134.15°",
  offsetLo: "위쪽만 시작각 변경",
  offsetHi: "아래쪽만 시작각 변경",
  micro: "중력 없음",
  glass67: "상대유전율 6.7",
  largeRef: "기준 원판 확대",
};
export function Stress() {
  const [label, change] = useState("fast"),
    [cond, pick] = useState("heavy");
  const selected = data.stress.filter((r) => r.mask === label && ["clean", cond].includes(r.condition));
  return (
    <div className={s.plot}>
      <h3>같은 전극에 다른 방울을 올려 본다면</h3>
      <div className={s.panes}>
        <Choice
          name="전극 배치"
          options={{ fast: devices.fast, thin: devices.thin }}
          value={label}
          onChange={change}
        />
        <Choice name="조건 하나 바꾸기" value={cond} onChange={pick} options={testNames} />
      </div>
      <Grid
        heads={["조건", "간격 mm", "아래 노출 mm²", "아래 유효 mm²", "아래 추정 배율", "오차 상한"]}
        rows={selected.map((r) => [
          testNames[r.condition],
          f(r.height, 1),
          f(r.dry_lo, 3),
          f(r.real_lo, 4),
          r.bounded ? f(r.response_lo, 4) : "보류",
          readable(r.separate_max),
        ])}
      />
      <p className={s.quiet}>
        배율은 아래에만 균일한 전하를 넣고 초기 전하를 0으로 둔 경우입니다. 1에 가까워도 오차 상한이 크면 쓰지
        않습니다. 오차 단위는 µC/m²입니다.
      </p>
      <p className={s.status}>
        {cond.startsWith("wet")
          ? "전기 두께는 막의 실제 두께를 상대유전율로 나눈 값입니다. 닿아 있는 부분에 균일한 직렬 용량만 추가했습니다. 산화막이 전자를 주고받거나 찢어지는 과정은 이 조건에서 바뀌지 않습니다."
          : cond === "heavy" || cond === "light"
            ? "빠른 판독 후보는 0.50 g 방울의 처음 젖은 자리에 맞췄습니다. 방울이 크면 고리가 계속 가려지고 작으면 아직 닿지 않은 유리까지 읽습니다."
            : cond === "largeRef"
              ? "중심 원판의 틈 중심을 반지름 1.25 mm에서 1.91 mm로 옮겼습니다. 기준 원판을 노출하면 지우려던 신호와 함께 표면 신호도 지워질 수 있습니다."
              : "한 각도와 무게를 여러 합금에 그대로 쓰면 같은 위치의 고리도 다른 부위를 읽습니다. 이 표는 전극 위치를 고정한 비교입니다."}
      </p>
    </div>
  );
}

export function Flex() {
  const [label, pick] = useState("fast"),
    [grade, set] = useState("4.6");
  const h = data.first[label as keyof typeof data.first];
  const rows = flex.filter((x) => x.mask === label && x.physical === h && x.k === +grade && x.level === 2.5);
  const cl = rows.find((x) => x.radius === 5 && x.support === "clamp")!;
  const pins: Record<string, string> = {
    clamp: "회전·밀림 고정",
    hinge: "회전 허용",
    slip: "회전·밀림 허용",
  };
  return (
    <div className={s.plot}>
      <h3>받침이 얼마나 가까워야 할까요</h3>
      <div className={s.panes}>
        <Choice
          name="고리 시편"
          value={label}
          onChange={pick}
          options={Object.fromEntries(Object.entries(devices).filter(([k]) => k !== "plate"))}
        />
        <Choice
          name="유리 전기 특성"
          value={grade}
          onChange={set}
          options={{ "4.6": "4.6 · 기준", "6.7": "6.7 · 대조" }}
        />
      </div>
      <Metrics
        items={[
          ["설정 간격", f(h, 1), "mm"],
          ["판이 평평하면", readable(cl.flat), "µC/m²"],
          ["고정 · 5 mm", readable(cl.separate_max), "µC/m²"],
        ]}
      />
      <Grid
        heads={["받침 반경", "가장자리", "첫 간격 증가", "현재 증가", "오차 상한"]}
        rows={rows.map((r) => [
          r.radius + " mm",
          pins[r.support],
          f((r.initial_gap - 2) * 1e3, 2) + " µm",
          f((r.gap - r.physical) * 1e3, 2) + " µm",
          readable(r.separate_max),
        ])}
      />
      <p className={s.quiet}>
        접촉선 높이에서 두 유리의 실제 거리와 지지대가 정한 거리의 차이입니다. 첫 간격은 2 mm, 현재 값은{" "}
        {f(h, 1)} mm입니다. 오차 단위는 µC/m²입니다. 두 경우 모두 금속막이나 접착제에 남은 응력과 배선이
        누르는 힘은 0으로 두었습니다.
      </p>
    </div>
  );
}
