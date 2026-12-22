"use client";

import { useState } from "react";
import ion from "./gain.json";
import { readGain, criterion, percentage, reference, estimateOrder } from "./model";
import { Range, Choice, Metrics } from "../study/Controls";
import { Numerals } from "./Plate";
import s from "../study/study.module.css";

const fmt = (n: number) => (Number.isFinite(n) ? n.toFixed(3) : "산출 불가");
const options = (xs: number[], unit: string) =>
  Object.fromEntries(xs.map((x) => [String(x), x + " " + unit]));

export function Gain() {
  const [gas, mix] = useState(1),
    [volts, setV] = useState(120),
    [pressure, setP] = useState(40),
    [cost, setC] = useState(0);
  const [d, select] = useState(8),
    [gamma, setG] = useState(0.05);
  const rows = readGain(gas, volts, pressure, cost),
    value = rows[d];
  const need = Math.log1p(1 / gamma);
  const worst = Math.max(...rows.map((t) => t.strict));
  const y = (v: number) => 213 - v * 42;
  const av = ion.table[gas ? "xe" : "ne"];
  const pos = (v: number) => 60 + (Math.log10(v) - 0.2) * 222;
  const trace = av[0]
    .map((v, i) => (i ? "L" : "M") + pos(v).toFixed(2) + " " + y(av[1][i]).toFixed(2))
    .join(" ");
  const E = volts / pressure / 0.15;
  return (
    <div className={s.plot}>
      <div className={s.panes}>
        <Choice
          name="기체 자료"
          value={String(gas)}
          options={{ "0": "순수 Ne", "1": "Ne + Xe 0.01%" }}
          onChange={(v) => mix(+v)}
        />
        <Choice
          name="전극 전압"
          value={String(volts)}
          options={options(ion.volts, "V")}
          onChange={(v) => setV(+v)}
        />
        <Choice
          name="논문의 환산 압력 p₀"
          value={String(pressure)}
          options={options(ion.pressures, "Torr")}
          onChange={(v) => setP(+v)}
        />
        <Choice
          name="처음 이온화에서 제외"
          value={String(cost)}
          options={{ "0": "제외 없음", "15": "처음 15 V" }}
          onChange={(v) => setC(+v)}
        />
      </div>
      <Numerals digit={d} select={select} />
      <Range
        name="2차 방출 계수 가정 γ"
        min={0.01}
        max={0.8}
        step={0.005}
        value={gamma}
        onChange={setG}
        format={fmt}
      />
      <div className={s.plate}>
        <svg viewBox="0 0 608 335" role="img" aria-label="숫자마다 필요한 이온화 적분과 계산 범위">
          {Array.from({ length: 7 }, (_, j) => (
            <g key={j}>
              <path d={"M" + (60 + j * 83) + " 19v286"} stroke="#222c36" />
              <text x={60 + j * 83} y={326} fontSize={14} textAnchor="middle">
                {j}
              </text>
            </g>
          ))}
          {rows.map((r, j) => {
            const left = (v: number) => 60 + v * 83;
            const y = j * 28 + 34;
            return (
              <g key={j} opacity={d === j ? 1 : 0.72}>
                <text
                  x="31"
                  y={y + 5}
                  textAnchor="middle"
                  data-emphasis={d === j ? "yes" : undefined}
                  fontSize={d === j ? 19 : 15}
                >
                  {j}
                </text>
                <path
                  d={"M60 " + y + "H" + left(r.center)}
                  stroke={d === j ? "#ff9a5f" : "#86b1c6"}
                  strokeWidth="12"
                />
                <path
                  d={"M" + left(r.center) + " " + y + "H" + left(r.capped)}
                  stroke="#e4ccb0"
                  strokeWidth="12"
                  strokeDasharray="2 3"
                />
              </g>
            );
          })}
          <path d={"M" + (60 + need * 83) + " 12v293"} stroke="#f1d4bd" strokeWidth="1.6" />
        </svg>
      </div>
      <div className={s.legend}>
        <span>
          <i style={{ background: "#ff9a5f" }} />
          선택한 숫자의 중앙값
        </span>
        <span>
          <i style={{ background: "#e4ccb0" }} />
          빗금은 빈 구간에 최댓값 적용
        </span>
        <span>세로선은 필요한 값 {fmt(need)}</span>
      </div>
      <Metrics
        items={[
          ["현재 필요한 γ", fmt(value.strict)],
          ["빈 구간에 최댓값 적용", fmt(value.optimistic)],
          ["열 숫자 중 가장 큰 γ", fmt(worst)],
        ]}
      />
      <p aria-live="polite" className={value.cover < 0.8 ? s.warn : s.status}>
        {value.cover === 0
          ? "중앙 경로에서 표가 다루는 구간이 부족합니다."
          : criterion(value.center, value.capped, gamma)}
        . 이온화 적분 중앙값 {fmt(value.center)}, 경로의 하위 5%와 상위 5% 경계는 {fmt(value.lo)}와{" "}
        {fmt(value.hi)}입니다.
      </p>
      <p>
        입력 전압 중 자료로 계산한 몫은 경로별 중앙값 {percentage(value.cover)}입니다. 가장 적게 계산한 경로는{" "}
        {percentage(value.minCover)}입니다.{" "}
        {value.minCover < 0.8
          ? "빈 구간이 큰 경로가 포함됐습니다. 표 바깥인 부분은 별도 측정이 필요합니다."
          : ""}
      </p>
      <details>
        <summary>금속 가까이서 전기장이 강할수록 늘 유리할까</summary>
        <p>
          세로축은 전자 한 개가 전위차 100 V를 따라 이동할 때의 이온화 적분, 가로축은 전기장을 환산 압력으로
          나눈 값입니다. 숫자가 10배씩 증가하는 로그 눈금을 썼습니다. 점선은 1.5 mm 평행판으로 단순화했을 때의
          값입니다. 막대그래프는 실제 모양의 비균일한 장을 따라 적분했습니다.
        </p>
        <svg viewBox="0 0 617 266" role="img" aria-label="환산 전기장과 이온화 효율의 관계">
          {[0, 1, 2, 3, 4].map((v) => (
            <g key={v}>
              <text fontSize={15} x={41} y={y(v) + 5}>
                {v}
              </text>
              <path d={"M60 " + y(v) + "h500"} stroke="#303b42" />
            </g>
          ))}
          {[2, 5, 10, 20, 50, 100, 200].map((v) => (
            <text key={v} x={pos(v)} y={240} textAnchor="middle" fontSize={15}>
              {v}
            </text>
          ))}
          <path d={trace} fill="none" stroke="#89d3ec" strokeWidth={2.5} />
          {av[0].map((v, i) => (
            <circle key={v} cx={pos(v)} cy={y(av[1][i])} r="3" fill="#99d8ec" />
          ))}
          <path d={"M" + pos(E) + " 27v185"} stroke="#ff9b60" strokeWidth={1.8} strokeDasharray="4 4" />
          <text x="40" y="17" fontSize="15">
            100 η
          </text>
          <text x="450" y="262" fontSize="14">
            E/p₀ · V/(cm Torr)
          </text>
        </svg>
        <p>
          평행판 기준 E/p₀ = {E.toFixed(2)} V/(cm Torr)입니다.{" "}
          {E < av[0][0] || E > av[0].at(-1)! ? "문헌에서 가져온 점들의 범위를 벗어났습니다." : ""} 숫자 {d}의
          출발점 {reference.digits[d].total}개 가운데 {reference.digits[d].kept}개의 경로를 사용했습니다.
        </p>
      </details>
    </div>
  );
}

