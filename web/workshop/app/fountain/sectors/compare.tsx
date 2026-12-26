"use client"
import { useState } from "react"
import { Choices, Range, Figures } from "../../ui"
import { number as n } from "../../paths"
import { records, mm, micro, examine, frequency } from "./values"

const series = [
  ["기본", records.tilt],
  ["31칸", records.hz785],
  ["63칸", records.refined],
  ["시간 간격 절반", records.time],
  ["24주기", records.short],
  ["144주기", records.long],
  ["경계 반올림", records.point],
  ["발열 여유", records.reserve],
  ["감쇠 4배", records.loss],
  ["간격 +2 mm", records.largegap],
  ["약한 심", records.weak],
  ["전압·전류 제한", records.low],
] as const

export function Compare() {
  const [key, select] = useState(0)
  const [measure, show] = useState(0)
  const active = series[key][1]
  const data = series.map(([_, r]) => (measure === 0 ? r.minor : measure === 1 ? r.mean : r.peak))
  const high = Math.max(...data)
  return (
    <div className="pair center">
      <div className="stack">
        <Choices
          label="조건별로 대조할 길이"
          items={[0, 1, 2]}
          value={measure}
          onChange={show}
          format={(i) => ["타원의 짧은 반지름", "벽 평균", "벽 최대"][i]}
        />
        <div className="scRows" role="group" aria-label="조건을 골라 비교">
          {series.map(([t], i) => (
            <button key={t} type="button" aria-pressed={key === i} onClick={() => select(i)}>
              <span>{t}</span>
              <span>
                <b style={{ width: (100 * data[i]) / high + "%" }} />
              </span>
              <span>{n(data[i] * 1000, data[i] < 0.001 ? 2 : 1)}</span>
            </button>
          ))}
        </div>
        <p className="small">가로 막대의 단위는 µm입니다. 1,000 µm가 1 mm입니다.</p>
      </div>
      <div className="stack" data-result="spread" aria-live="polite">
        <h3>{series[key][0]}</h3>
        <p>
          {
            [
              "두 띠의 중심은 30°와 210°입니다. 금속이 접하는 원 둘레에서 47곳의 높이를 추적했습니다. 띠의 끝을 걸친 칸에서는 각 재료가 차지하는 길이에 맞춰 저항을 나눴습니다.",
              "둘레 31칸과 반지름 72구간으로 계산합니다. 여러 조건을 먼저 비교할 때 사용한 크기입니다.",
              "둘레 63칸과 반지름 120구간입니다. 자기장을 계산할 때에도 더 작은 조각을 썼습니다.",
              "같은 한 주기를 576번에 걸쳐 계산했습니다. 나머지 수치는 기본 조건과 같습니다.",
              "처음 24주기만 보면 두 방향의 움직임이 비슷해 더 둥글게 보입니다. 아직 앞 바퀴와 다음 바퀴가 잘 겹치지 않습니다.",
              "기본보다 두 배 오래 풀었습니다. 실제 시간으로도 약 18초라서 수명이나 내구성을 보여 주지는 못합니다.",
              "한 칸에서 중심점이 닿는 재료 하나만 썼습니다. 경계가 칸 한가운데 오면 실제 폭과 차이가 납니다.",
              "구리와 합금 외에 0.25 W를 다른 부품의 손실로 가정했습니다. 예상 열을 보증하는 수치는 아닙니다.",
              "운동이 가라앉는 효과를 나타내는 추가 감쇠비를 0.005에서 0.020으로 키웠습니다. 산화막이 갈라지는 과정은 실험에서만 확인할 수 있습니다.",
              "바닥의 다섯 층을 합친 간격을 8 mm에서 10 mm로 키웠습니다. 유리가 두껍거나 틈이 크면 금속에서 자기장이 약해집니다.",
              "심이 자기장을 집중하는 정도를 나타내는 상대 투자율을 125에서 30으로 낮춰 보았습니다. 실제 값은 전류와 온도에 따라 달라집니다.",
              "전류와 전압의 순간 크기를 3 A와 12 V 안으로 제한했습니다. 외부 전원 사양이나 안전 등급과는 별개입니다.",
            ][key]
          }
        </p>
        <Figures
          items={[
            ["긴 반지름", mm(active.major, 4)],
            ["짧은 반지름", mm(active.minor, 4)],
            ["벽 평균", micro(active.mean)],
            ["벽 최대", micro(active.peak)],
            ["계산 주기", n(active.cycles, 0) + "회"],
            ["앞 바퀴와의 차이", active.repeat < 0.000001 ? "0.001 µm 미만" : micro(active.repeat)],
          ]}
        />
        <p className="small">
          앞 바퀴와의 차이는 마지막 두 주기의 같은 순간에 찍은 두 무게중심 사이에서 가장 긴 거리입니다.
        </p>
      </div>
    </div>
  )
}

