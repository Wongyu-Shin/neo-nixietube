"use client";
import { useState } from "react";
import { Range, Choice, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";

import { Trace, Bars, f, num, pct, inks } from "../charts";
import { get, groups, guide, times, type Curve, labels, curves, ledger } from "./model";
export function Delay() {
  const [key, set] = useState("clear"),
    [i, change] = useState(1);
  const z = groups.find((a) => a.name === key)!;
  const g = (i + 2) * 0.01,
    d = z.double[i];
  const ages = [0.25, 0.5, 1, 2, 3, 5, 10, 20, 40, 60, 120];
  return (
    <div className={s.plot}>
      <h3>늦게 돌아온 이온까지 세기</h3>
      <div className={s.panes}>
        <Choice
          name="이온을 추적할 조건"
          value={key}
          options={Object.fromEntries(groups.map((t) => [t.name, guide[t.name]]))}
          onChange={set}
        />
        <Range
          name="이온당 새 전자 방출 확률"
          value={i}
          min={0}
          max={3}
          onChange={change}
          unit="%"
          format={(v) => String(v + 2)}
        />
      </div>
      <p className={s.quiet}>
        x = {z.x_mm} mm · {f(z.Q_pC, 2)} pC · 옆 경계 ±{z.side_mm} mm · 위 {z.top_mm} mm · 격자 {z.h_mm} mm ·
        네온 {z.torr} Torr
      </p>
      <Metrics
        items={[
          ["배율", f(z.rho * g, 3), "배"],
          ["절반이 돌아오기까지", f(z.p50_us, 2), "µs"],
          ["평균 집단의 두 배 시간", d === null ? "증가 없음" : f(d, 3), d === null ? "" : "µs"],
          ["이온 귀환 비율", pct(z.returned / z.ions)],
        ]}
      />
      <Trace
        x={ages.slice(0, 8)}
        series={[
          {
            name: "돌아온 이온 중 누적 비율 (%)",
            values: ages.slice(0, 8).map((a) => z.cdf[times.indexOf(a)] * 100),
          },
        ]}
        label="최초 전자 출발부터 귀환까지"
        unit="µs"
        ticks={[0.25, 3, 5, 10, 15, 20]}
      />
      <Trace
        x={Array.from({ length: 20 }, (_, a) => a + 1)}
        series={[
          {
            name: "세대까지 후손이 하나라도 남을 모형 확률 (%)",
            values: z.generation[i].map((v) => v * 100),
          },
        ]}
        label="후속 전자 세대"
        unit="세대"
        ticks={[1, 5, 10, 15, 20]}
      />
      <p className={s.status}>
        시작 전자 {num(z.starts)}개가 만든 양전하 {num(z.ions)}개 중 {num(z.returned)}개가 지정 영역에
        돌아왔습니다. 귀환 시각의 가운데 80%는 {f(z.p10_us)} ~ {f(z.p90_us)} µs입니다. 95% 재표집 배율은{" "}
        {f(z.lo * g, 3)} ~ {f(z.hi * g, 3)}입니다.
      </p>
      <p className={s.quiet}>
        첫 그래프의 가로축은 시간을, 둘째 그래프는 세대를 셉니다. 두 배 시간은 50개 구역 안에서 같은 전기장이
        계속된다고 본 평균 성장 척도입니다. 하나의 경로가 두 배가 될 시각을 지정하지 않습니다.
      </p>
    </div>
  );
}
export function TimeSeries() {
  const [k, select] = useState<Curve>("one0"),
    [time, seek] = useState(111);
  const series = curves[k],
    z = get(k),
    i = Math.min(time, series.t.length) - 1;
  const many = z.weight * z.samples > 1;
  const name = many
    ? `시작 전하 ${num(z.samples * z.weight)}개를 ${z.samples}묶음으로 한꺼번에 둡니다.`
    : `시작 전자 하나입니다. 난수 시작값은 ${z.seed}입니다.`;
  const x = series.t;
  return (
    <div className={s.plot}>
      <h3>한 경로가 자라서 사라질 때까지</h3>
      <Choice
        name="방전 경로"
        options={labels}
        value={k}
        onChange={(n) => {
          select(n as Curve);
          seek(n.startsWith("one") ? 111 : 60);
        }}
      />
      <p className={s.quiet}>
        {name} 네온 {z.p} Torr · γ {pct(z.gamma, 0)} · x = {z.x} mm · {z.q} pC
      </p>
      <Trace
        x={x}
        series={[
          { name: "남은 양전하", values: series.ions },
          { name: "남은 전자", values: series.electrons },
        ]}
        label="동시에 남은 수 · 로그 축, 0은 바닥"
        logarithm
        floor={1}
        marker={i}
        cursor={(v) => seek(v + 1)}
        unit="µs"
      />
      <Trace
        x={x}
        series={[{ name: "직접 들뜬 3p 원자 수 · 구간마다", values: series.light }]}
        label="각 시각 직전 약 1 µs의 들뜸"
        unit="µs"
        marker={i}
        cursor={(v) => seek(v + 1)}
      />
      <Range
        name="경로를 읽을 시각"
        min={1}
        max={series.t.length}
        value={i + 1}
        onChange={seek}
        unit="µs"
        format={(v) => f(x[v - 1], 2)}
      />
      <Metrics
        items={[
          ["양전하", num(series.ions[i]), "개"],
          ["전자", num(series.electrons[i]), "개"],
          ["전위 폭", f(series.volts[i], 2), "V"],
          ["바닥 순전하", f(series.glass[i], 3), "pC"],
        ]}
      />
      <p className={s.status}>
        금속 {f(series.metal[i], 4)} pC, 바깥으로 이동한 순전하 {f(series.external[i], 4)} pC입니다.{" "}
        {z.feedback !== "full"
          ? "이 조건은 바닥과 금속의 전하만 전기장에 되돌립니다."
          : "전극 역할을 하는 금속, 유리와 기체 속 전하를 모두 갱신했습니다."}
      </p>
      <p className={s.quiet}>
        가로축 끝 {f(z.duration)} µs에는 {num(z.remaining)}개의 양전하와 {num(z.electrons)}개의 전자가
        남습니다.{" "}
        {many
          ? "다수 출발 계산은 전자가 이미 충분할 때의 민감도 비교입니다. 단일 전자의 성장 확률과 직접 비교할 수 없습니다."
          : "각 단계의 전기장을 다시 풀기 때문에 고정 전기장에서 출발한 같은 난수 경로와 달라질 수 있습니다."}
      </p>
    </div>
  );
}
export function Energy() {
  const [key, set] = useState("one0"),
    z = get(key),
    balance = ledger(z)!;
  return (
    <div className={s.plot}>
      <h3>사라진 전기 에너지가 도착한 곳</h3>
      <Choice
        name="에너지를 검산할 경로"
        options={Object.fromEntries(Object.entries(labels).filter(([k]) => k !== "cloud"))}
        value={key}
        onChange={set}
      />
      <Bars
        rows={[
          { name: "이온이 받은 일", v: z.work_ion },
          { name: "전자가 받은 일", v: z.work_e, color: inks[1] },
          { name: "직접 3p 가시광", v: z.flash_pJ, color: inks[2] },
        ]}
        format={(v) => f(v, 2)}
      />
      <p className={s.quiet}>
        단위는 pJ입니다. 가시광은 전자가 받은 에너지 중 일부로부터 나옵니다. 위 세 막대를 더하지 않습니다.
      </p>
      <Metrics
        items={[
          ["전기장 감소", f(z.drop_pJ!, 2), "pJ"],
          ["직접 발광", f(z.flash_pJ, 3), "pJ"],
          ["감소분 중 빛", pct(balance.visible, 3)],
          ["시간 분할 보정", f(z.defect!, 4), "pJ"],
        ]}
      />
      <p>
        처음 {f(z.initial_pJ / 1000, 3)} nJ에서 {f(z.end_pJ! / 1000, 3)} nJ까지 줄었습니다. 한 시간 단계에서
        이전 전기장을 사용해 계산한 이온과 전자의 일에서, 그 사이 바뀐 전하와 전위 곱의 절반을 빼면{" "}
        {f(balance.electrical, 3)} pJ입니다.
      </p>
      <details>
        <summary>전자 에너지를 따로 세어 맞추기</summary>
        <p>
          비탄성 충돌 등에 {f(z.collision_loss, 4)} pJ, 경계로 흡수된 운동에너지에 {f(z.e_absorbed, 4)} pJ,
          끝에 남은 전자에 {f(z.e_final, 4)} pJ, 경계 도달 처리에 {f(z.contact_pJ, 4)} pJ가 들어갑니다. 시작
          운동에너지 {f(z.launch_pJ, 4)} pJ를 빼고 이온이 받은 일과 분할 보정을 포함하면{" "}
          {f(balance.accounted, 3)} pJ입니다. 화면값은 반올림했습니다.
        </p>
      </details>
    </div>
  );
}
