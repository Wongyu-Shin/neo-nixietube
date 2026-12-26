"use client"

import { useState } from "react"
import { Choices, Figures, Notes, Out, Plan, Plans, Range } from "../../ui"
import { number as n, signed } from "../../paths"
import { Selector, useStudy } from "./choice"
import { split, crossing, methods, type Model } from "./lift"
import report from "../../data/singleLift.json"

const energy = (e: number) => n(e, e < 0.2 ? 3 : 2) + " µJ"
function Plot({ which, d, h, source }: { which: number; d: number; h: number; source: Model }) {
  const peak = report.cases[which][source].peak
  const x = (d: number) => 44 + ((d - 0.5) * 282) / 3.5
  const y = (a: number) => 191 - Math.log10(a / 0.01) * 41
  const required = split(which, d, h).total
  const path = Array.from({ length: 71 }, (_, j) => {
    const z = 0.5 + j / 20
    return x(z) + "," + y(split(which, z, h).total)
  }).join(" ")
  return (
    <figure className="sgLift">
      <svg
        role="img"
        aria-label={
          "방울 지름에 따른 최소 에너지 곡선. 선택한 지름에서 " +
          energy(required) +
          ", 물결의 최대 저장량 " +
          energy(peak)
        }
        viewBox="0 0 350 245"
      >
        <g fill="#f3f0e8" textAnchor="end">
          {[0.01, 0.1, 1, 10, 100].map((v) => (
            <g key={v}>
              <text x="37" y={y(v) + 4}>
                {v}
              </text>
              <path d={"M44 " + y(v) + "H326"} stroke="#555c5a" />
            </g>
          ))}
          <text x="44" y="15" textAnchor="start">
            에너지 · µJ
          </text>
          {[0.5, 1, 2, 3, 4].map((z) => (
            <g key={z}>
              <path d={"M" + x(z) + " 194v4"} stroke="#929895" />
              <text x={x(z)} y="213" textAnchor="middle">
                {z}
              </text>
            </g>
          ))}
          <text x="326" y="237">
            지름 · mm
          </text>
        </g>
        <path d={"M" + x(d) + " 191V" + y(required)} stroke="#e1dace" strokeDasharray="3 4" />
        <path d={"M44 " + y(peak) + "H326"} stroke="#77d2c8" strokeWidth="2.2" />
        <polyline points={path} stroke="#fbae68" strokeWidth="2.5" fill="none" />
        <circle cx={x(d)} cy={y(required)} r="5" fill="#fbae68" stroke="#181817" strokeWidth="1.6" />
        <circle cx={x(d)} cy={y(peak)} r="4.2" fill="#77d2c8" stroke="#181817" strokeWidth="1.6" />
      </svg>
      <figcaption>
        <span>방울 한 개에 필요한 최소량</span>
        <span>물결의 최대 저장량</span>
      </figcaption>
    </figure>
  )
}

