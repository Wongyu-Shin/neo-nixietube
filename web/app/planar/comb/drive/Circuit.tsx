"use client";
import { useState } from "react";
import { Choice, Metrics, Range } from "../../../study/Controls";
import { Grid } from "../../../lab/ui";
import { Switch } from "../Charts";
import { Scope, cyan, orange, white, sample } from "./Scope";
import c from "../../comb-circuit.json";
import b from "../comb.module.css";
import { fmt } from "../model";

const options = {
  nominal: "기준",
  near: "짧은 선",
  long: "긴 선",
  low: "가벼운 부하",
  high: "무거운 부하",
  edge: "긴 선과 빠른 전환",
  flank: "느린 전환",
  weak: "1 kΩ으로 제한",
  fast: "22 Ω으로 제한",
  wait: "100 ns 공백",
  overlap: "공백 없음",
  reverse: "윗줄 선택",
  unheated: "차가운 열선",
  broken: "한 가닥 끊김",
};
export function Oscilloscope() {
  const [mode, select] = useState(0),
    [zoom, setZoom] = useState(0),
    [at, setAt] = useState(19500);
  const record = c.runs.filter((r) => r.wave)[mode];
  const z = record.driver;
  const samples = record.wave!.map((v) => [v[0] / 1000, ...v.slice(1)]);
  const min = zoom ? 19.6 : 0,
    max = zoom ? 21.6 : 40;
  const time = Math.min(max, Math.max(min, at / 1000));
  const [, row, idle, wire, mid, guard, , heater] = sample(samples, time);
  const lines = [
    [1, "숫자판", orange],
    [3, "열선 양끝", cyan],
    [2, "쉬는 판", white],
  ] as const;
  return (
    <>
      <Switch name="파형 예시" options={["기준", "긴 선에서 8 ns 전환", "공백 없음"]} value={mode} onChange={select} />
      <Switch
        name="회로 관찰 구간"
        options={["한 주기", "가열 종료 순간"]}
        value={zoom}
        onChange={(v) => {
          setZoom(v);
          setAt(v ? 20050 : 30000);
        }}
      />
      <Scope
        title="공통 단자 K를 기준으로 본 전압 · V"
        low={-4}
        high={28}
        unit="µs"
        min={min}
        max={max}
        precision={zoom ? 2 : 1}
        decimals={0}
        cursor={time}
        lines={lines.map(([k, name, color]) => ({ name, color, points: samples.map((r) => [r[0], r[k]]) }))}
      />
      <Range
        name="가열 시작부터"
        min={min * 1000}
        max={max * 1000}
        value={at}
        format={(v) => fmt(v / 1000, 3)}
        step={zoom ? 5 : 50}
        unit="µs"
        onChange={setAt}
      />
      <Metrics
        items={[
          ["선택한 판", fmt(row, 3), "V"],
          ["열선 중앙", fmt(mid, 3), "V"],
          ["쉬는 판", fmt(idle, 3), "V"],
          ["가림판", fmt(guard, 3), "V"],
        ]}
      />
      <p>
        이때 열선 양끝의 전압차는 {fmt(wire, 4)} V, 열선 구동부가 내보낸 전류는 {fmt(heater * 1000, 1)} mA입니다. 전환{" "}
        {z.transition} ns · 공백 {z.dead} ns · 선 한 개당 {z.inductance} nH와 {z.stray} pF를 넣었습니다.
      </p>
      <div className={b.box}>
        <b>네온이 빛날 수 있을 때 열선 양끝의 전압차</b>
        <Metrics
          items={[
            ["한 주기 중 최댓값", fmt(record.skew * 1000, 2), "mV"],
            ["판의 순간 최고 전압", fmt(record.maxA, 3), "V"],
          ]}
        />
        <span className={b.mute}>
          판과 K 사이가 21.58 V를 넘을 때를 골랐습니다. 가장 낮은 직접 가시광 여기 에너지 약 18.38 eV와 접촉전위 손실
          3.2 eV를 합친 근사 기준입니다. 극값은 저장하기 전의 모든 시점에서 구했습니다.
        </span>
      </div>
    </>
  );
}

