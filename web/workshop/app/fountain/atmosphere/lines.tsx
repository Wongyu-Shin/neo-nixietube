"use client"
import { useState } from "react"
import { Choices, Figures, Out } from "../../ui"
import { number as n } from "../../paths"
import { lineChart, pairs, widths } from "./spectrum"

const labels = pairs.map((r) => r.label)
export function Lines() {
  const [choice, set] = useState(labels[0])
  const [width, change] = useState(0.5)
  const index = labels.indexOf(choice)
  const pair = pairs[index]
  const { center, span, separation, helium, neon, overlap } = lineChart(index, width)
  const digits = span < 0.5 ? 3 : span < 2 ? 2 : 1
  return (
    <>
      <div className="board">
        <div className="stage pad">
          <div className="heLegend">
            <span style={{ color: "#ff9860" }}>헬륨 {pair.he} nm</span>
            <span style={{ color: "#73dbd7" }}>네온 {pair.ne} nm</span>
          </div>
          <svg
            className="hePlot"
            viewBox="0 0 486 309"
            role="img"
            aria-label={
              "선의 중심 간격은 " +
              n(separation, 5) +
              " nm, 기기가 한 선을 퍼뜨리는 폭은 " +
              width +
              " nm입니다."
            }
          >
            <text x="46" y="29">
              각 봉우리의 최댓값을 1로 맞춤
            </text>
            {[1, 0.5, 0].map((u) => (
              <g key={u}>
                <path
                  d={"M46 " + (240 - 182 * u) + "h400"}
                  stroke="#414850"
                  strokeDasharray={u === 0.5 ? "5 6" : ""}
                />
                <text x="33" y={245 - 182 * u} textAnchor="end">
                  {u}
                </text>
              </g>
            ))}
            <polyline points={helium} stroke="#ff9860" strokeWidth="4" fill="none" />
            <polyline points={neon} stroke="#73dbd7" strokeWidth="3" fill="none" strokeDasharray="8 4" />
            {[-1, 0, 1].map((k) => (
              <text x={246 + k * 196} y="268" key={k} textAnchor="middle">
                {n(center + k * span, digits)}
              </text>
            ))}
            <text x="246" y="300" textAnchor="middle">
              공기 중 파장 · nm
            </text>
          </svg>
          <p className="small">
            색은 두 기체를 구별합니다. 한 기체가 가느다란 선을 하나만 낸다고 가정해 각각 따로 그렸습니다. 창
            너비는 자동으로 바뀝니다.
          </p>
        </div>
        <div className="pad">
          <h3>어느 선을 확인할까요?</h3>
          <Choices label="가까운 두 선" items={labels} value={choice} onChange={set} />
          <h3>기기에 나타난 한 선의 폭</h3>
          <Choices
            label="기기의 반치폭"
            items={widths}
            value={width}
            format={(w) => w + " nm"}
            onChange={change}
          />
          <p>
            기기가 빛을 파장별로 나눌 때 가느다란 선도 퍼져서 보입니다. 봉우리 높이의 절반에서 잰 양쪽 사이
            간격을 반치폭이라고 합니다.
          </p>
          <div aria-live="polite">
            <Figures
              items={[
                ["두 선의 간격", n(separation, 5) + " nm"],
                ["다른 선 중심까지 남는 높이", overlap < 0.0001 ? "< 0.01%" : n(100 * overlap, 2) + "%"],
              ]}
            />
            <p>
              {separation < width
                ? "두 선의 간격이 반치폭보다 좁습니다."
                : "두 선의 간격이 반치폭보다 넓습니다."}{" "}
              이 비율은 종 모양의 응답 한 개를 다른 선의 위치에서 읽은 값입니다. 기체를 맞힐 확률로 환산할
              수 없습니다.
            </p>
          </div>
        </div>
      </div>
      <div className="pair space">
        <div className="stack">
          <h3>다른 파장 두 곳도 대조합니다</h3>
          <p>
            <Out href="https://physics.nist.gov/PhysRefData/Handbook/Tables/heliumtable2.htm">
              NIST 중성 헬륨 표
            </Out>
            에는 447.148과 501.568 nm,{" "}
            <Out href="https://physics.nist.gov/PhysRefData/Handbook/Tables/neontable2.htm">
              중성 네온 표
            </Out>
            에는 585.249와 640.225 nm가 있습니다. 공기 중 파장 표의 옹스트롬 값을 10으로 나눴습니다. 인접한
            다른 선과 섞일 수 있어 한 묶음에서 대표 성분 하나만 골랐습니다.
          </p>
          <p>
            표준 광원으로 위치와 폭을 먼저 교정합니다. 실제 압력에서의 선폭과 기기 감도, 잡음에 따라 다른
            파장을 골라야 할 수 있습니다. 선이 안 보이면 그 장치에서 검출한 최소 신호도 함께 기록합니다.
          </p>
        </div>
        <div className="stack">
          <h3>빛이 나온 원인도 따로 찾습니다</h3>
          <p>
            접촉선을 보는 조명을 끄고 같은 노출로 배경을 잽니다. 금속이 정지한 때, 합금이 없는 용기에서
            코일만 켠 때, 구동을 끈 뒤 금속만 움직일 때를 대조합니다. 관찰용 불빛이 금속에 반사되거나 전원
            신호가 검출기에 섞일 수 있습니다.
          </p>
          <p>
            같은 시계로 전하 감소 시각과 위치, 빛이 검출된 시각을 대조합니다. 충전 후 반복해서 맞아야 접촉
            대전이 만든 빛이라는 설명에 무게가 실립니다. 전원을 끌 때만 생기는 신호라면 스위칭 영향을 먼저
            분리합니다.
          </p>
        </div>
      </div>
    </>
  )
}
