"use client"
import { useState } from "react"
import { number as n } from "../../paths"
import { Range, Figures } from "../../ui"
import gas from "../../data/orbitGas.json"
const shape = gas.example
const position = (r: number, h: number) => [284 + (r - 13) * 164, 239 - (h - 3.42) * 164]
const edge = shape.slice.at(-1)![1]
const h = shape.slice.slice(-15).map(([r, z]) => position(r, z))
const a = shape.line.map(([x, y, z]) => position(Math.hypot(x, y), z))

export function Line() {
  const [j, set] = useState(30)
  const [x, y, z, v] = shape.line[j]
  return (
    <div className="pair orSlice">
      <div>
        <svg
          viewBox="0 0 370 265"
          className="orPlot"
          role="img"
          aria-label="유리에서 시작해 기체 속을 지나 금속에 도달하는 전기장 선의 옆면 투영"
        >
          <rect width="370" height="265" rx="9" fill="#141b1c" />
          <rect x="284" width="78" height="265" fill="#275455" />
          <polygon points={h.join(" ") + " 284,256 " + h[0][0] + ",256"} fill="#a8babc" />
          <polyline points={h.join(" ")} stroke="#eefbf8" strokeWidth={1.4} fill="none" />
          <path
            d={"M284 " + position(13, edge)[1] + "V" + position(13, edge + shape.width)[1]}
            stroke="#ff9e51"
            strokeWidth={4}
          />
          <polyline points={a.join(" ")} fill="none" stroke="#ff9e51" strokeWidth={2.2} />
          <circle cx={a[j][0]} cy={a[j][1]} r="5" stroke="#ff9e51" strokeWidth="2.5" fill="#fff" />
          <g fill="#ebeeee">
            <text x="35" y="40">
              기체
            </text>
            <text x="306" y="58">
              유리
            </text>
            <text x="35" y="65" fontSize="13">
              0.5 mm
            </text>
            <path d="M35 79H117" stroke="#ebeeee" strokeWidth="2" />
            <text x="74" y="205" fill="#192325">
              액체금속
            </text>
          </g>
        </svg>
        <Range
          label="벽에서 금속으로"
          min={0}
          max={shape.line.length - 1}
          value={j}
          onChange={set}
          display={n(j * 0.009, 3) + " mm"}
        />
      </div>
      <div className="stack">
        <h3>전기장 선 하나를 따라가면</h3>
        <p>
          벽이 주황색으로 표시된 부분에 양전하가 있습니다. 그 옆에서 시작해 기체 속을 지나 금속까지 약{" "}
          {n(shape.path, 2)} mm입니다. 이 짧은 거리에서도 위치에 따라 전위가 달라집니다. 점을 옮겨
          확인하세요.
        </p>
        <Figures
          items={[
            ["중심에서 거리", n(Math.hypot(x, y), 3) + " mm"],
            ["바닥에서 높이", n(z, 3) + " mm"],
            ["금속을 0으로 본 전위", n(v * 58, 1) + " V"],
            ["이쪽 벽의 방향", n(shape.phi) + "°"],
          ]}
        />
        <p className="small">
          이 그림은 밀도 58 µC/m², 한 바퀴 유지, 질소 35 Torr로 비교한 한 경로입니다. 위 조절 막대와
          독립입니다. 실제 경로를 시작점의 단면에 투영했습니다. 둘레 방향 이동은 약 {n(shape.maxArc, 3)}{" "}
          mm입니다. 마지막 표본에서 금속까지 0.009 mm보다 적게 남습니다.
        </p>
      </div>
    </div>
  )
}