export function Price() {
  const [quote, q] = useState(""),
    [shipping, supply] = useState("4000"),
    [jig, support] = useState(""),
    [limit, cap] = useState("50000"),
    [n, qty] = useState(1);
  const won = (v: number) => v.toLocaleString("ko-KR") + "원";
  const known = [quote, shipping, jig, limit].every((t) => /^\d{1,9}$/.test(t));
  const cost = known ? estimateOrder(+quote, +shipping, +jig, n) : null;
  const inputs: [string, string, (x: string) => void][] = [
    ["금속판 한 주문 전체", quote, q],
    ["배송 합계", shipping, supply],
    ["출력·고정구·검사비 합계", jig, support],
    ["이번 지출 한도", limit, cap],
  ];
  const budget = Math.floor((+limit * 100) / 115) - Number(shipping) - Number(jig);
  const ceiling = [shipping, jig, limit].every((t) => /^\d{1,9}$/.test(t));
  return (
    <div className={s.budget}>
      <h3>가공 견적을 받았다면</h3>
      {inputs.map(([name, value, set]) => (
        <label key={name}>
          {name} (원)
          <input
            type="number"
            value={value}
            min="0"
            max="999999999"
            inputMode="numeric"
            placeholder="미확인"
            onChange={(e) => set(e.target.value)}
          />
        </label>
      ))}
      <Range name="한 주문의 사용 가능 세트" min={1} max={10} value={n} onChange={qty} />
      <Metrics
        items={[
          ["주문 전체와 예비비", cost ? won(cost.all) : "미확인"],
          ["한 세트당", cost ? won(cost.one) : "미확인"],
          ["가능한 금속판 상한", !ceiling ? "미확인" : budget >= 0 ? won(budget) : "없음"],
        ]}
      />
      <p className={s.status}>
        {!cost
          ? "부가세 포함 가공비와 고정구·검사비 등 빈칸을 채우면 한도와 비교합니다. 지출이 없는 항목은 0을 입력합니다."
          : cost.all > +limit
            ? "이번 지출 한도를 넘습니다. 세트당 비용이 작아도 전체 결제액을 먼저 봅니다."
            : "금속 모형 단계의 지출 한도 안입니다. 방전 제품 비용은 별도입니다."}
      </p>
      <p className={s.quiet}>
        예비비 15%와 1회 한도 5만 원, 배송비 4천 원은 변경 가능한 가정입니다. 종이·필름 시험과 금속 의뢰는
        별도 지출로 봅니다. 기밀 용기, 단자, 가스 작업, 검사와 구동 회로 비용은 포함하지 않습니다.
      </p>
    </div>
  );
}
