"use client"
import { useState } from "react"
import { example, measure, type Sample } from "./caliper"
import { Figures, Go, Notes, Out, Step } from "../../ui"
import { number as n } from "../../paths"
import rock from "../../data/rock.json"

const cases = rock.material
  .filter((r, i) => i % 2 === 1 && r.grams === 20 && r.advance < 150)
  .sort((a, b) => a.diameter - b.diameter)
const keys = Object.keys(example) as (keyof Sample)[]
const initial = Object.fromEntries(keys.map((k) => [k, String(example[k])])) as Record<keyof Sample, string>
const mm = (x: number) => n(x, 2) + " mm"

function Gauge({ sample: a, diameter, foot }: { sample: Sample; diameter: number; foot: number }) {
  const y = (h: number) => 322 - (h * 271) / a.rim
  const r = Math.min(65, (a.od * 0.5 * 271) / a.rim)
  const u = (r * diameter) / a.od
  const end = y(foot)
  return (
    <svg
      className="rodChart"
      viewBox="0 0 448 390"
      role="img"
      aria-label="검사용 물높이 두 개와 병 입구부터 안쪽 바닥까지의 깊이"
    >
      <g stroke="#81b7bd" strokeWidth="2.3" fill="#303d40">
        <path
          d={`M${216 - r * 0.55} 51V72Q${216 - r} 75 ${216 - r} 97V308Q${216 - r} 322 ${229 - r} 322H${203 + r}Q${216 + r} 322 ${216 + r} 308V97Q${216 + r} 75 ${216 + r * 0.55} 72V51`}
        />
        <path
          d={`M${216 - u * 0.54} 51V76Q${216 - u} 83 ${216 - u} 100V${end}H${216 + u}V100Q${216 + u} 83 ${216 + u * 0.54} 76V51`}
          strokeWidth="1.1"
          fill="#14191a"
        />
      </g>
      <clipPath id="measureColumn">
        <path
          d={`M${216 - u * 0.54} 51V76Q${216 - u} 83 ${216 - u} 100V${end}H${216 + u}V100Q${216 + u} 83 ${216 + u * 0.54} 76V51`}
        />
      </clipPath>
      <g clipPath="url(#measureColumn)">
        {[a.hi, a.lo].map((h, j) => (
          <rect key={j} x="137" width="163" y={y(h)} height={end - y(h)} fill={j ? "#38757b" : "#255058"} />
        ))}
      </g>
      <g fill="#d7deda">
        <path d="M125 48H312 M125 322H312" stroke="#8e9b9c" strokeDasharray="4 4" />
        <path d={"M235 50V" + end} stroke="#dcb279" strokeWidth="5" />
        <path
          d={"M303 51V" + end + "H239 M299 51H307 M299 " + end + "H307"}
          fill="none"
          stroke="#dcb279"
          strokeWidth="1.6"
        />
        <text x="311" y="135">
          입구에서
        </text>
        <text x="311" y="158">
          바닥까지
        </text>
        <text x="311" y="184" fill="#ffb36c">
          {n(a.depth, 1)} mm
        </text>
        <text x="216" y="26" textAnchor="middle">
          입구 윗면
        </text>
        <text x="216" y="354" textAnchor="middle">
          유리를 놓은 평면
        </text>
        {[a.hi, a.lo].map((h, j) => {
          const v = j ? 277 : 151
          return (
            <g key={j}>
              <path
                d={`M24 ${v}H126 L${216 - u} ${y(h)}h${2 * u}`}
                stroke="#98dfe3"
                fill="none"
                strokeWidth="1.6"
              />
              <text x="24" y={v - 30}>
                {j ? "낮은 수위" : "높은 수위"}
              </text>
              <text x="24" y={v - 8} fill="#98dfe3">
                {n(h, 1)} mm
              </text>
              <text x="24" y={v + 22}>
                {n(j ? a.first : a.last, 2)} g
              </text>
            </g>
          )
        })}
      </g>
    </svg>
  )
}

