"use client"
import { useState } from "react"
import { Choices, Figures, Range } from "../../ui"
import { number as n, signed } from "../../paths"
import { speeds, sticky, input, carriers, gaps, losses, pinning, envelope, clean } from "./compare"

const pct = (v: number) => n(100 * v, 1) + "%"
const mm = (v: number) => n(clean(v), 2) + " mm"
const angle = ["동", "북", "서", "남"]
export function Drive() {
  const [tick, set] = useState(0)
  const theta = (2 * Math.PI * tick) / 48
  return (
    <div className="orDrive">
      <svg
        viewBox="0 0 376 316"
        aria-label="위에서 내려다본 네 코일의 전류 크기와 한 바퀴 도는 변조 방향"
        role="img"
      >
        <circle cx="188" cy="158" r="145" fill="none" stroke="#4c5556" />
        <circle cx="188" cy="158" r="102" stroke="#687174" strokeDasharray="2 7" fill="none" />
        {angle.map((name, j) => {
          const a = Math.PI * j * 0.5,
            q = envelope(j, tick / 48)
          const x = 188 + Math.cos(a) * 102,
            y = 158 - Math.sin(a) * 102
          return (
            <g key={j} transform={"translate(" + x + " " + y + ")"} textAnchor="middle">
              <circle r="48" fill="#171e21" stroke="#465155" />
              <circle
                r="43"
                fill="none"
                stroke={q.shift >= 0 ? "#fc9e56" : "#75d3c7"}
                strokeWidth="4"
                pathLength="1"
                strokeDasharray={q.rms / 4.46 + " 1"}
                transform="rotate(-90)"
              />
              <text y="-16">{name}</text>
              <text y="7" fontSize="17" fontWeight="600">
                {n(q.rms, 2)} A
              </text>
              <text y="26" fill="#c0c9c8">
                {signed(q.phase, 0)}°
              </text>
            </g>
          )
        })}
        <g transform={"translate(188 158) rotate(" + (-theta * 180) / Math.PI + ")"} fill="#ffa45d">
          <path d="M-26 -1.6L18 -1.6L18 -7L34 0L18 7L18 1.6L-26 1.6Z" />
          <path d="M24 -24A34 34 0 0 0 -21 -27" stroke="#ffa45d" fill="none" />
          <path d="M-26 -22L-20 -34L-19 -27L-11 -24Z" />
        </g>
      </svg>
      <Range
        label="한 바퀴의 진행"
        min={0}
        max={47}
        value={tick}
        onChange={set}
        display={n((1000 * tick) / (48 * 6.2), 1) + " ms"}
      />
      <p className="small">
        화살표는 느리게 바뀌는 전류 성분의 방향입니다. 각 코일의 원은 빠른 진동의 실효값 크기, 각도는 기준
        신호와의 위상차입니다. 주황색과 청록색은 추가하는 성분의 부호입니다. 액면은 힘보다 늦게 반응합니다.
      </p>
    </div>
  )
}

