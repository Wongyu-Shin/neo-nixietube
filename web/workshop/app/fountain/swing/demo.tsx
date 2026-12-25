"use client"

import { useMemo, useState } from "react"
import { number as n, signed } from "../../paths"
import { Model } from "../../model"
import { Range, Figures, Choices, Notes } from "../../ui"
import { pulse, initial, endMs, frameMs, packs, type Settings } from "./circuit"

const mm = (d: number) => n(d, 3) + " mm"
const example = { ...initial, gap: 8 }
const modes = ["전체", "가까이", "표식"] as const

function Track({ points, index, sign }: { points: number[][]; index: number; sign: number }) {
  const range = Math.max(0.1, Math.ceil(points[points.length - 1][1] * 10) * 0.1)
  const px = (i: number) => 44 + (414 * points[i][0]) / frameMs
  const py = (i: number) => 116 - (88 * sign * points[i][1]) / range
  return (
    <svg
      viewBox="0 0 488 242"
      role="img"
      aria-label={"고리의 이동 거리. 0.2초에 " + signed(sign * points[points.length - 1][1], 3) + " mm"}
      className="swTrack"
    >
      {[28, 116, 204].map((y, i) => (
        <g key={y}>
          <text x={34} y={y + 5} textAnchor="end">
            {i === 1 ? "0" : signed((1 - i) * range, 1)}
          </text>
          <line x1="44" y1={y} x2="458" y2={y} stroke="var(--line)" />
        </g>
      ))}
      <text x={44} y={16}>
        mm
      </text>
      <text x={44} y={230}>
        0
      </text>
      <text x={250} y={230} textAnchor="middle">
        100
      </text>
      <text x={458} y={230} textAnchor="end">
        200 ms
      </text>
      <polyline
        fill="none"
        stroke="var(--accent)"
        strokeWidth={3.2}
        strokeLinejoin="round"
        points={points.map((_, i) => px(i) + "," + py(i)).join(" ")}
      />
      <line x1={px(index)} x2={px(index)} y1={28} y2={204} strokeDasharray="3 3" stroke="currentColor" />
      <circle cx={px(index)} cy={py(index)} r={6} fill="var(--accent)" />
    </svg>
  )
}

