"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import { Grid } from "../../lab/ui";
import s from "../../study/study.module.css";
import p from "../rings/panel.module.css";
import css from "./field.module.css";
import { Trace, short, f } from "../charts";
import { gaps, bounds, table, readpoints, windows, schemes, ion, exc } from "./model";
import refines from "../rim-refinement.json";

function location(h: number, j: number) {
  return f(h) + " mm " + (j === 0 ? "아래" : "위");
}
const caption = (n: number) => (n < 0 ? "아래 − / 위 +" : "아래 − / 위 −");
export function Miss() {
  const [mask, glass] = useState("thin"),
    [plan, choose] = useState("pair"),
    [budget, cap] = useState(2),
    [err, limit] = useState(2);
  const [i, check] = useState(0);
  const [speed, rate] = useState(50);
  const M = table.caps[budget],
    eps = table.errors[err];
  const z = bounds(mask, plan, M, eps),
    w = z.example,
    refs = readpoints(mask, plan);
  const rows = Object.entries(schemes).map(([k, label]) => {
    const d = bounds(mask, k, M, eps);
    return [label + (k === plan ? " · 선택" : ""), f(d.example.volts, 3), f(d.ceiling, 3), f(d.peak)];
  });
  const signs = refs.map(([h, j]) => [location(h, j), f(w.read[gaps.indexOf(h)][j], 5)]);
  const other = refines.find(
    (a) => mask === "thin" && a.mesh === "fine" && a.mode === plan && a.cap === M && a.limit === eps,
  );
  const sum = z.terms.reduce((prev, [, , x]) => prev + x, 0),
    density = z.mu.reduce((a, b) => a + b) * M;
  const result =
    z.ceiling < exc
      ? "24개 위치에서 정지 전자 한 개가 한 번에 네온을 처음 들뜨게 할 에너지조차 얻기 어렵습니다."
      : z.ceiling < ion
        ? "한 번에 바닥상태로부터 직접 이온화하기에는 에너지가 모자랍니다."
        : w.volts >= ion
          ? "측정값이 작아도 직접 이온화 에너지보다 큰 전위차가 수식상 가능합니다. 실제로 전자가 이 차이를 모두 이용할 수 있는지는 별도 문제입니다."
          : "범위가 직접 이온화 기준을 가로지릅니다. 판정을 보류합니다.";
  return (
    <div className={s.plot}>
      <h3>모든 선택 신호가 0 근처였을 때</h3>
      <div className={s.panes}>
        <Choice name="전극과 유리" options={windows} value={mask} onChange={glass} />
        <Choice name="언제 어느 고리를 읽을까" options={schemes} value={plan} onChange={choose} />
        <Range
          name="처음 전하 밀도 상한"
          min={0}
          max={table.caps.length - 1}
          value={budget}
          onChange={cap}
          format={(k) => table.caps[k] + " µC/m²"}
        />
        <Range
          name="각 보정 신호의 절댓값 상한"
          min={0}
          max={table.errors.length - 1}
          value={err}
          onChange={limit}
          format={(k) => f(table.errors[k]) + " pC"}
        />
      </div>
      <p className={s.quiet}>
        검사 위치는{" "}
        {refs.length === 48
          ? "2.23~3.20 mm의 24곳에서 위아래 전부"
          : refs.map(([h, j]) => location(h, j)).join(", ")}
        입니다. 허용값에 영점 오차와 잡음, 보정 뒤 남는 오차까지 넣습니다. 기록이 허용값을 벗어나거나 처음
        밀도가 상한보다 큰 경우 이 결과는 쓸 수 없습니다.
      </p>
      <div className={p.two}>
        <div className={p.result}>
          <strong>가능한 예</strong>
          <output>{f(w.volts, 3)} V</output>
          <span>
            간격 {f(w.gap)} mm · {caption(w.sign)}
          </span>
        </div>
        <div className={p.result} data-side="1">
          <strong>최대의 상한</strong>
          <output>{f(z.ceiling, 3)} V</output>
          <span>
            간격 {f(z.peak)} mm · {caption(z.sign)}
          </span>
        </div>
      </div>
      <p className={s.warn}>
        {result} 두 수치는 모델 안에서 최대치가 놓이는 구간을 나타냅니다. 실제 전위차는 0일 수도 있습니다.
      </p>
      <Trace
        x={gaps}
        marker={i}
        cursor={check}
        series={[{ name: "가능한 최대 전위차의 상한", values: z.profile }]}
        label="판 간격별 전위차 상한"
        unit="V"
        dots
        baseline={ion}
      />
      <p className={s.quiet}>
        점선은 직접 이온화 에너지에 해당하는 전압입니다. 가로축은 판 사이 거리(mm)입니다. 점 사이의 선은
        읽기만 돕습니다.
      </p>
      <Range
        name="상한을 읽을 간격"
        min={0}
        max={gaps.length - 1}
        value={i}
        onChange={check}
        format={(k) => f(gaps[k]) + " mm"}
      />
      <div className={css.data}>
        <div className={css.item}>
          이 위치의 상한<b>{f(z.profile[i], 3)} V</b>
        </div>
        <div className={css.item}>
          예시에서 검사한 {refs.length}개 신호 중 최대 크기<b>{short(w.max_read)} pC</b>
        </div>
      </div>
      <Grid heads={["읽는 방법", "가능한 예 (V)", "최대의 상한 (V)", "상한 위치 (mm)"]} rows={rows} />
      {other && (
        <p className={s.quiet}>
          접촉선과 기체 계산점을 늘리고 수명 구간을 두 배로 나눈 결과, 같은 조건의 최대치는{" "}
          {f(other.realized, 3)}~{f(other.bound, 3)} V 안에 있습니다. 두 계산은 각각 자신의 격자 안에서
          성립합니다.
        </p>
      )}
      <details>
        <summary>가장 큰 상한을 확인하는 계산</summary>
        <p>
          면별 한도와 각 신호 한도에 아래 계수를 곱해 합합니다. 이 수는 {f(z.peak)} mm, {caption(z.sign)}{" "}
          조건에서 모든 수명 구간을 포함하도록 구했습니다. 다른 간격과 부호에는 별도 계수를 씁니다.
        </p>
        <p className={s.mono}>
          {M} × ({f(z.mu[0], 7)} + {f(z.mu[1], 7)}) + {eps} × {f(sum, 5)} ≈ {f(density, 4)} +{" "}
          {f(sum * eps, 4)} ≈ {f(z.ceiling, 4)} V
        </p>
        <Grid
          heads={["측정 위치", "절댓값 계수 (V/pC)"]}
          rows={z.terms.map(([h, j, v]) => [location(h, j), f(v, 7)])}
        />
        <p className={s.quiet}>
          표는 0이 아닌 계수만 보여 줍니다. 계산은 반올림 전 값을 썼습니다. 서로 다른 조건의 계수를 섞어 쓸 수
          없습니다.
        </p>
      </details>
      <details>
        <summary>검사에 걸리지 않는 전하 분포 한 가지</summary>
        <p>
          각 줄은 해당 면의 모든 새 자리에서 같은 크기로 시작하고 정해진 거리만큼 판이 움직이면 사라집니다. 그
          전까지 남은 줄을 더하면 한 지점에서 시간에 따라 남은 전하가 됩니다.
        </p>
        <Range name="예시의 속도 환산" min={5} max={50} step={5} value={speed} unit="mm/s" onChange={rate} />
        <Grid
          heads={["유리", "크기 (µC/m²)", "남는 거리 (µm)", "환산 시간 (ms)"]}
          rows={w.atoms.map(([j, v, q]) => [
            j === 0 ? "아래 −" : w.sign < 0 ? "위 +" : "위 −",
            short(q!),
            v === null ? "계속" : short(v),
            v === null ? "계속" : short(v / speed),
          ])}
        />
        <p>
          이 분포로 계산한 신호입니다. 상한을 만드는 계수와 가능한 예를 만드는 분포는 서로 다른 최적화
          문제에서 얻습니다.
        </p>
        <Grid heads={["읽은 위치", "보정 신호 (pC)"]} rows={signs} />
      </details>
    </div>
  );
}