export function Tune() {
  const [gap, change] = useState<number>(5)
  const [step, move] = useState(3)
  const { rows, best } = speeds(gap)
  const q = rows[step]
  const x = (v: number) => 36 + (316 * (v - 5.8)) / 1.4
  const y = (v: number) => 205 - 86 * clean(v)
  const dots = rows.map((a) => x(a.speed) + "," + y(a.whole)).join(" ")
  const mark = (s: number) => [x(s), y(rows.find((a) => a.speed === s)!.whole)]
  const [bx, by] = mark(best.speed)
  return (
    <div className="pair orTune">
      <div className="stack">
        <h3>심 끝에서 금속 바닥까지</h3>
        <Choices
          label="심과 금속 사이"
          value={gap}
          items={gaps}
          format={(g) => g + " mm"}
          onChange={change}
        />
        <Range
          label="물결 속도"
          value={step}
          max={rows.length - 1}
          min={0}
          onChange={move}
          display={n(q.speed) + " Hz"}
        />
        <div className="row">
          <button className="btn" type="button" onClick={() => move(rows.indexOf(best))}>
            이 거리에서 가장 크게 움직인 속도
          </button>
          <button
            className="btn quiet"
            type="button"
            onClick={() => {
              change(5)
              move(3)
            }}
          >
            5 mm로 초기화
          </button>
        </div>
        <Figures
          items={[
            ["가장 작은 이동 폭", mm(q.whole)],
            ["가장 큰 이동 폭", mm(q.peak)],
            ["한 바퀴가 지난 자리", n(clean(q.area)) + " mm²"],
            ["합금에 생기는 열", n(q.metal, 2) + " W"],
          ]}
        />
        <p className="small" aria-live="polite">
          {q.whole >= 1
            ? "모든 계산 지점이 두 주기 모두 1 mm를 넘습니다."
            : q.peak < 0.001
              ? "벽에서는 거의 멈춥니다. 금속 표면 안쪽에서는 최대 " + mm(q.surface) + " 움직입니다."
              : "둘레 전체에서 1 mm를 넘기지 못합니다."}{" "}
          선택한 거리에서 속도를 바꿔 얻은 가장 큰 최솟값은 {n(best.speed)} Hz에서 {mm(best.whole)}입니다.
        </p>
      </div>
      <div className="stack">
        <svg
          className="orPlot"
          viewBox="0 0 380 246"
          role="img"
          aria-label="속도별 벽의 최소 이동 폭, 주황색 점은 선택한 속도"
        >
          <text x="10" y="13">
            mm
          </text>
          {[0, 0.5, 1, 1.5, 2].map((v) => (
            <g key={v}>
              <line
                x1="36"
                y1={y(v)}
                x2="352"
                y2={y(v)}
                stroke="currentColor"
                opacity={v === 1 ? 0.68 : 0.2}
                strokeDasharray={v === 1 ? "4 3" : ""}
              />
              <text x="28" y={y(v) + 5} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {[5.8, 6.2, 6.6, 7, 7.2].map((v) => (
            <text key={v} x={x(v)} y="227" textAnchor="middle">
              {n(v)}
            </text>
          ))}
          <text x="355" y="244">
            Hz
          </text>
          <polyline points={dots} fill="none" stroke="#208379" strokeWidth="2.5" />
          <circle cx={bx} cy={by} r="8" fill="none" stroke="#208379" />
          {rows.map((a, i) => (
            <g key={a.speed} onClick={() => move(i)} style={{ cursor: "pointer" }}>
              <circle
                cx={x(a.speed)}
                cy={y(a.whole)}
                r={i === step ? 5.4 : 3.5}
                fill={i === step ? "#d7521c" : "#208379"}
              />
              <circle cx={x(a.speed)} cy={y(a.whole)} r="11" fill="transparent" />
            </g>
          ))}
        </svg>
        <p className="small">
          초록 테두리는 표시된 14가지 속도 중 최대입니다. 가로 점선은 비교를 위해 정한 1 mm입니다. 점을
          선택하거나 왼쪽 조절 막대를 움직여 보세요. 선은 계산한 조건을 잇는 표시입니다. 선 위의 다른 속도는
          따로 계산해야 합니다.
        </p>
      </div>
    </div>
  )
}

export function Budget() {
  const [hz, set] = useState<number>(1900)
  const a = input(hz)
  return (
    <div className="stack">
      <Choices
        label="빠른 전류의 중심 주파수"
        items={carriers}
        value={hz}
        onChange={set}
        format={(v) => n(v, 0) + " Hz"}
      />
      <div className="gridtable">
        <table className="narrow">
          <thead>
            <tr>
              <th>중심 주파수</th>
              <th>선택한 속도</th>
              <th>최소 이동 폭</th>
              <th>피상 전력</th>
              <th>합금 발열</th>
            </tr>
          </thead>
          <tbody>
            {carriers.map((v) => {
              const p = input(v)
              return (
                <tr key={v} className={v === hz ? "selected" : ""}>
                  <th>{n(v, 0)} Hz</th>
                  <td>{n(p.speed)} Hz</td>
                  <td>{mm(p.whole)}</td>
                  <td>{n(p.va)} VA</td>
                  <td>{n(p.metal, 2)} W</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <Figures
        items={[
          ["최소 이동 폭", mm(a.whole)],
          ["벽을 오간 면적", n(a.area) + " mm²"],
          ["네 코일의 열", n(a.copper, 2) + " W"],
          ["코일과 합금의 열 합계", n(a.metal + a.copper, 2) + " W"],
        ]}
      />
      <p className="small">
        각 주파수에서 6.2~6.7 Hz를 0.1 Hz 간격으로 비교했습니다. 발열은 이상화한 구리 저항과 유도전류로
        생기는 값입니다. 고주파에서의 추가 저항과 심·전원 손실은 부품의 온도와 함께 따로 확인해야 합니다.
      </p>
    </div>
  )
}

export function Hold() {
  const [loss, setLoss] = useState<number>(0.005),
    [width, setWidth] = useState<number>(1)
  const a = sticky(loss, width)
  return (
    <div className="stack">
      <h3>더 잘 달라붙는 유리라면</h3>
      <p>
        벽을 따라 올라갈 때와 내려갈 때의 접촉각이 다릅니다. 이 차이가 물결을 붙드는 효과를 배수로 바꿉니다.
        또 금속이 흔들리며 잃는 에너지를 추가 감쇠로 조절합니다.
      </p>
      <span>벽이 붙드는 힘의 한계</span>
      <Choices
        label="벽이 붙드는 힘의 한계"
        items={pinning}
        value={width}
        onChange={setWidth}
        format={(w) => w + "배"}
      />
      <span>추가 감쇠비</span>
      <Choices label="추가 감쇠비" items={losses} value={loss} onChange={setLoss} format={pct} />
      <Figures
        items={[
          ["최소 이동 폭", mm(a.whole)],
          ["최대 이동 폭", mm(a.peak)],
          ["벽을 오간 면적", n(clean(a.area)) + " mm²"],
          ["표면 전체 중 최대", mm(a.surface)],
        ]}
      />
      <p className="small">
        5 mm · 4,000 Hz · 6.2 Hz에서 비교한 가정입니다. 산화막을 실제로 재어 배수로 바꾼 수치는 없습니다.
      </p>
    </div>
  )
}