export function Rig() {
  const [s, set] = useState(example)
  const [side, put] = useState(-1)
  const [mode, look] = useState<(typeof modes)[number]>("가까이")
  const p = useMemo(() => pulse(s), [s])
  const [idx, seek] = useState(p.history.length - 1)
  const [time, x] = p.history[idx]
  const change = (v: Partial<Settings>) => set((z) => ({ ...z, ...v }))
  const sign = -side
  const pitch = packs[s.packing].pitch
  return (
    <>
      <div className="board">
        <div className="stage">
          <Model kind="swing" mode={mode} lift={s.gap} digit={side} turn={sign * x} />
        </div>
        <div className="pad">
          <Choices label="시험대 확대" items={modes} onChange={look} value={mode} />
          <Choices
            label="코일 위치"
            items={[-1, 1]}
            value={side}
            onChange={put}
            format={(v) => (v === -1 ? "왼쪽 코일" : "오른쪽 코일")}
          />
          <Choices
            label="고리의 연결"
            items={["고리 닫음", "고리 열림"]}
            value={s.open ? "고리 열림" : "고리 닫음"}
            onChange={(v) => change({ open: v === "고리 열림" })}
          />
          <Choices
            label="중심 사이 거리"
            items={[6, 8, 10, 12]}
            value={s.gap}
            onChange={(gap) => change({ gap })}
            format={(v) => v + " mm"}
          />
          <Choices
            label="펄스 폭 단계"
            items={[1, 2, 4]}
            value={s.scale}
            onChange={(scale) => change({ scale })}
            format={(v) => "단계 " + v}
          />
          <Range
            label="촬영 시점"
            min={0}
            max={p.history.length - 1}
            value={idx}
            onChange={seek}
            display={n(time, 1) + " ms"}
          />
          <Figures
            items={[
              ["선택한 순간", signed(sign * x, 3) + " mm"],
              ["200 ms 예상", signed(sign * p.x, 3) + " mm"],
            ]}
          />
          <p aria-live="polite">
            {s.open
              ? "연결을 풀면 한 바퀴를 돌아올 길이 끊깁니다. 이 모델에서는 전류가 흐르지 않아 고리가 멈춥니다."
              : side === -1
                ? "왼쪽에서 밀면 오른쪽으로 갑니다. 카메라에서 오른쪽이 양수입니다."
                : "같은 코일을 오른쪽으로 옮겼습니다. 힘이 왼쪽을 향해 부호가 바뀝니다."}
          </p>
        </div>
      </div>
      <div className="pair space">
        <div className="stack">
          <h3>실제로 감은 고리에 맞춰 보세요</h3>
          <Range
            label="매단 전체 질량"
            min={3.6}
            max={6}
            step={0.05}
            value={s.grams}
            onChange={(grams) => change({ grams })}
            display={n(s.grams, 2) + " g"}
          />
          <Range
            label="한 번 왕복"
            min={0.5}
            max={1.2}
            step={0.01}
            value={s.period}
            onChange={(period) => change({ period })}
            display={n(s.period, 2) + " 초"}
          />
          <Range
            label="왕복 뒤 남은 폭"
            min={0.4}
            max={1}
            step={0.01}
            value={s.remain}
            onChange={(remain) => change({ remain })}
            display={n(100 * s.remain, 0) + " %"}
          />
          <Range
            label="고리 이음부 추가 저항"
            min={0}
            max={0.2}
            step={0.005}
            value={s.contact}
            onChange={(contact) => change({ contact })}
            display={n(s.contact, 3) + " Ω"}
          />
          <div>
            <h4>옆 선 중심까지 거리</h4>
            <Choices
              label="권선 간격"
              items={[0, 1, 2]}
              value={s.packing}
              onChange={(packing) => change({ packing })}
              format={(v) => n(packs[v].pitch, 3) + " mm"}
            />
          </div>
          <p className="small">
            같은 감은 수로 위아래와 좌우 간격을 함께 바꿉니다. 3D 모형의 선 간격은 0.60 mm로 고정합니다.
            이음부는 전기적으로만 열고 닫습니다.
          </p>
          <div>
            <button
              className="btn quiet"
              onClick={() => {
                set(example)
                put(-1)
                look("가까이")
                seek(p.history.length - 1)
              }}
            >
              8 mm 계산 예시로
            </button>
          </div>
        </div>
        <div className="stack">
          <h3>처음 0.2초 동안의 움직임</h3>
          <Track points={p.history} index={idx} sign={sign} />
          <Figures
            items={[
              ["평균 힘", signed(sign * p.average, 1) + " µN"],
              ["끝 속도", signed(sign * p.v, 2) + " mm/s"],
            ]}
          />
          <p>
            단계가 높을수록 전압을 거는 시간이 길어집니다. 값은 같은 두께로 반듯하게 감았을 때의 계산입니다.
            전원을 넣기 전에는 코일을 멀리 치우고 작게 흔들어 왕복 시간과 다음 왕복 때의 진폭을 재세요.
          </p>
          <p className="small">
            예를 들어 오른쪽 끝의 위치가 중심에서 처음 1 mm, 다음에 0.75 mm라면 남은 폭은 75%입니다. 두
            위치에 도달한 시각의 차이가 한 번 왕복한 시간입니다.
          </p>
        </div>
      </div>
      <div className="swingSpace">
        <h3>표시등이 꺼진 뒤에도 움직입니다</h3>
        <Figures
          items={[
            [n(endMs, 1) + " ms 위치", signed(sign * p.stopPosition, 3) + " mm"],
            ["되돌아올 수 있는 폭", mm(p.rebound)],
            ["남는 틈 계산", mm(p.clearance)],
          ]}
        />
        <p className="note" role="status">
          {s.gap === 6 || p.clearance <= 0 ? (
            <>
              <b>이 조건은 화면에서만 비교하세요.</b>{" "}
              {p.clearance <= 0
                ? "계산만으로도 접촉을 배제할 수 없습니다."
                : "6 mm 배치는 선 끝과 표식의 제작 오차를 흡수할 여유가 작습니다."}
            </>
          ) : (
            <>
              <b>12 mm, 단계 1부터 시작하세요.</b> 계산한 틈은 실제 합격 판정에 쓸 수 없습니다.
            </>
          )}{" "}
          정지 상태의 틈 {n(s.gap - 4.7)} mm에서 되돌아올 폭을 뺐습니다. 전원을 빼고 전선과 실까지 포함해
          실제 경로를 확인하세요.
        </p>
        <Notes title="계산에 넣은 선 길이와 전류, 발열">
          <div className="gridtable">
            <table className="narrow">
              <thead>
                <tr>
                  <th>선 간격 {n(pitch, 3)} mm</th>
                  <th>고정 코일</th>
                  <th>매단 고리</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["선 길이", n(p.drive.length, 2) + " m", n(p.ring.length, 2) + " m"],
                  ["구리 질량", n(p.drive.grams, 2) + " g", n(p.ring.grams, 2) + " g"],
                  ["구리 저항", n(p.drive.R, 3) + " Ω", n(p.ring.R, 3) + " Ω"],
                  ["자기 인덕턴스", n(p.drive.L, 2) + " µH", n(p.ring.L, 2) + " µH"],
                  ["실효 전류", n(p.current, 3) + " A", n(p.secondary, 3) + " A"],
                  ["최대 절댓값", n(p.top, 3) + " A", n(p.peak, 3) + " A"],
                  [
                    "평균 발열",
                    n(1000 * p.current ** 2 * p.drive.R, 1) + " mW",
                    n(p.ringPower * 1000, 1) + " mW",
                  ],
                ].map(([title, a, b]) => (
                  <tr key={title}>
                    <th>{title}</th>
                    <td>{a}</td>
                    <td>{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            처음 {n(frameMs, 3)} ms 동안의 계산입니다. 고리 발열에는 이음부도 넣었습니다. 4.7 Ω 저항 한
            개에서 {n(p.resistor, 3)} W가 열로 나옵니다. 온도는 저항의 몸체, 반복 간격과 고정 방법에 따라
            달라집니다.
          </p>
          <p>
            고리 연결을 열면 두 번째 회로를 제거합니다. 닫으면 처음 두 선의 상호 인덕턴스는{" "}
            {n(p.start.M, 3)} µH, 1 mm 멀어질 때의 국소 변화율은 {n(p.start.D, 3)} µH/mm입니다. 전원
            에너지에서 손실과 저장분을 뺀 차이는 입력의 {n(1e6 * Math.abs(p.residual), 2)} ppm입니다. 작은
            차이는 계산 자체의 일관성만 점검합니다.
          </p>
        </Notes>
        <Notes title="되돌아올 때의 틈을 어떻게 추정했나요?">
          <p>
            표식 종이의 절반이 2 mm, 고정 코일 중심에서 앞 뚜껑 끝까지가 2.7 mm입니다. 따라서 두 중심이 4.7
            mm까지 가까워지면 처음 닿습니다. 실과 전선의 돌출, 비틀림은 현장에서 확인합니다.
          </p>
          <p>
            전원 차단 시각을 한 곳으로 정하지 않고 계산한 모든 시점에서 변위 x와 속도 v를 확인합니다. 감쇠를
            빼고도 넘어갈 수 없는 진폭 √(x² + v²/ω₀²)의 최댓값은 {mm(p.motionLimit)}입니다. ω₀는 측정한 왕복
            시간과 감쇠에서 구한 고유 각속도입니다.
          </p>
          <p>
            전기를 끊은 뒤 두 회로에 남은 전류로 고리가 더 밀릴 수 있습니다. 추가 이동은 {mm(p.extra)}{" "}
            이내로 잡았습니다. 외부에서 더 이상 에너지가 들어오지 않고, 원형 권선들이 기울지 않은 채
            중심축으로만 움직이는 경우에 쓰는 계산입니다.
          </p>
          <p>
            도선 길이를 ℓ₁, ℓ₂, 접촉 직전 선 중심끼리의 최소 축 거리를 h = 4.7 − 4 × {n(pitch, 3)} mm라고
            둡니다. 노이만 적분을 거리로 미분하면 |dM/dx| ≤ 10⁻⁷ ℓ₁ℓ₂/h² = {n(p.maxSlope, 3)} H/m입니다.
            식에는 길이를 m로 넣습니다.
          </p>
          <p>
            남은 기계 에너지와 자기 에너지의 최대 추정값을 합한 E는{" "}
            {n((p.magnetic + p.mechanical) * 1e6, 2)} µJ입니다. 자기 에너지는 두 최대 전류에 각각 √L을 곱한
            뒤 더한 값의 제곱을 2로 나눴습니다. |M| ≤ √(L₁L₂)이기 때문입니다.
          </p>
          <p>
            i²R₁ + j²R₂ ≥ 2|ij|√(R₁R₂)이므로, 힘의 절댓값을 시간에 따라 더한 충격량은 |dM/dx|의 상한에 E를
            곱하고 2√(R₁R₂)로 나눈 값 이하입니다. 이를 질량과 ω₀의 곱으로 나누면 추가 이동 한계가 됩니다.
            R₁에는 권선과 직렬 저항만 포함해 보수적으로 잡았습니다. 고리가 열렸을 때는 이 추가 힘을 0으로
            둡니다.
          </p>
          <p>
            계산한 폭이 처음 틈보다 크면 이 가정을 적용할 수 없습니다. 음수는 충돌의 깊이를 뜻하지 않습니다.
          </p>
        </Notes>
      </div>
    </>
  )
}
