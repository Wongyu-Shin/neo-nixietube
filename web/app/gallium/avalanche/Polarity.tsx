"use client";
import { useState } from "react";
import { Choice, Range, Metrics } from "../../study/Controls";
import s from "../../study/study.module.css";
import data from "../polarity.json";
import { total } from "./chain";

const options = {
  "0": "한 장 1 mm · 100 pC",
  "1": "한 장 1 mm · 135 pC",
  "2": "틈 0.05 mm · 100 pC",
  "3": "틈 1.60 mm · 100 pC",
};
type Stats = (typeof data.details)[number];

function Map({ item, metal }: { item: Stats; metal: boolean }) {
  const [cell, pick] = useState(metal ? 0 : 2);
  const max = Math.max(...item.ions);
  const selected = (v: number) => (cell === v ? "2px solid #fceccb" : "2px solid transparent");
  const portion = 100 * item.fraction[cell];
  const p = total(item.M[cell]);
  return (
    <>
      <p className={s.quiet}>
        {metal
          ? "방울의 표면을 평면에 펼쳤습니다. 위쪽 줄은 꼭대기 근처, 아래쪽은 유리 근처입니다. 왼쪽은 자국을 마주 보고 오른쪽은 이동 방향입니다."
          : "자국을 위에서 봅니다. 중심에서 가장자리까지 절반씩 합쳤습니다. 왼쪽은 먼 쪽, 오른쪽은 금속에 가장 가까운 쪽입니다."}
      </p>
      <div
        aria-label="첫 전자의 출발 위치에 따른 평균 이온 전하"
        style={{ display: "grid", gridTemplateColumns: "repeat(5,minmax(0,1fr))", gap: 4 }}
      >
        {item.ions.map((_, i) => {
          const j = metal ? 5 * (2 - Math.floor(i / 5)) + (i % 5) : i;
          const v = item.ions[j];
          return (
            <button
              key={j}
              onClick={() => pick(j)}
              aria-pressed={cell === j}
              aria-label={
                "위에서 " + (Math.floor(i / 5) + 1) + "행 " + ((i % 5) + 1) + "열 · 이온 전하 " + v.toFixed(3)
              }
              style={{
                font: "clamp(11px,2.5vw,16px) var(--mono)",
                border: selected(j),
                borderRadius: 6,
                minHeight: 49,
                color: "#f5f9fc",
                background: `rgb(${25 + 150 * Math.sqrt(v / max)},${36 + (27 * v) / max},42)`,
                padding: "2px 1px",
              }}
            >
              {v.toFixed(2)}
            </button>
          );
        })}
      </div>
      <Metrics
        items={[
          ["이 구역의 면적 비", portion.toFixed(1), "%"],
          ["3p 들뜸/출발", item.light[cell].toFixed(2)],
          ["돌아온 이온 전하/출발", p.toFixed(2)],
        ]}
      />
      <p className={s.quiet}>
        색은 이 지도 안에서 가장 큰 값에 맞췄습니다. 칸을 누르면 여기서 나온 전자 하나가 만드는 첫 묶음의
        결과가 나옵니다. 돌아온 전하는 도착 위치를 가리지 않고 합쳐서 셉니다.
      </p>
    </>
  );
}

export default function Polarity() {
  const [scenario, choose] = useState("0"),
    [positive, flip] = useState(true),
    [glass, a] = useState(0.03),
    [metal, b] = useState(0.03);
  const index = +scenario * 2 + Number(positive),
    r = data.rows[index];
  const active = positive ? metal : glass;
  return (
    <div className={s.plot}>
      <Choice name="유리와 잔류 전하" options={options} value={scenario} onChange={choose} />
      <div className="picks">
        <button aria-pressed={!positive} onClick={() => flip(false)}>
          유리 −　금속 ＋
        </button>
        <button aria-pressed={positive} onClick={() => flip(true)}>
          유리 ＋　금속 −
        </button>
      </div>
      <h3>{positive ? "금속에서 시작한 전자" : "유리에서 시작한 전자"}가 만드는 이온 전하</h3>
      <Map key={index} item={data.details[index]} metal={positive} />
      <div className={s.panes}>
        <Range
          name="가정한 유리 γ"
          min={0}
          max={0.15}
          step={0.001}
          value={glass}
          onChange={a}
          format={(x) => x.toFixed(3)}
        />
        <Range
          name="가정한 금속 γ"
          min={0}
          max={0.15}
          step={0.001}
          value={metal}
          onChange={b}
          format={(x) => x.toFixed(3)}
        />
      </div>
      <Metrics
        items={[
          ["모든 출발점의 평균 이온 전하", r.ions.toFixed(2)],
          ["15구역에서 필요한 γ", (1 / r.rho).toFixed(3)],
          ["선택한 부호의 γρ", (active * r.rho).toFixed(3)],
        ]}
      />
      <p className={s.quiet}>
        같은 장치에서 유리가 음전하면 γρ = {(glass * data.rows[+scenario * 2].rho).toFixed(3)}, 금속이
        음전하면 {(metal * data.rows[+scenario * 2 + 1].rho).toFixed(3)}입니다. 양이온 한 단위가 실제로 전자를
        얼마나 방출시키는지는 유리와 산화막에 대해 각각 측정해야 합니다.
      </p>
    </div>
  );
}