export function Bottle() {
  const [fields, set] = useState(initial)
  const state = Object.fromEntries(
    keys.map((k) => [k, fields[k].trim() === "" ? NaN : Number(fields[k])]),
  ) as Sample
  const result = measure(state)
  function edit(k: keyof Sample, desc: string) {
    return (
      <label>
        <span>{desc}</span>
        <input
          type="number"
          min={0}
          step="any"
          autoComplete="off"
          inputMode="decimal"
          value={fields[k]}
          onChange={(e) => set({ ...fields, [k]: e.currentTarget.value })}
        />
      </label>
    )
  }
  return (
    <div id="measure" className="space">
      <h3>열린 병 한 개와 물로 치수를 확인합니다</h3>
      <p>
        병을 자르지 않고도 좁은 입구 아래의 몸통을 잴 수 있습니다. 입력해 둔 값은 안지름 26 mm에 가까운 가상
        예제입니다. 이 병의 제조사 치수로 쓰지 마세요.
      </p>
      <div className="space pair">
        <div className="stack">
          <div className="stage pad">
            {typeof result === "string" ? (
              <p className="note" role="status">
                {result}
              </p>
            ) : (
              <>
                <Gauge sample={state} diameter={result.bore} foot={result.floor} />
                <Figures
                  items={[
                    ["구간 평균 안지름", mm(result.bore)],
                    ["안지름 범위", n(result.low, 2) + "~" + mm(result.high)],
                    ["바닥 가운데 높이", mm(result.floor)],
                    ["심에서 바닥 안쪽까지", mm(result.clearance)],
                  ]}
                />
                <p className="small">
                  {result.small <= state.base + state.guard
                    ? "깊이 오차가 너무 커 바닥 높이를 구별하기 어렵습니다."
                    : "받침과 추가 부품의 치수를 고정하면 심에서 금속까지 " +
                      n(result.small, 2) +
                      "~" +
                      mm(result.large) +
                      "입니다."}{" "}
                  {result.high >= state.od
                    ? "안지름 오차 범위가 바깥지름에 닿습니다. 더 세밀하게 재세요."
                    : ""}
                </p>
              </>
            )}
          </div>
          <div>
            <Go href="/build/?item=fit#price" quiet>
              병 한 개부터 견적 보기
            </Go>
          </div>
        </div>
        <div className="stack">
          <div className="vialInputs">
            {edit("lo", "낮은 수위 mm")}
            {edit("first", "처음 질량 g")}
            {edit("hi", "높은 수위 mm")}
            {edit("last", "나중 질량 g")}
            {edit("z", "길이 한 번 오차 ±mm")}
            {edit("mg", "무게 한 번 오차 ±g")}
            {edit("od", "몸통 바깥지름 mm")}
            {edit("rim", "입구 윗면 높이 mm")}
            {edit("depth", "입구부터 안쪽 바닥 mm")}
            {edit("base", "심부터 병을 놓는 면 mm")}
            {edit("guard", "추가되는 층 두께 합 mm")}
          </div>
          <div>
            <button className="btn quiet" onClick={() => set(initial)}>
              원통 예제 복원
            </button>
          </div>
          <p className="small">
            길이는 병을 놓은 평면이 0입니다. 깊이만 입구에서 내려가며 잽니다. 기본 받침의 높이 3 mm는 실패
            0.8, 공기층 0.4, 덮개 1.8 mm의 합입니다. 바깥 용기 바닥이나 별도 지지대가 있으면 그만큼을
            더합니다.
          </p>
        </div>
      </div>
      <div className="pair space">
        <div>
          <Step n="1" title="입구와 바닥을 먼저 확인합니다">
            <p>
              비어 있고 깨끗한 병을 평평한 곳에 둡니다. 둥글고 부드러운 수지 막대를 바닥 가운데에 살짝 닿게
              한 뒤 입구 높이를 표시합니다. 병 전체 높이에서 이 길이를 빼면 탁자에서 바닥 안쪽까지의 거리가
              나옵니다. 안쪽과 바깥쪽의 굴곡을 합친 값입니다. 유리의 최소 두께를 뜻하지 않습니다.
            </p>
          </Step>
          <Step n="2" title="두 수위에서 각각 질량을 잽니다">
            <p>
              막대를 빼고 병은 열린 상태로 둡니다. 곧은 몸통에서 어깨와 둥근 바닥을 피한 두 높이를 정합니다.
              실온의 물을 조금씩 더해 가면서 수면 중앙의 낮은 지점을 눈높이에서 읽습니다. 병 바깥을 말리고
              같은 저울에서 같은 영점을 씁니다.
            </p>
          </Step>
          <Step n="3" title="구간을 달리해 반복합니다">
            <p>
              두 측정 구간에서 안지름 범위가 서로 겹치지 않으면 곧은 원통 가정부터 다시 봅니다. 특히 금속이
              닿을 아랫부분은 곡면일 수 있습니다. 한 방향에서 본 사진만으로 타원이나 기울어진 바닥을
              가려내지 못합니다. 이 측정으로 감압 적합성을 판정할 수 없습니다.
            </p>
          </Step>
        </div>
        <div className="stack">
          <h3>안지름이 달라지면 속도도 바뀝니다</h3>
          <p>
            표의 안지름마다 무게 20 g, 거리 5 mm로 계산한 두 속도 중 하나를 보여 줍니다. 병이 제각각이라면
            같은 전류로도 움직임이 달라집니다. 색으로 표시한 행만 입력한 안지름 범위 안입니다. 간격과 표면
            상태가 다르면 같은 값을 쓸 수 없습니다.
          </p>
          <div className="gridtable">
            <table>
              <thead>
                <tr>
                  <th>안지름</th>
                  <th>출렁임</th>
                  <th>벽의 최대 이동</th>
                </tr>
              </thead>
              <tbody>
                {cases.map((c) => {
                  const ok =
                    typeof result !== "string" && result.low <= c.diameter && result.high >= c.diameter
                  return (
                    <tr key={c.diameter} className={ok ? "vialMatch" : undefined}>
                      <th>
                        {c.diameter} mm {ok ? " · 범위 안" : ""}
                      </th>
                      <td>{n(c.speed, 2)} Hz</td>
                      <td>{n(c.peak, 2)} mm</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <div>
            <Go href="/fountain/rock/#tune">거리와 진동수 비교</Go>
          </div>
        </div>
      </div>
      <div className="space">
        <Notes title="구한 지름과 오차의 의미">
          <p>
            <Out href="https://www.nist.gov/system/files/documents/2019/05/14/sop-14-gravimetric-calibration-20190508.pdf#page=4">
              물의 질량으로 부피를 재는 방법
            </Out>
            을 단순화했습니다.{" "}
            <Out href="https://web.cecs.pdx.edu/~gerry/nmm/course/slides/ch04Slides.pdf#page=19">
              20 °C 물의 밀도
            </Out>
            를 0.9982 g/mL로 놓습니다. 두 질량의 차이를 밀도로 나누고 1,000을 곱하면 늘어난 부피가 mm³로
            나옵니다. 이 값을 높이 차로 나누면 평균 단면적 A입니다. 같은 넓이의 원은 지름이 2√(A/π)입니다.
          </p>
          <p>
            각각 두 번 읽은 값의 차라서 저울 오차와 길이 오차를 각각 두 배로 잡습니다. 질량은 작게, 높이
            차는 크게 잡은 경우가 지름 하한입니다. 반대로 하면 상한입니다. 바닥 높이에도 길이 오차 두 번을
            반영합니다. 밀도·부력·증발과 두 수면의 모양 차이, 눈금의 굴절과 다른 부품의 공차는 따로
            확인합니다. 값을 더 많이 표시해도 측정 정밀도는 달라지지 않습니다.
          </p>
        </Notes>
      </div>
    </div>
  )
}