export function Lift() {
  const { which } = useStudy()
  const [d, size] = useState(2),
    [h, rise] = useState(10),
    [source, select] = useState<Model>("rings")
  const m = report.cases[which],
    e = m[source],
    need = split(which, d, h),
    max = crossing(which, source, h)
  const short = need.total > e.peak
  return (
    <section id="lift" className="space">
      <h3>지름 {n(d, 1)} mm의 방울 한 개에 드는 에너지</h3>
      <p>
        금속을 한 덩어리에서 떼어 놓으면 새 표면이 생깁니다. 이 표면을 만드는 데도, 무게가 있는 방울을 들어
        올리는 데도 일이 필요합니다. 방울 중심의 높이는 갈라지기 전의 평균 액면을 기준으로 잽니다. 에너지
        단위 1 µJ은 1줄의 백만분의 1입니다.
      </p>
      <div className="pair center">
        <div className="stack">
          <Selector label="방울과 비교할 물결" />
          <Choices
            label="물결에 쓰인 도선과 전원"
            items={methods}
            value={source}
            onChange={select}
            format={(k) =>
              ({ rings: "영상의 원형 도선", wire: "끝선 포함", peak: "끝선과 순간값 제한" })[k]
            }
          />
          <Range
            label="같은 부피의 구 지름"
            min={0.5}
            max={4}
            step={0.1}
            value={d}
            onChange={size}
            display={n(d, 1) + " mm"}
          />
          <Range
            label="평균 액면 위 방울 중심"
            min={5}
            max={35}
            value={h}
            onChange={rise}
            display={n(h, 0) + " mm"}
          />
          <p className="small">
            끝선을 넣으면 구리선은 총 6.30 m입니다. 순간값 제한은 전압 상한 12 V, 전류 최대 3 A를 함께
            적용합니다. 세로 눈금은 한 칸마다 에너지가 열 배로 커집니다.
          </p>
        </div>
        <Plot which={which} source={source} d={d} h={h} />
      </div>
      <div className="stack" data-result="lift" aria-live="polite">
        <Figures
          items={[
            ["방울 질량", n(need.mg, 2) + " mg"],
            ["새 표면", energy(need.area)],
            ["중력", energy(need.gravity)],
            ["벽이 드러난 효과", signed(need.wetting, 3) + " µJ"],
            ["필요한 최소량", energy(need.total)],
            ["물결의 최대 저장량", energy(e.peak)],
          ]}
        />
        <p>
          {short
            ? "방울에 필요한 최소량은 계산한 물결의 최대 에너지의 " +
              n(need.total / e.peak, 2) +
              "배입니다."
            : "물결의 에너지가 이 최소량에 도달합니다. 그래도 한 점으로 모여 금속의 목을 끊을 수 있는지는 따로 확인해야 합니다."}{" "}
          {max === null
            ? "지름 0.5 mm부터 이미 물결의 저장량을 넘습니다."
            : "두 에너지가 같아지는 지름은 약 " + n(max, 3) + " mm입니다."}{" "}
          이 지름은 분사 크기 예측값이 아닙니다.
        </p>
      </div>
      <Notes title="24주기 동안 넣은 일을 모두 쓸 수 없는 이유">
        <p>
          이 조건에서 전자기력이 물결에 한 순일은 24주기 합계 {energy(e.work)}입니다. 같은 시간에 감쇠와 벽
          마찰로 {energy(e.work - e.end)}가 빠져나가고 끝에 {energy(e.end)}가 남았습니다. 운동과 표면 변형,
          높이에 저장된 에너지가 가장 큰 때는 {e.cycle}번째 주기였습니다.
        </p>
        <p>
          물결 에너지를 전부 손실 없이 한 방울에 몰아준다고 가정한 비교입니다. 실제로는 목이 가늘어지는 동안
          더 넓은 면적이 필요할 수 있습니다. 구동을 계속하며 새로운 일을 하거나, 노즐로 힘을 집중하거나,
          다른 흐름에서 에너지를 끌어오면 조건이 달라집니다. 방울 개수나 낙하 간격을 알려면 분리 과정과 다시
          모이는 흐름을 함께 풀어야 합니다.
        </p>
      </Notes>
      <Notes title="줄어든 액면까지 포함한 에너지 식">
        <p>
          컵 반지름을 R, 바닥 넓이를 A = πR², 지름을 d, 방울 부피를 V = πd³/6이라 씁니다. 금속이 바닥을 계속
          덮고, 벽이 곧고 균일하며, 남은 표면이 하나로 이어진다면 정지한 표면 전체를 δ = V/A만큼 내릴 수
          있습니다. 지금 선택으로는 {n(need.lower, 4)} mm입니다.
        </p>
        <p>
          <Out href="https://ora.ox.ac.uk/objects/uuid%3Ace83571d-1cdd-40b3-804b-b463de6dab25/files/me2232b1b1f9a3c56b84ec7e5c1276580#page=1">
            모세관의 자유에너지 식
          </Out>
          은 자유 표면과 젖은 벽, 중력 세 항을 더합니다. 같은 부피에서 평형을 이룬 표면의 높이를 모두 똑같이
          바꾸면 기울기는 유지되고 중력에 따른 압력은 모든 점에서 같은 양만큼 달라집니다. 다른 모양과 비교한
          에너지 순서도 유지되므로, 평형면을 내린 상태가 남은 금속의 가장 낮은 에너지입니다.
        </p>
        <p>
          평균 높이가 H일 때 한 층을 빼면 그 층의 무게중심은 H − δ/2입니다. 방울 중심을 H + h까지 올리므로
          중력 항은 ρgV(h + δ/2)입니다.{" "}
          <Out href="https://math.hmc.edu/funfacts/isoperimetric-inequality/">
            같은 부피에서 가장 작은 표면적
          </Out>
          은 구의 πd²입니다. 표면장력을 γ라 할 때 새 표면에 적어도 γπd²가 필요합니다.
        </p>
        <p>
          드러나는 벽의 넓이는 2πRδ입니다. 접촉각의 코사인 c는 전진·후퇴 때의 코사인 평균 {n(m.cosine, 4)}로
          가정했습니다. 젖은 면적이 줄어 에너지 변화는 2γcV/R입니다. 여기서는 음수입니다. 세 항을 m, kg, 초
          기준으로 더하고 10⁶을 곱해 µJ로 바꿉니다. 밀도 {n(m.rho, 0)} kg/m³, γ = {n(m.sigma, 3)} N/m입니다.
        </p>
        <p>
          이 기준은 산화막이나 표면 전하의 일, 기체 저항, 벽에서 떨어질 때의 손실을 빼고 최종 상태만
          비교합니다. 유리와 백운모 모두 같은 계산법을 쓰며 이음매의 마찰은 물결 쪽에만 들어갑니다.
        </p>
      </Notes>
      <Plans>
        <Plan file="single-work.csv">주기별 일과 손실, 최대 저장량</Plan>
        <Plan file="single-lift.csv">방울 96조건의 에너지</Plan>
      </Plans>
    </section>
  )
}
