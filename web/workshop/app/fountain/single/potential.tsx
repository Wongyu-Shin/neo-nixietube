"use client"
import { useState } from "react"
import { Choices, Figures, Range, Notes } from "../../ui"
import { number as n } from "../../paths"
import { Selector, useStudy } from "./choice"
import { labs } from "./values"
import { times, charging, gases, type Gas } from "./threshold"

export function Potential() {
  const { which } = useStudy()
  const [gas, choose] = useState<Gas>("공기")
  const [tau, set] = useState<number>(0)
  const [sigma, write] = useState(30)
  const [gamma, emit] = useState(0.01)
  const a = charging(which, tau, sigma, gas, gamma)
  const h = Math.max(a.limit, a.max) * 1.075
  const top = (y: number) => 172 - (136 * y) / h
  const x = (i: number) => 18 + (i / 48) * 309
  const rate = labs[which].main.speed
  const volts = a.trace.map((r) => r.maxGas * sigma)
  const mark = a.main.frame
  const checks = a.checks.filter((t) => t.n === 96 && t.scale === 1.1 && t.reach === 75)
  return (
    <div className="stack">
      <Selector label="전하를 남길 표면과 발열" />
      <div className="pair">
        <div className="stack">
          <h3>마지막 한 주기 동안 드러난 벽</h3>
          <Choices label="가정한 기체" items={Object.keys(gases) as Gas[]} value={gas} onChange={choose} />
          <p>
            기체와 금속이 만나는 벽에 전하가 남으면 전자가 움직일 때 에너지를 얻습니다. 벽이 노출될 때마다
            남기는 양을 직접 바꿔 보세요. 마이크로쿨롬(µC)은 전하의 단위입니다.
          </p>
          <Range
            label="새로 드러난 벽의 전하밀도"
            min={0}
            max={160}
            step={1}
            value={sigma}
            onChange={write}
            display={n(sigma, 0) + " µC/m²"}
          />
          <Choices
            label="전하가 줄어드는 속도"
            items={times}
            value={tau}
            onChange={set}
            format={(v) => (v === 0 ? "누설 없음" : n(v * 1000, 0) + " ms")}
          />
          <p className="small">
            시간은 전하가 처음의 37%로 줄어드는 데 걸리는 시간입니다. 금속이 다시 덮은 곳의 전하는
            사라집니다. 누설을 꺼도 한 주기보다 오래된 자국은 세지 않습니다.
          </p>
          <Choices
            label="이차 전자 방출 계수"
            items={[0.001, 0.01, 0.1]}
            value={gamma}
            onChange={emit}
            format={(x) => "γ = " + x}
          />
          <p className="small">
            γ는 양이온 하나가 표면에서 꺼내 주는 다음 전자 수의 평균을 뜻합니다. 시편에서 측정한 값은
            없습니다. 전하밀도, 누설과 이 계수는 모두 가정입니다.
          </p>
        </div>
        <div className="stack sgPotential" data-result="potential" aria-live="polite">
          <h3>{gas}에서의 전위차</h3>
          <svg
            viewBox="0 0 352 211"
            role="img"
            aria-label="기체와 금속 사이 최대 전위차의 시간 변화와 방전식의 최소 전압"
          >
            <path d="M18 28V172H327" stroke="#b7b9b6" fill="none" />
            <path d={"M18 " + top(a.limit) + "H327"} stroke="#ff935d" strokeDasharray="4 4" />
            <polyline
              points={volts.map((v, i) => x(i) + "," + top(v)).join(" ")}
              stroke="#78d5d1"
              strokeWidth="3"
              strokeLinejoin="round"
              fill="none"
            />
            <circle cx={x(mark)} cy={top(a.max)} r="6" fill="#fff" />
            <g fill="currentColor">
              <text x="18" y="17" fill="#78d5d1">
                계산한 전위차
              </text>
              <text x="327" y="17" textAnchor="end" fill="#ff935d">
                점선은 식의 하한
              </text>
              <text x="18" y="198">
                0
              </text>
              <text x="173" y="198" textAnchor="middle">
                {n(500 / rate, 0)}
              </text>
              <text x="327" y="198" textAnchor="end">
                {n(1000 / rate, 0)} ms
              </text>
            </g>
          </svg>
          <Figures
            items={[
              ["48개 시점 중 최대", n(a.max, 1) + " V"],
              ["방전식의 하한", n(a.limit, 1) + " V"],
              ["필요한 밀도", n(a.density, 1) + " µC/m²"],
              [
                "저장 에너지 최대",
                a.energy < 1000 ? n(a.energy, 1) + " pJ" : n(a.energy / 1000, 2) + " nJ",
              ],
            ]}
          />
          <p>
            {a.reached
              ? "식의 최소 전압에 닿습니다. 실제 전자가 지나갈 거리와 충돌, 표면으로의 손실이 남습니다. 이 계산으로 점등을 판정할 수 없습니다."
              : "선택한 식이 허용하는 가장 유리한 조건에서도 전압이 모자랍니다. 같은 전하 자국으로는 압력만 바꿔 해결되지 않습니다."}
          </p>
        </div>
      </div>
      <Notes title="시간 간격과 격자 크기를 바꿔 확인한 결과">
        <p>
          영상과 같은 48개 시점 중 {mark + 1}번째에 금속을 기준으로 기체의 최대 전위차가 가장 컸습니다.
          전하밀도 1 µC/m²당 {n(a.main.maxGas, 4)} V입니다. 물결과 접촉선 경로를 여섯 배 촘촘하게 계산해서
          이 시점 앞뒤 한 프레임을 13개 시점으로 나누면 최대 {n(a.nearby.volts, 4)} V입니다. 짧게 남는
          전하일수록 시간 간격의 영향을 받습니다.
        </p>
        <p>
          이 시점에 원주를 48칸에서 96칸으로 나누고 반지름·높이도 더 잘게 나누면 같은 1 µC/m²당{" "}
          {n(a.fine.maxGas, 4)} V입니다. 벽에서 전하가 남은 높이를 따라 전기장을 풀었습니다. 컵은 안지름{" "}
          {n(labs[which].radius * 2, 2)} mm, 바깥지름 26 mm, 바닥 2 mm, 바깥병은 안지름 52 mm, 바깥지름 56
          mm, 바닥 3.5 mm의 단순 원통입니다. 전하 근처에 초점을 맞춰 어깨·마개·받침·코일은 생략했습니다.
          백운모와 유리의 얇은 겹은 한 유전체로 두었습니다.
        </p>
        {tau === 0 && (
          <p>
            누설이 없는 이 시점에서 바깥병만 뺐을 때 {n(checks.find((r) => !r.outer)!.maxGas, 4)} V, 두 벽의
            상대유전율을 4.6에서 7로 바꿀 때 {n(checks.find((r) => r.eps === 7)!.maxGas, 4)} V입니다.
            유전율은 재료가 주위의 전기장에 반응하는 정도입니다.
          </p>
        )}
        <p>
          저장 에너지는 유리 각 지점의 전하와 금속에 대한 전위차를 곱해 더한 값의 절반입니다. 최대 전위차와
          최대 에너지가 같은 시점일 필요는 없습니다. 방전이 시작되기 전의 정전기 계산입니다. 이미 남은
          전하나 외부 전압, 전기력이 표면 모양을 바꾸는 효과는 별도의 측정 대상입니다.
        </p>
      </Notes>
    </div>
  )
}
