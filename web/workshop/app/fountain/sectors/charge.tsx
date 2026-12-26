"use client"

import { useState } from "react"
import { Range, Figures, Choices } from "../../ui"
import { number as n, signed } from "../../paths"
import rows from "../../data/sectorsCharge.json"

const sources = ["같은 부호", "반대 부호", "코팅만", "유리만"] as const
const keys = ["same", "opposite", "coat", "glass"]
const times = [0, 0.01, 0.001]
const volts = (d: number) => n(d, 2) + " V"
export function SurfaceCharge() {
  const [pick, choose] = useState(0),
    [tau, loss] = useState(0),
    [sigma, scale] = useState(30)
  const data = rows.find((r) => r.source === keys[pick] && r.tau === times[tau])!
  const U = data.span * sigma
  const bars = [
    ["31칸으로 운동 계산", data.coarseMotion],
    ["47칸 기준", data.span],
    ["63칸으로 운동 계산", data.fineMotion],
    ["전기장만 촘촘히", data.fine],
    ["47칸을 94칸으로 보간", data.double],
  ] as const
  const top = Math.max(...bars.map((b) => b[1]))
  return (
    <>
      <div className="pair center">
        <div className="stack">
          <h3>전하를 남기는 곳</h3>
          <Choices
            label="벽에 남는 전하의 부호"
            items={[0, 1, 2, 3]}
            value={pick}
            onChange={choose}
            format={(i) => sources[i]}
          />
          <Range
            label="금속이 물러날 때 남기는 전하밀도"
            min={0}
            max={150}
            value={sigma}
            onChange={scale}
            display={sigma + " µC/m²"}
          />
          <Choices
            label="남은 전하가 줄어드는 시간"
            items={[0, 1, 2]}
            value={tau}
            onChange={loss}
            format={(i) => (i === 0 ? "한 주기 보존" : n(times[i] * 1000, 0) + " ms")}
          />
          <p className="small">
            한쪽의 전하를 양수로 두고 반대 부호일 때는 코팅을 음수로 둡니다. 밀도는 가정입니다. 10 ms를
            고르면 10 ms 뒤에 약 37%가 남습니다. 다시 젖으면 바로 지우고 한 주기를 넘긴 흔적은 제외합니다.
          </p>
        </div>
        <div className="stack" data-result="sectors-charge" aria-live="polite">
          <h3>기체 안 전위차의 최댓값</h3>
          <div className="scVBars">
            {bars.map(([k, v]) => (
              <div key={k}>
                <span>{k}</span>
                <b>{volts(v * sigma)}</b>
                <div>
                  <div style={{ width: (sigma ? (100 * v) / top : 0) + "%" }} />
                </div>
              </div>
            ))}
          </div>
          <p className="small">
            위 세 줄은 물결부터 다시 계산해 각자 48장 중 최댓값을 고른 결과입니다. 아래 두 줄은 47칸
            기준에서 가장 큰 시점의 공간 계산만 바꿨습니다. 막대 길이는 위 다섯 값 중 최댓값에 맞춥니다.
          </p>
        </div>
      </div>
      <div className="space stack">
        <Figures
          items={[
            ["47칸 전위차", volts(U)],
            ["그때 유리 전하", signed(data.qglass * sigma, 3) + " pC"],
            ["그때 코팅 전하", signed(data.qcoat * sigma, 3) + " pC"],
            ["최대 저장량", n(data.maxEnergy * sigma ** 2, 2) + " pJ"],
          ]}
        />
        <p>
          {pick === 3
            ? "유리에만 전하가 남을 때는 경계 근처의 아주 작은 움직임이 전체 결과를 좌우합니다. 칸을 더 잘게 나눠도 같은 값으로 모인다고 보기 어렵습니다."
            : pick === 2
              ? "코팅 한쪽의 접촉선이 크게 물러나는 순간이 전위차에 가장 많이 기여합니다. 이 코팅이 실제로 전하를 남기는지 확인해야 합니다."
              : "두 종류의 표면에 남는 전하의 상대 부호를 뒤집어도, 주로 움직인 쪽이 코팅이라 전위차의 변화는 작습니다."}{" "}
          전기장이 기체에 전달할 수 있는 일을 따져 볼 때는 가장 높은 전위와 가장 낮은 전위의 차이를 씁니다.
          두 위치를 잇는 전자의 실제 경로와 충돌까지 확인해야 방전을 판단할 수 있습니다.
        </p>
      </div>
    </>
  )
}
