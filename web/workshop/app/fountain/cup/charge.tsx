"use client"
import { useState } from "react"
import { Choices, Range, Figures } from "../../ui"
import { number as n } from "../../paths"
import frames from "../../data/cupCharge.json"
import dense from "../../data/cupTiming.json"
import { d } from "./data"
const decay = [0, 0.01, 0.001]
const normal = frames.filter((v) => v.scale === 0.9 && !v.shell && v.arcs === 48)
function report(tau: number) {
  const source = dense.filter((v) => v.tau === tau)
  const coarse = normal.filter((v) => v.tau === tau)
  const best = (rows: typeof source) => rows.reduce((a, b) => (b.span > a.span ? b : a))
  return { source, coarse, fine: best(source), sample: best(coarse) }
}
export function Charge() {
  const [tau, set] = useState(0)
  const [charge, change] = useState(30)
  const { source, coarse, fine, sample } = report(tau)
  const [frame, seek] = useState(fine.frame)
  const r = source[frame]
  const cx = (j: number) => 20 + (298 * j) / source.length
  const cy = (v: number) => 143 - (119 * v * charge) / Math.max(1, Math.ceil(fine.span * charge))
  const line = source.map((v) => cx(v.frame) + "," + cy(v.span)).join(" ")
  const label = (x: number) => (x === 0 ? "누설 없음" : n(x * 1000, 0) + " ms")
  const volts = (x: number) => n(x * charge, 2) + " V"
  const time = (t: number) => n((1000 * t) / (source.length * d.main.speed), 2) + " ms"
  return (
    <div className="pair center">
      <div className="stack">
        <h3>유리에서 얼마 동안 전하가 남을까요?</h3>
        <p>
          금속이 물러난 자리에 남은 전하를 가정합니다. 같은 곳을 다시 덮으면 지우고, 드러난 동안에는 시간에
          따라 줄입니다. 누설 시간은 전하가 37%로 줄 때까지 걸린 시간입니다.
        </p>
        <Choices
          label="전하의 누설 시간"
          items={decay}
          value={tau}
          onChange={(t) => {
            set(t)
            seek(report(t).fine.frame)
          }}
          format={label}
        />
        <Range
          label="새로 노출된 면의 전하밀도"
          min={0}
          max={160}
          step={1}
          value={charge}
          onChange={change}
          display={n(charge, 0) + " µC/m²"}
        />
        <Figures
          items={[
            ["최대 전위차 · 288점", volts(fine.span)],
            ["영상 간격 · 48점", volts(sample.span)],
          ]}
        />
        <p>
          가로축 한 주기는 {n(1000 / d.main.speed, 1)} ms입니다. 원은 3D와 같은 간격으로 벽의 높이를 기록한
          경우이고, 실선은 여섯 배 촘촘히 계산한 경우입니다. 두 계산은 전하가 남는 시점부터 따로
          추적했습니다.
        </p>
      </div>
      <div className="stack ccCharge dark" data-cup="charge">
        <h3>컵 안 전위차가 가장 큰 순간 찾기</h3>
        <svg
          viewBox="0 0 340 172"
          role="img"
          aria-label="시간에 따른 컵 안의 가장 높은 전위와 낮은 전위의 차이"
        >
          <path d="M20 24V143H318" fill="none" stroke="#535a5b" />
          <text x="20" y="15">
            {n(Math.max(1, Math.ceil(fine.span * charge)), 0)} V
          </text>
          <text x="20" y="163">
            0
          </text>
          <text x="318" y="163" textAnchor="end">
            {time(source.length)}
          </text>
          <polyline points={line} fill="none" stroke="#7fdccf" strokeWidth="2" />
          {coarse.map((v) => (
            <circle
              key={v.frame}
              cx={cx(6 * v.frame)}
              cy={cy(v.span)}
              r="2.3"
              stroke="#f5c493"
              fill="none"
            />
          ))}
          <path d={"M" + cx(frame) + " 22 V143"} stroke="#aaa" strokeDasharray="3 3" />
          <circle cx={cx(frame)} cy={cy(r.span)} r="4" fill="#fff" />
        </svg>
        <Range
          min={0}
          max={source.length - 1}
          step={1}
          label="마지막 주기 경과"
          value={frame}
          onChange={seek}
          display={time(frame)}
        />
        <div className="ccTurn">
          <button type="button" onClick={() => seek(fine.frame)}>
            최대 전위차로
          </button>
          <span>{volts(r.span)}</span>
        </div>
        <p className="small">
          이 순간 유리에 남은 전하 {n(r.pC * charge, 3)} pC, 전기장에 쌓인 에너지 {n(r.pJ * charge ** 2, 3)}{" "}
          pJ입니다. 1 pJ은 1조분의 1 J입니다.
        </p>
      </div>
    </div>
  )
}
