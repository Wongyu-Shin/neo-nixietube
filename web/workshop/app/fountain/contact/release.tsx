"use client"
import { useState } from "react"
import { Choices, Range, Notes, Out } from "../../ui"
import evidence from "../../data/contactEvidence.json"
import { number as fmt } from "../../paths"
import { uniformRelease } from "./field"

const history = [
  ["공기", "공기", "출발점부터 길게 이어진 금속 자국"],
  ["공기", "저산소 질소", "처음 놓인 자리에서만 보이는 잔사"],
  ["저산소 질소", "공기", "이동 도중 다시 생긴 가느다란 자국"],
  ["질소 → 공기 5분", "저산소 질소", "시작점 둘레의 테두리만 남음"],
]
const cuts = [15, 20, 25, 30, 40, 50]
export function Tracks() {
  const [width, setWidth] = useState(70),
    [cut, change] = useState(1)
  const rows = evidence.lines.filter((r) => r[0] === width)
  return (
    <div className="board">
      <div className="stage pad">
        <div className="tag">논문 사진 S5　/　중간 경로의 명암 차이</div>
        {rows.map((r, i) => (
          <div key={i} className="ctTrack">
            <div className="ctChartRow">
              <b>
                {String.fromCharCode(97 + i)}　{history[i][0]} → {history[i][1]}
              </b>
              <strong>{r[4 + cut]} / 105줄</strong>
            </div>
            <div className="ctTrackGauge">
              <i style={{ width: (r[4 + cut] / 105) * 100 + "%" }} />
            </div>
            <div className="ctChartRow">
              <span>{history[i][2]}</span>
              <span>중앙값 {fmt(r[3], 2)}</span>
            </div>
          </div>
        ))}
        <p className="small">
          막대는 기준을 넘은 가로줄의 비율입니다. 사진 한 장에 그은 105줄이 독립된 실험 105회를 의미하지는
          않습니다.
        </p>
      </div>
      <div className="pad">
        <h3>사진에서 줄무늬 찾기</h3>
        <p>
          논문의 네 사진에서 출발점과 도착점을 건너뛰고 가운데를 가로로 읽었습니다. 한 줄의 밝은 쪽과 어두운
          쪽 차이가 클수록 자국이 두드러져 보입니다.
        </p>
        <Range
          label="명암 차이 기준"
          value={cut}
          min={0}
          max={cuts.length - 1}
          display={cuts[cut] + " / 255 초과"}
          onChange={change}
        />
        <Choices
          label="읽어 들인 폭"
          items={[50, 70, 90]}
          onChange={setWidth}
          value={width}
          format={(v) => v + " px"}
        />
        <p>
          네 사진 모두 같은 기준과 폭을 씁니다. 기준을 높이면 가는 자국이 먼저 사라집니다. 조명과 그림자까지
          포함한 값이어서 보이지 않는 산화막이나 전도성은 따로 확인해야 합니다.
        </p>
        <Out href="https://pmc-oa-opendata.s3.amazonaws.com/PMC13509053.1/SMLL-22-e74609-s001.pdf#page=6">
          저자들이 촬영한 원본 네 장
        </Out>
      </div>
    </div>
  )
}