export function Sweep() {
  const [which, select] = useState(8),
    [limit, change] = useState(0)
  const d = examine(frequency[which], !!limit)
  const x = (i: number) => 42 + (i * 284) / 15
  const y = (v: number) => 191 - (154 * v) / 0.16
  const line = (k: "minor" | "mean") =>
    frequency.map((f, i) => x(i) + "," + y(examine(f, !!limit)[k])).join(" ")
  return (
    <div className="pair center">
      <div className="stack">
        <h3>궤도의 폭과 벽의 이동이 함께 커질까요?</h3>
        <p>
          코일이 미는 빠르기를 달리해, 31칸에서 초당 7.45회부터 8.20회까지 16개씩 비교했습니다. 두 값의
          꼭대기가 일치하리라는 보장은 없습니다.
        </p>
        <Choices
          label="주파수 비교의 제한"
          items={[0, 1]}
          value={limit}
          onChange={change}
          format={(i) => (i ? "전압·전류 제한" : "발열 1.25 W")}
        />
        <Range
          label="한쪽을 미는 속도"
          min={0}
          max={15}
          value={which}
          onChange={select}
          display={n(d.hz, 2) + " Hz"}
        />
        <Figures
          items={[
            ["짧은 반지름", micro(d.minor)],
            ["벽 평균", micro(d.mean)],
            ["짧은 반지름 ÷ 긴 반지름", n(Math.abs(d.ratio), 3)],
          ]}
        />
      </div>
      <div className="scPlot">
        <svg
          viewBox="0 0 350 232"
          role="img"
          aria-label="초당 미는 횟수에 따른 타원의 짧은 반지름과 접촉선의 평균 이동"
        >
          <g fill="#e1e3dd" fontSize="14">
            <text x="13" y="17">
              µm
            </text>
            {[0, 40, 80, 120, 160].map((v) => (
              <g key={v}>
                <path d={"M42 " + y(v / 1000) + "H326"} stroke="#575e5c" />
                <text x="34" textAnchor="end" y={y(v / 1000) + 4}>
                  {v}
                </text>
              </g>
            ))}
            {[0, 5, 10, 15].map((i) => (
              <text key={i} x={x(i)} y="214" textAnchor="middle">
                {n(frequency[i], 2)}
              </text>
            ))}
          </g>
          <path d={"M" + x(which) + " 30V191"} stroke="#a4aaa7" strokeDasharray="3 3" />
          {(["minor", "mean"] as const).map((k, j) => (
            <g key={k} stroke={j ? "#77d2c8" : "#fe9959"}>
              <polyline points={line(k)} fill="none" strokeWidth={2.2} />
              {frequency.map((f, i) => (
                <circle
                  fill={j ? "#77d2c8" : "#fe9959"}
                  key={f}
                  cx={x(i)}
                  cy={y(examine(f, !!limit)[k])}
                  r={which === i ? 4.6 : 2.2}
                />
              ))}
            </g>
          ))}
        </svg>
        <div className="scLegend">
          <span>짧은 반지름</span>
          <span>벽 평균</span>
        </div>
      </div>
    </div>
  )
}