export function Network() {
  const [kind, choose] = useState("nominal");
  const r = c.runs.find((a) => a.key === kind)!;
  const z = r.driver;
  return (
    <>
      <Choice name="전원과 연결선 조건" options={options} value={kind} onChange={choose} />
      <div className={b.chalk}>
        <svg
          viewBox="0 0 500 308"
          width="100%"
          role="img"
          aria-label="행 구동 저항, 열선 두 개의 등가 저항, 가림판의 연결"
        >
          <g fill="none" strokeWidth="2.3">
            <path d="M26 61H73l6 -6 10 12 10 -12 10 12 10 -12 6 6H320" stroke={orange} />
            <path
              d="M26 160H65Q75 126 85 160Q95 126 105 160Q115 126 125 160H178l6 -6 10 12 10 -12 10 12 10 -12 6 6H284l6 -6 10 12 10 -12 10 12 10 -12 6 6H454V271H26"
              stroke={cyan}
            />
            <path
              d="M26 229H73l6 -6 10 12 10 -12 10 12 10 -12 6 6H388V118H336M336 110V126M326 110V126M326 118H300V61"
              stroke={white}
            />
            <path d="M257 61V160" stroke="#ebedea" strokeDasharray="4 5" />
          </g>
          <g fontSize="17" fill="#ccd3de">
            <text x="24" y="33">
              R{z.row} · {z.ra} Ω
            </text>
            <text x="204" y="35">
              판
            </text>
            <text x="327" y="92">
              {fmt(c.cap.pF[z.row][z.row])} pF
            </text>
            <text x="34" y="119">
              H{z.column} · {z.inductance} nH
            </text>
            <text x="133" y="190">
              병렬 열선 · {fmt((z.hot + 0.4) / 2)} Ω
            </text>
            <text x="403" y="145">
              공통 K
            </text>
            <text x="24" y="213">
              G · {z.rg} Ω
            </text>
            <text x="251" y="219">
              가림판과 창
            </text>
            <text x="30" y="297">
              귀환선 · 0.16 Ω
            </text>
            <text x="154" y="97">
              {fmt(z.load)} mA
            </text>
          </g>
        </svg>
      </div>
      <p className={b.mute}>
        점선은 가스를 통한 부하입니다. 그림은 주요 경로만 보이고 pF 값은 다른 전극을 고정했을 때의 합계입니다. 계산에는
        열선 구동 {z.rf} Ω, 배선당 {z.stray} pF, 선택 판과 이웃 배선 사이 {z.mutual} pF도 포함했습니다.
      </p>
      <Metrics
        items={[
          ["표시 중 판과 열선 중앙", fmt(r.vRow, 3), "V"],
          ["첫 순간 포함 행 전류", fmt(r.iA * 1000, 2), "mA"],
          ["열선 공급 전류 최댓값", fmt(r.iH * 1000, 1), "mA"],
          ["꺼진 행이 흔들린 폭", fmt(r.maxOff * 1000, 2), "mV"],
          ["열선 양끝 실효 전압", fmt(r.hRms, 4), "V"],
          ["표시 중 G 최대 오차", fmt(r.readG * 1000, 3), "mV"],
        ]}
      />
      <details>
        <summary>열 개 숫자에 시뮬레이션 전류를 각각 적용하면</summary>
        <Grid
          heads={["숫자", "판 전류 상한 가정", "표시 전압", "G의 예상 강하"]}
          rows={c.loaded.map((d) => [d.d, fmt(d.mA * 1000, 1) + " µA", fmt(d.v, 4) + " V", fmt(d.mV, 2) + " mV"])}
        />
        <p>
          두 행에 도착한 전자가 모두 켠 행에 모인다고 잡고 회로를 다시 풀었습니다. G에 모이는 전류는 뒷판, 창, 가림판의
          수집률에 1 mA를 곱했습니다. G의 강하는 22 Ω에 걸릴 직류 값을 따로 적은 것입니다. 위 선택과 독립적인 표입니다.
        </p>
      </details>
    </>
  );
}
