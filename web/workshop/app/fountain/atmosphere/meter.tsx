"use client"
import { useState } from "react"
import { Choices, Range, Figures } from "../../ui"
import { number as n, signed } from "../../paths"
import {
  scan,
  tolerance,
  splits,
  thicknesses,
  setting,
  matrix,
  forward,
  interpret,
  type Pair,
  type Pickup,
} from "./pickup"

const examples = ["전체 58", "아래만 58", "위만 58", "직접 입력"] as const
const charges: Pair[] = [
  [58, 58],
  [58, 0],
  [0, 58],
]

function Section({ s, shift, charge }: { s: Pickup; shift: number; charge: Pair | null }) {
  const mid = 209 - 96 * shift
  const cut = mid - 96 * s.split
  const floor = mid + 96 * 1.530078
  const ceil = mid - 96 * 1.530078
  const ink = "#e1e5e6",
    metal = "#ee9555"
  const text = (i: number) => (charge ? String(charge[i]) : "?")
  return (
    <svg
      className="hePlot"
      viewBox="0 0 475 420"
      role="img"
      aria-label="왼쪽은 위와 아래 두 구역에서 전하가 남은 유리 안쪽, 오른쪽은 유리 바깥의 위아래 감지 전극입니다"
    >
      <defs>
        <linearGradient id="meterMetal" x2="0.4" y2="1">
          <stop stopColor="#a7b5bc" />
          <stop offset=".25" stopColor="#4e575d" />
          <stop offset="1" stopColor="#222b33" />
        </linearGradient>
      </defs>
      <rect width="213" height="392" x="111" y="12" rx="10" fill="#14262c" />
      <path d="M0 185 Q58 216 111 260V402H0" fill="url(#meterMetal)" />
      <path d="M0 185Q58 216 111 260" stroke="#9cb6bd" fill="none" strokeWidth="2" />
      <text x="9" y={72} fill={ink}>
        기체
      </text>
      <text x="9" y={309} fill={ink}>
        금속
      </text>
      <text x={217} y={49} fill="#91b7c3" textAnchor="middle">
        유리벽
      </text>
      <text x={217} y={75} fill="#91b7c3" textAnchor="middle">
        두께 {s.wall} mm
      </text>
      {[1, 0].map((j, i) => (
        <g key={j}>
          <rect
            x="111"
            y={159 + 51 * i}
            width="19"
            height="49"
            fill="#7fe6d6"
            opacity={charge?.[j] === 0 ? 0.25 : 1}
          />
          <text x="147" y={190 + 51 * i} fill="#adede5">
            {j === 1 ? "위" : "아래"}　{text(j)}
          </text>
        </g>
      ))}
      <path d="M253 209H417" stroke="#8d9ea4" strokeDasharray="4 5" />
      <text x="421" y={214} fill={ink}>
        중앙
      </text>
      <path
        d={"M336 " + ceil + "V" + (cut - 12) + " M336 " + (cut + 12) + "V" + floor}
        stroke={metal}
        strokeWidth="22"
      />
      <text x="362" y={ceil + 18} fill={metal}>
        위 센서
      </text>
      <text x="362" y={floor - 2} fill={metal}>
        아래 센서
      </text>
      <path d={"M274 " + cut + "h85"} stroke={metal} />
      <text x={218} y={372} fill={ink} textAnchor="middle">
        전하 밀도 · µC/m²
      </text>
    </svg>
  )
}

