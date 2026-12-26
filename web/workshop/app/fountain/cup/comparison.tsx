"use client"
import { useState } from "react"
import { number as n } from "../../paths"
import { Figures, Range, Choices } from "../../ui"
import { Timeline } from "../rock/timeline"
import { d, um, ways, labels, track, envelope, distances, frequencies, scan, budget } from "./data"

export function Pool() {
  return <Timeline kind="cup" data={track} speed={d.main.speed} />
}

const tones = ["#7fdccf", "#ecba8d", "#a2b6ef", "#f49da1"]
const X = (i: number) => 34 + i * 20
const Y = (y: number) => 153 - y * 12500
export function MapPlot() {
  const [index, seek] = useState(6)
  const [gap, pick] = useState(4)
  const rate = frequencies[index]
  const { model, checked } = scan(gap, rate)
  return (
    <div className="pair center">
      <div className="stack ccPlot">
        <svg
          viewBox="0 0 340 204"
          role="img"
          aria-label="코일을 가깝게 옮길수록 주파수에 따라 벽의 이동 폭이 커집니다. 8 mm는 전 구간에서 정지합니다."
        >
          <text x={34} y={15}>
            둘레 평균 · µm
          </text>
          {[0, 5, 10].map((v) => (
            <g key={v}>
              <path d={"M34 " + Y(v * 0.001) + " h280"} stroke="#53595b" fill="none" />
              <text x={22} y={Y(v * 0.001) + 4} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {[0, 4, 8, 12, 14].map((i) => (
            <text key={i} x={X(i)} y={172} textAnchor="middle">
              {n(frequencies[i] / 1000, 2)}
            </text>
          ))}
          <text x={314} y={196} textAnchor="end">
            초당 미는 횟수 · Hz
          </text>
          <path stroke="#ddd" strokeDasharray="3 3" d={"M" + X(index) + " 22 V155"} />
          {distances.map((g, k) => (
            <g key={g} stroke={tones[k]} fill="none" opacity={g === gap ? 1 : 0.4}>
              <polyline
                points={frequencies.map((m, i) => [X(i), Y(scan(g, m).model.mean)].join(",")).join(" ")}
                strokeWidth={g === gap ? 2.5 : 1.3}
              />
            </g>
          ))}
          {checked && (
            <g fill="none" stroke="#fff" strokeWidth="1.7">
              {frequencies.map((m, i) => {
                const q = scan(gap, m).checked
                return q ? <rect key={m} x={X(i) - 3} y={Y(q.mean) - 3} width={6} height={6} /> : null
              })}
            </g>
          )}
          <circle
            cx={X(index)}
            cy={Y(model.mean)}
            fill={tones[distances.indexOf(gap)]}
            stroke="#1a1e1e"
            strokeWidth="2"
            r={6}
          />
          {frequencies.map((r, i) => (
            <rect
              x={X(i) - 10}
              width="20"
              y="20"
              height="142"
              key={r}
              fill="transparent"
              onClick={() => seek(i)}
              style={{ cursor: "pointer" }}
            />
          ))}
        </svg>
        <Choices
          items={distances}
          label="심에서 금속까지"
          value={gap}
          onChange={pick}
          format={(g) => (
            <>
              <i style={{ background: tones[distances.indexOf(g)] }} />
              {g} mm
            </>
          )}
        />
        <Range
          label="초당 미는 횟수"
          min={0}
          max={frequencies.length - 1}
          step={1}
          value={index}
          onChange={seek}
          display={n(rate / 1000, 3) + " Hz"}
        />
      </div>
      <div className="stack" aria-live="polite" data-cup="scan">
        <h3>
          {gap} mm 간격에서 {n(rate / 1000, 3)} Hz로 밀면
        </h3>
        <Figures
          items={[
            ["48주기 · 벽 평균", um(model.mean)],
            ["72주기 · 더 촘촘히", checked ? um(checked.mean) : "계산 안 함"],
            ["48주기 · 액면 최대", n(model.surface, 3) + " mm"],
            ["48주기 · 발열", n(model.total, 3) + " W"],
          ]}
        />
        <p>
          실선은 주파수 15개와 간격 4개를 조합한 60가지 결과입니다. 4 mm와 8 mm에서는 속도를 열 개 골라
          공간을 더 잘게 나누고 72주기까지 계산했습니다. 흰 네모가 그 결과입니다.
        </p>
        <p>
          4 mm에서 처음에는 8.175 Hz가 가장 좋았지만 다시 계산하니 8.125 Hz에서 가장 컸습니다. 전원을 소수점
          셋째 자리까지 맞추라는 뜻으로 읽으면 안 됩니다. 시편에서 8.1~8.2 Hz 근방의 반응을 먼저 확인할
          이유입니다.
        </p>
      </div>
    </div>
  )
}

const criteria = ["같은 순간 한도", "같은 발열"] as const
export function Shapes() {
  const [mode, pick] = useState<(typeof criteria)[number]>(criteria[0])
  const a = criteria.indexOf(mode)
  const rows = ways[a]
  const best = Math.max(...rows.map((r) => r.mean))
  return (
    <div className="pair space center">
      <div className="stack">
        <h3>언제까지 세게 밀어야 할까요?</h3>
        <p>
          한 주기 가운데 전류를 크게 유지하는 시간을 바꿉니다. 그림은 가장 세게 밀 때를 1로 둔 세 가지
          전류의 외곽선입니다. 실제 힘은 전류의 제곱에 가깝게 변합니다.
        </p>
        <svg
          className="ccShape"
          role="img"
          aria-label="같은 꼭대기를 지나는 세 파형. 넓은 봉우리가 더 오래 큰 전류를 흘립니다."
          viewBox="0 0 330 125"
        >
          <path
            d="M18 16V104H314 M18 60H314 M166 16V104"
            fill="none"
            stroke="#636c6a"
            strokeDasharray="4 4"
          />
          {labels.map((key, k) => (
            <polyline
              key={key}
              stroke={tones[k]}
              strokeWidth="2.3"
              fill="none"
              points={Array.from({ length: 121 }, (_, j) =>
                [18 + j * (296 / 120), 104 - 88 * envelope(k, j / 120 - 0.5)].join(","),
              ).join(" ")}
            />
          ))}
          <text x="4" y="20">
            1
          </text>
          <text x="4" y="108">
            0
          </text>
          <text x="18" y="120">
            0
          </text>
          <text x="313" y="120" textAnchor="end">
            {n(1000 / d.main.speed, 1)} ms
          </text>
        </svg>
      </div>
      <div className="stack">
        <Choices items={criteria} label="비교 조건" value={mode} onChange={pick} />
        <div className="stack ccChart" data-cup="wave" aria-live="polite">
          {labels.map((key, i) => (
            <div key={key}>
              <div>
                <span>
                  <i style={{ background: tones[i] }} />
                  {key}
                </span>
                <strong>{um(rows[i].mean)}</strong>
              </div>
              <div>
                <span>순간 {n(rows[i].boundA, 2)} A 이내</span>
                <span>{n(rows[i].total, 3)} W</span>
              </div>
              <div className="ccBar">
                <div style={{ width: rows[i].mean * 10000 + "%", background: tones[i] }} />
              </div>
            </div>
          ))}
          <p>
            {a === 0
              ? "12 V와 3 A를 넘지 않게 계산하니 넓은 봉우리가 유리합니다. 대신 코일과 합금에 열이 더 많이 납니다."
              : "발열을 0.32 W로 맞추면 좁은 봉우리가 유리합니다. 오래 세게 밀면 같은 발열 조건을 맞추기 위해 최대 전류를 더 줄여야 합니다."}{" "}
            이 조건에서 가장 큰 평균 폭은 {um(best)}입니다.
          </p>
        </div>
      </div>
    </div>
  )
}

const cases = [
  "기준",
  "8 mm 간격",
  "간격 +0.5 mm",
  "중심 쪽 2 mm",
  "심 빼기",
  "5 V 제한",
  "2 A 제한",
  "감쇠 4배",
  "벽 저항 2배",
  "벽 저항 절반",
  "144주기",
  "더 촘촘히",
] as const
const variants = [
  d.main,
  d.far,
  d.lift05,
  d.east8,
  d.air,
  d.g45V3A,
  d.g412V2A,
  d.g4loss,
  d.g4stick,
  d.g4weak,
  d.late,
  d.high,
]
export function Tolerance() {
  const [name, pick] = useState<(typeof cases)[number]>("기준")
  const r = variants[cases.indexOf(name)]
  return (
    <div className="stack" data-cup="test">
      <Choices items={cases} value={name} label="바꿀 조건" onChange={pick} />
      <Figures
        items={[
          ["벽 평균", um(r.mean)],
          ["벽 최대", um(r.peak)],
          ["액면 최대", n(r.surface, 3) + " mm"],
          ["계산 발열", n(r.total, 3) + " W"],
        ]}
      />
      <p>
        {name === "벽 저항 2배"
          ? "벽의 선이 거의 고정돼 안쪽 물결이 오히려 큽니다."
          : r.peak < 0.000005
            ? "물결은 남아 있지만 이 계산에서는 벽의 접촉선이 움직이지 않습니다."
            : "움직인 곳만 골라 보더라도 매번 1 mm를 달성한 구간이 없습니다."}{" "}
        심의 위치는 원통 중심에서 {n(r.offset, 0)} mm, 바닥 간격은 {n(r.gap, 1)} mm입니다. 여기서 고른 항목
        하나만 바꾸며 위의 3D는 기준 조건으로 유지됩니다.
      </p>
    </div>
  )
}
const core = ["페라이트 심", "심 없음"] as const
export function Low() {
  const [gap, choose] = useState(8),
    [off, move] = useState(10),
    [kind, pick] = useState<(typeof core)[number]>(core[0])
  const b = budget(gap, off, kind === core[0] ? 125 : 1)
  return (
    <div className="pair">
      <div className="stack">
        <h3>고정 자석을 더하고 교류를 느리게 하면</h3>
        <p>
          코일의 전류를 초당 8.2번 바꾸고 최대 3 A로 제한합니다. 금속을 만지지 않는 고정 자석이 얼마만큼
          도움이 될지, 먼저 에너지로 걸러 봅니다.
        </p>
        <Choices
          label="느린 교류의 바닥 간격"
          items={[8, 4]}
          value={gap}
          onChange={choose}
          format={(x) => "간격 " + x + " mm"}
        />
        <Choices
          label="느린 교류의 코일 위치"
          items={[10, 0]}
          value={off}
          onChange={move}
          format={(x) => (x ? "중심에서 10 mm" : "정중앙")}
        />
        <Choices label="느린 교류의 심" items={core} value={kind} onChange={pick} />
      </div>
      <div className="stack" aria-live="polite" data-cup="limit">
        <Figures
          items={[
            ["금속이 쓸 수 있는 최대", n(b.power, 3) + " µW"],
            ["벽을 1 mm 쓸려면", n(b.dry, 2) + " µW"],
          ]}
        />
        <div
          className="ccBar"
          role="img"
          aria-label={"필요한 양의 " + n(b.width * 100, 2) + " 퍼센트 이하"}
        >
          <div style={{ width: b.width * 100 + "%", background: tones[0] }} />
        </div>
        <p>
          고정 자석이 추가로 공급하는 평균 일은 0입니다. 이 코일의 자기장이 같은 크기로 변하는 한, 점성
          손실을 빼기 전부터 필요한 일의 {n(100 * b.width, 2)}% 이하입니다. 전부 벽에 써도 평균 왕복 폭은{" "}
          {um(b.width)} 이하입니다.
        </p>
      </div>
    </div>
  )
}