const widths = [1, 10, 30, 100, 300, 1000, 3000, 10000, 30000, 100000]
const delays = [0, 1, 10, 50, 100, 500, 1000, 3000]
function ms(t: number) {
  return t < 1000 ? t + " ms" : t / 1000 + "초"
}
export function Peeling() {
  const vals = evidence.speed
  const [index, choose] = useState(5)
  const [width, W] = useState(3),
    [tau, T] = useState(5),
    [delay, D] = useState(2)
  const f = uniformRelease(widths[width], delays[delay], widths[tau])
  return (
    <div className="pair">
      <div className="stack">
        <div className="tag">실험값　/　EGaIn을 당긴 속도</div>
        <h3>천천히 떼어도 실패할 수 있습니다</h3>
        <p>
          Jung 등은 유리 위 합금을 당겨 산화막이 찢어지는 조건을 살폈습니다. 같은 0.003 mm/s에서도 막이
          벗겨지는 각도에 따라 결과가 달랐습니다. 아래는 별도의 속도 시험표에 있는 12개 기록입니다.
        </p>
        <div className="ctSpeed" aria-label="각 속도에서 남은 자국">
          {vals.map(([v, ok], i) => (
            <button
              type="button"
              key={v}
              onClick={() => choose(i)}
              aria-pressed={index === i}
              className={ok ? "clean" : ""}
            >
              <b>{v.toFixed(3)}</b> <span>{ok ? "깨끗함" : "잔사"}</span>
            </button>
          ))}
        </div>
        <p role="status">
          <b>{vals[index][0].toFixed(3)} mm/s</b>에서 {vals[index][1] ? "자국 없이 떨어진" : "자국이 남은"}{" "}
          기록입니다.{" "}
          {vals[index][0] > 0.1 && vals[index][1] === 1
            ? "0.1 mm/s를 넘긴 성공 사례입니다."
            : "속도만으로 다음 시료의 결과를 정할 수 없습니다."}
        </p>
        <Notes title="40°가 가리키는 각도">
          <p>
            <Out href="https://www.nature.com/articles/s41467-025-66383-7#Fig3">
              접촉각과 산화막 박리 실험
            </Out>
            의 아주 느린 조건에서 유리와 막이 만나는 국소 각도가 약 40° 이상이면 깨끗이 떨어졌습니다. 아래판
            위에 멈춘 액체 전체의 접촉각과는 측정 대상이 다릅니다. 속도 표는 0.145와 0.147 mm/s 사이에서
            결과가 갈렸지만 각 속도를 여러 번 반복해 성공률을 구한 표는 아닙니다.
          </p>
        </Notes>
      </div>
      <div className="stack">
        <div className="tag">계산 예시　/　떨어지는 중 사라지는 전하</div>
        <h3>금속을 떼는 동안 전하가 샌다면</h3>
        <p>
          촬영한 영상에서 유리의 첫 부분과 마지막 부분이 드러난 시간을 읽습니다. 같은 속도로 판을 당겨도
          금속이 붙어 버티다 한 번에 떨어지면 이 시간은 짧아집니다.
        </p>
        <div className="ctRetention">
          <strong>{fmt(f * 100, f > 0.01 ? 1 : 3)}%</strong>
          <span>읽을 때 남은 전하</span>
          <div className="ctBars" aria-hidden="true">
            {Array.from({ length: 32 }, (_, i) => (
              <i
                key={i}
                style={{
                  height:
                    Math.exp(-((widths[width] * (31 - i)) / 31 + delays[delay]) / widths[tau]) * 100 + "%",
                }}
              />
            ))}
          </div>
          <div className="ctChartRow">
            <span>먼저 드러난 자리</span>
            <span>마지막 자리</span>
          </div>
        </div>
        <Range
          label="첫 이탈부터 마지막까지 T"
          min={0}
          max={widths.length - 1}
          value={width}
          onChange={W}
          display={ms(widths[width])}
        />
        <Range
          label="다 떨어진 뒤 대기 d"
          min={0}
          max={delays.length - 1}
          value={delay}
          onChange={D}
          display={ms(delays[delay])}
        />
        <Range
          label="전하가 37%로 줄 때까지 τ"
          min={0}
          max={widths.length - 1}
          value={tau}
          onChange={T}
          display={ms(widths[tau])}
        />
        <Notes title="남는 비율을 계산한 식">
          <p>
            노출 면적이 시간에 비례하고 새 면적마다 같은 양의 전하가 생긴다고 놓습니다. 드러난 뒤 t만큼 지난
            곳에는 exp(−t/τ)가 남습니다. 이를 전체 면적으로 평균하면 exp(−d/τ) × (1 − exp(−T/τ)) ×
            τ/T입니다. 실제로는 영상의 프레임마다 새로 드러난 면적을 가중치로 쓰고, 같은 틈에서 여러 시점의
            전하를 읽어 τ를 추정합니다. 한 지수로 맞지 않으면 시간별 관측값을 그대로 씁니다.
          </p>
        </Notes>
      </div>
    </div>
  )
}