export function Meter() {
  const [wall, change] = useState(2)
  const [position, move] = useState(0)
  const [split, seam] = useState(0)
  const [noise, vary] = useState(1)
  const [mode, set] = useState<(typeof examples)[number]>(examples[0])
  const [bottom, b] = useState("0"),
    [top, t] = useState("0")
  const s = setting(wall, split)
  const manual = mode === examples[3]
  const charge = charges[examples.indexOf(mode)]
  const reading: Pair = manual ? [Number(bottom), Number(top)] : forward(matrix(s, position), charge)
  const valid =
    !manual ||
    [bottom, top].every(
      (v) => v.trim() !== "" && Number.isFinite(Number(v)) && Math.abs(Number(v)) <= 10000,
    )
  const decoded = valid ? interpret(s, reading, noise) : null
  const interval = (i: number) =>
    decoded ? n(decoded.bounds[i].min, 1) + " ~ " + n(decoded.bounds[i].max, 1) : ""
  return (
    <>
      <div className="board">
        <div className="stage pad">
          <Section s={s} shift={manual ? 0 : position} charge={manual ? null : charge} />
          <p className="small">
            벽의 1.06 mm 띠를 위아래로 나눕니다. 주황색 센서 두 개는 유리 밖에 놓습니다. 간격은 0.25
            mm입니다. 수평 치수는 읽기 좋게 늘렸습니다.
          </p>
          {decoded && (
            <Figures
              items={[
                ["아래 센서", signed(reading[0], 2) + " pC"],
                ["위 센서", signed(reading[1], 2) + " pC"],
              ]}
            />
          )}
        </div>
        <div className="pad">
          <Choices label="전하 분포의 예" items={examples} value={mode} onChange={set} />
          <h3>{manual ? "부호를 포함한 두 전극의 신호" : "먼저 ‘전체 58’을 고르고 센서를 옮겨 보세요"}</h3>
          {manual ? (
            <>
              <div className="heControls">
                <label>
                  아래 센서 (pC)
                  <input type="number" step="any" value={bottom} onChange={(e) => b(e.target.value)} />
                </label>
                <label>
                  위 센서 (pC)
                  <input type="number" step="any" value={top} onChange={(e) => t(e.target.value)} />
                </label>
              </div>
              <p className="small">
                이 그림과 같은 가상 전극의 교정 후 변화량만 넣습니다. 실물 센서에는 그 센서로 잰 변환 계수가
                필요합니다.
              </p>
            </>
          ) : (
            <Choices
              label="예시의 실제 위치 오차"
              items={[-0.1, 0, 0.1]}
              value={position}
              onChange={move}
              format={(x) => (x === 0 ? "정위치" : signed(x, 1) + " mm")}
            />
          )}
          <p>가정한 벽 두께</p>
          <Choices
            label="센서 안쪽의 벽 두께"
            items={thicknesses}
            value={wall}
            onChange={change}
            format={(v) => v + " mm"}
          />
          <p>전극 사이 틈의 설계 위치</p>
          <Choices
            label="두 전극의 틈"
            items={splits}
            value={split}
            onChange={seam}
            format={(v) => (v === 0 ? "가운데" : signed(v, 1) + " mm")}
          />
          <Range
            label="각 신호의 오차 한도"
            min={0}
            max={5}
            step={0.1}
            value={noise}
            onChange={vary}
            display={"±" + n(noise, 1) + " pC"}
          />
          {!decoded ? (
            <p role="status">각 칸에 −10,000에서 10,000 사이의 숫자를 넣어 주세요.</p>
          ) : (
            <div aria-live="polite">
              <Figures
                items={[
                  ["합계로 추정한 균일 밀도", n(decoded.uniform, 1)],
                  ["신호 오차의 최대 영향", "±" + n(noise * s.bound, 2)],
                  ["아래 구역으로 추정", n(decoded.estimate[0], 1)],
                  ["위 구역으로 추정", n(decoded.estimate[1], 1)],
                ]}
              />
              <p className="small">
                위치는 정확하다고 간주한 수치입니다. 단위는 모두 µC/m²입니다. 신호 오차의 최대 영향은 두
                구역을 따로 추정할 때의 값입니다.
              </p>
            </div>
          )}
        </div>
      </div>
      {decoded && (
        <div className="pair space">
          <div className="stack">
            <h3>같은 두 신호에서 가능한 세 가지 판독</h3>
            <table className="heTable">
              <thead>
                <tr>
                  <th scope="col">위치 오차</th>
                  <th scope="col">아래 밀도</th>
                  <th scope="col">위 밀도</th>
                  <th scope="col">균일 가정</th>
                </tr>
              </thead>
              <tbody>
                {decoded.profiles.map((r) => (
                  <tr key={r.move}>
                    <th scope="row">{signed(r.move, 1)} mm</th>
                    <td>{n(r.estimate[0], 1)}</td>
                    <td>{n(r.estimate[1], 1)}</td>
                    <td>{r.match ? "가능" : "불일치"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              ‘가능’은 해당 위치에서 두 채널 모두 오차 한도 안에 드는 균일한 밀도 값이 있다는 뜻입니다.
              불일치는 균일 가정이나 배치, 교정 가운데 적어도 하나를 다시 확인하라는 신호입니다.
            </p>
          </div>
          <div className="stack">
            <h3>위치를 모르는 경우</h3>
            <p>
              세 위치에서 두 신호가 각각 오차 한도만큼 달라질 수 있다고 보면 아래 구역은{" "}
              <strong>{interval(0)}</strong>, 위 구역은 <strong>{interval(1)}</strong> µC/m²가 됩니다. 세
              위치를 계산한 최솟값과 최댓값입니다. 위치 사이를 전부 검사한 결과는 별도로 구해야 합니다.
            </p>
            <p>
              중앙과 위아래 0.1 mm에서 얻은 결과가 갈리면 센서와 접촉선을 같은 영상에 담아 상대 위치를
              추적합니다. 한 바퀴 중 일부만 젖거나 금속이 묻어 남으면 이 원형 모형으로는 밀도를 정할 수
              없습니다.
            </p>
          </div>
        </div>
      )}
    </>
  )
}

export function Tolerance() {
  const bound = scan.reduce((a, b) => (b.bound < a.bound ? b : a))
  const worst = scan.reduce((a, b) => (b.worst < a.worst ? b : a))
  return (
    <>
      <p>
        벽 두께 2 mm, 틈의 중심 −1.2~+1.2 mm에서 0.1 mm씩 옮긴 {scan.length}가지 배치를 비교했습니다. 위치가
        정확하고 채널별 오차가 1 pC이면 {signed(bound.split, 1)} mm에서 최대 밀도 오차가 {n(bound.bound, 2)}{" "}
        µC/m²로 가장 작습니다. 두 밀도를 각각 0~60 µC/m²로 두고 위치 오차 세 가지를 함께 비교하면 최저치도{" "}
        {n(worst.worst, 1)} µC/m²입니다. 이때 틈은 {signed(worst.split, 1)} mm에 있습니다.
      </p>
      <table className="heTable">
        <caption>틈을 +1.1 mm에 놓고 위치 오차만 줄인 경우</caption>
        <thead>
          <tr>
            <th scope="col">어긋남</th>
            <th scope="col">위치 영향</th>
            <th scope="col">±1 pC 포함</th>
          </tr>
        </thead>
        <tbody>
          {tolerance.map(([, , move, drift, total]) => (
            <tr key={move}>
              <th scope="row">±{move} µm</th>
              <td>{n(drift, 2)}</td>
              <td>{n(total, 2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        오른쪽 두 열은 두 영역 중 더 큰 밀도 오차를 µC/m²로 표시합니다. 각 행은 센서가 위아래로 표시된 만큼
        어긋난 두 위치와 중앙을 비교했습니다. 1 mm는 1,000 µm입니다. 이 예에서 54와 58 µC/m²를 확실히
        가르려면 오차가 2보다 작아야 합니다. 이 조건에서는 1 µm까지 맞춰도 채널마다 ±1 pC가 섞이면
        부족합니다.
      </p>
    </>
  )
}
