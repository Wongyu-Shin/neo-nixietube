"use client"
import { useState } from "react"
import { number as n } from "../../paths"
import { Choices, Figures, Range, Notes, Go } from "../../ui"
import data from "../../data/bore.json"
import retuned from "../../data/retune.json"
import { baseArea } from "../convection"
import { bottle } from "./catalog"

const rows = data.cases
const surfaces = ["glass", "muscovite"] as const
const diameters = [...new Set(rows.map((a) => a.bore))]
const mm = (v: number) => n(v, 2) + " mm"
const hz = (v: number) => n(v) + " Hz"
const motion = (v: number) =>
  Math.abs(v) < 0.00001 ? "0.00 mm" : v < 0.0005 ? "0.0005 mm 미만" : v < 1 ? n(v, 3) + " mm" : mm(v)
const wallName = (s: string) => (s === "glass" ? "유리" : "백운모 두 조각")

function reach(g: number, d: number) {
  const set = data.reach.filter((a) => a.grams === g)
  const foot = Math.min(...set.map((a) => a.foot)),
    wide = Math.min(...set.map((a) => a.spread))
  return {
    foot,
    wide,
    contact:
      foot >= d
        ? "두 경우 모두 바닥 접촉 폭이 안지름 이상입니다."
        : wide >= d
          ? "옆구리가 벽에 먼저 닿을 수 있습니다. 바닥 가장자리에 기체가 남는지 확인합니다."
          : "벽에 닿지 않는 조건도 있습니다. 이때에는 물결 계산을 적용하지 않습니다.",
  }
}

export function Response() {
  const [d, diameter] = useState(23)
  const [mass, change] = useState(16)
  const [wall, choose] = useState<(typeof surfaces)[number]>("glass")
  const [step, select] = useState<number | null>(null)
  const subset = rows.filter((a) => a.bore === d && a.wall === wall)
  const a = subset.find((a) => a.grams === mass) || subset[0]
  const best = a.peak
  const now = step ?? a.detail.findIndex(([speed]) => speed === best.speed)
  const [speed, travel] = a.detail[now]
  const x0 = Math.min(...a.curve.map((q) => q[0]), a.detail[0][0]),
    x1 = Math.max(...a.curve.map((q) => q[0]), a.detail.at(-1)![0])
  const scale = (x: number) => 45 + ((x - x0) / (x1 - x0)) * 344
  const high = Math.max(0.2, Math.ceil(Math.max(...a.curve.map((q) => q[1]), best.mean) * 5) / 5)
  const level = (y: number) => 198 - (y / high) * 162
  const wet = d - 0.05 * Number(wall === "muscovite")
  const foot = reach(a.grams, wet)
  const depth = (a.grams * 1000) / (6.44 * Math.PI * (wet / 2) ** 2)
  const masses = subset.map((q) => q.grams)
  return (
    <>
      <div className="pair neckFigures">
        <div className="stack">
          <h3>몸통 안지름</h3>
          <Choices
            items={diameters}
            value={d}
            label="가정한 몸통 안지름"
            format={(v) => v + " mm"}
            onChange={(v) => {
              diameter(v)
              select(null)
              change(20)
            }}
          />
          <h3>금속의 양과 닿는 벽</h3>
          <Choices
            items={masses}
            value={a.grams}
            label="컵 안의 합금량"
            format={(v) => v + " g"}
            onChange={(v) => {
              change(v)
              select(null)
            }}
          />
          <Choices
            items={surfaces}
            value={wall}
            label="컵 안쪽 면"
            format={wallName}
            onChange={(v) => {
              choose(v)
              select(null)
            }}
          />
          <p>
            여기서는 컵을 한 덩어리로 채운 금속의 표면만 움직입니다. 가장 잘 흔들린 속도에서도 벽에서 높이가
            가장 많이 변한 한 곳의 폭은 <strong>{motion(best.peak)}</strong>입니다.
          </p>
          <p>
            평균 깊이는 <strong>{mm(depth)}</strong>입니다. 밑지름이 26 mm인 병이라면 유리 두께 때문에 몸통
            안지름이 더 작습니다. 26 mm 옵션은 큰 컵과 비교하기 위한 조건입니다.
          </p>
          <div>
            <h3>먼저 바닥에서 벽을 만날까요?</h3>
            <p>
              접촉각은 액체가 고체를 만나는 자리에서 그 표면과 고체가 액체 쪽으로 이루는 각입니다. 이 양의
              금속을 넓은 유리판에 놓고 접촉각 121.5°와 146.8°를 각각 적용했습니다. 두 값 중 작은 바닥 접촉
              폭은 {mm(foot.foot)}, 가장 넓은 곳의 폭은 최소 {mm(foot.wide)}입니다. {foot.contact}
            </p>
            <p className="small">
              컵 가운데에 놓고 수평인 유리 바닥만 가정했습니다. 산화 이력과 바닥 굴곡, 띠가 들뜬 부분은 실측
              대상입니다.
            </p>
          </div>
        </div>
        <div className="stack">
          <h3>물결 속도를 바꿀 때의 평균 이동 폭</h3>
          <svg
            className="neckGraph"
            viewBox="0 0 418 242"
            role="img"
            aria-label={"초당 " + n(speed) + "바퀴, 47곳 평균 " + motion(travel)}
          >
            <text x={44} y={17}>
              벽에서 오르내리는 폭 · mm
            </text>
            {[0, 0.25, 0.5, 0.75, 1].map((r) => (
              <g key={r}>
                <line x1="45" x2="389" y1={level(r * high)} y2={level(r * high)} stroke="#464948" />
                <text x="37" y={level(r * high) + 4} textAnchor="end">
                  {n(r * high, 2)}
                </text>
              </g>
            ))}
            {[0, 1, 2, 3, 4].map((i) => {
              const v = Math.round(10 * (x0 + ((x1 - x0) * i) / 4)) / 10
              return (
                <text key={i} x={scale(v)} y="223" textAnchor="middle">
                  {i === 4 ? hz(v) : n(v)}
                </text>
              )
            })}
            <polyline
              points={a.curve.map(([x, y]) => scale(x) + "," + level(y)).join(" ")}
              fill="none"
              stroke="#94a8b2"
              strokeWidth="2"
            />
            <line
              x1={scale(speed)}
              x2={scale(speed)}
              y1="36"
              y2="198"
              stroke="#fab085"
              strokeDasharray="3 4"
            />
            {a.detail.map(([v, m], i) => (
              <circle
                key={v}
                cx={scale(v)}
                cy={level(m)}
                r={i === now ? 7 : 4}
                fill="#ff8248"
                stroke={i === now ? "white" : "#101112"}
              />
            ))}
          </svg>
          <p className="small">
            회색 선은 31곳에서 찾은 대략적인 반응입니다. 주황색 다섯 점은 그 주변을 47곳에서 다시 계산한
            값입니다. 세로축의 눈금은 조건에 따라 바뀝니다.
          </p>
          <Range
            label="두 번째 탐색 속도"
            min={0}
            max={a.detail.length - 1}
            value={now}
            onChange={select}
            display={hz(speed)}
          />
          <p role="status">
            선택한 속도에서 평균 <strong className="neckAmount">{motion(travel)}</strong>입니다.{" "}
            {speed === best.speed
              ? "다섯 점 중 가장 큽니다."
              : "다섯 점 중 " + hz(best.speed) + "에서 가장 큽니다."}
          </p>
          <Figures
            items={[
              ["6.1 Hz로 유지할 때 평균", motion(a.comparison.mean)],
              [hz(best.speed) + "에서 평균", motion(best.mean)],
              ["그때 가장 작은 지점의 폭", motion(best.whole)],
              ["두 번 모두 0.5 mm 이상", n(best.fraction05 * 100) + "%"],
            ]}
          />
        </div>
      </div>
      <div className="space">
        <Notes title="지름·질량 조합 10가지를 한 번에 비교하기">
          <p>
            {wallName(wall)} 조건에서 8 mm 거리, 4 W로 비교합니다. 전압은 코일 하나의 실효값입니다. 공급
            장치에 필요한 전압과 용량은 파형과 전류 제어 회로에 따라 달라집니다.
          </p>
          <div className="gridtable">
            <table>
              <thead>
                <tr>
                  <th>안지름 · 질량</th>
                  <th>6.1 Hz 평균</th>
                  <th>다시 고른 속도</th>
                  <th>평균</th>
                  <th>최소</th>
                  <th>코일 하나</th>
                </tr>
              </thead>
              <tbody>
                {rows
                  .filter((q) => q.wall === wall)
                  .map((q) => (
                    <tr key={q.bore + "_" + q.grams}>
                      <th>
                        {q.bore} mm · {q.grams} g
                      </th>
                      <td>{motion(q.comparison.mean)}</td>
                      <td>{hz(q.peak.speed)}</td>
                      <td>{motion(q.peak.mean)}</td>
                      <td>{motion(q.peak.whole)}</td>
                      <td>
                        {n(q.peak.amps, 2)} A · {n(q.peak.volts, 2)} V
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <p className="small">
            0.00 mm는 계산값이 0.00001 mm보다 작아 경계선이 사실상 멎은 경우입니다. 1 mm 아래는 수치를
            비교하기 위해 소수 셋째 자리까지 표시합니다. 이 자릿수로 실물의 오차를 판단할 수 없습니다.
            가운데까지 모두 멎었다거나 접촉대전에 성공했다는 뜻은 아닙니다.
          </p>
        </Notes>
      </div>
    </>
  )
}

export function Spacing() {
  const [wall, set] = useState<(typeof surfaces)[number]>("glass")
  const record = rows.find((r) => r.bore === 23 && r.grams === 16 && r.wall === wall)!
  const { checks, gaps, peak } = record
  const high = Math.max(...rows.flatMap((q) => q.gaps.map((a) => a.mean)))
  const label = (name: string, s: number, t: number) =>
    name === "budget"
      ? n(t) + " W로 낮춤"
      : name === "adhesion"
        ? "벽의 힘 " + n(s) + "배"
        : name === "duration"
          ? "72바퀴로 연장"
          : name === "mesh"
            ? "둘레 63곳"
            : "감쇠비 0.02"
  return (
    <>
      <div className="pair">
        <div className="stack">
          <Choices
            label="바닥 간격 비교용 벽"
            value={wall}
            items={surfaces}
            format={wallName}
            onChange={set}
          />
          <h3>각 간격에서 속도를 다시 고르면</h3>
          <p>
            두 벽의 막대 눈금은 고정되어 있습니다. 막대가 길수록 물결이 벽을 더 높이 오르내립니다. 여기에
            쓰인 간격은 유리의 허용 두께가 아닙니다.
          </p>
          <div className="neckBars">
            {gaps.map((q) => (
              <div className="neckScale" key={q.gap}>
                <span>{q.gap} mm</span>
                <div className="scaleBg">
                  <i style={{ width: Math.min(100, (q.mean * 100) / high) + "%" }} />
                </div>
                <b>{motion(q.mean)}</b>
              </div>
            ))}
          </div>
          <div className="gridtable">
            <table>
              <thead>
                <tr>
                  <th>전체 간격</th>
                  <th>물결 속도</th>
                  <th>평균 폭</th>
                  <th>전압 × 전류 합</th>
                </tr>
              </thead>
              <tbody>
                {gaps.map((q) => (
                  <tr key={q.gap}>
                    <th>{q.gap} mm</th>
                    <td>{hz(q.speed)}</td>
                    <td>{motion(q.mean)}</td>
                    <td>{n(q.va)} VA</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">
            VA는 네 코일 각각의 실효 전압과 실효 전류를 곱해 더한 피상 전력입니다. 4 W는 구리와 액체금속에서
            열이 되는 전력입니다. 두 값은 더하지 않습니다.
          </p>
        </div>
        <div className="stack">
          <h3>8 mm와 {hz(peak.speed)}를 그대로 유지하면</h3>
          <p>
            기준은 둘레 47곳, 24바퀴, 감쇠비 0.005입니다. 한 번에 한 조건만 바꾸고 마지막 두 바퀴를
            살핍니다. 감쇠비는 출렁임이 줄어드는 정도입니다.
          </p>
          <div className="gridtable">
            <table>
              <thead>
                <tr>
                  <th>바꾼 조건</th>
                  <th>평균 폭</th>
                  <th>0.5 mm 이상</th>
                </tr>
              </thead>
              <tbody>
                {[peak, ...checks].map((q, i) => (
                  <tr key={i}>
                    <th>{i ? label(q.family, q.window, q.total) : "기준"}</th>
                    <td>{motion(q.mean)}</td>
                    <td>{n(q.fraction05 * 100)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">
            이음매가 한 구간을 차지하므로 63곳으로 바꾸면 이음매의 폭도 작아집니다. 반복을 늘려도{" "}
            {wall === "glass" ? "실제 유리의 접촉각" : "이음매에 실제로 붙는 폭"}을 알 수는 없습니다.
          </p>
          <div className="actions">
            <Go href="/fountain/liner/#heat" quiet>
              작은 받침에서 빠지는 열
            </Go>
            <Go href="/fountain/orbit/#light" quiet>
              움직임과 발광을 따로 보기
            </Go>
          </div>
        </div>
      </div>
      <div className="space pair neckFigures">
        <Cooling />
        <Tuning wall={wall} setWall={set} />
      </div>
    </>
  )
}

const powers = [1.25, 1.5, 2.5] as const
const preciseHz = (s: number) => n(s, 2) + " Hz"
const watts = (s: number) => n(s, 2) + " W"
function Tuning({
  wall,
  setWall,
}: {
  wall: (typeof surfaces)[number]
  setWall: (v: (typeof surfaces)[number]) => void
}) {
  const [target, set] = useState<number>(1.25)
  const r = retuned.groups.find((a) => a.wall === wall && a.watts === target)!
  const slowest = Math.min(...r.detail.map((p) => p[0]))
  const fastest = Math.max(...r.detail.map((p) => p[0]))
  return (
    <div className="stack">
      <h3>열을 줄이고 다시 속도를 찾습니다</h3>
      <Choices label="발열 비교용 벽" value={wall} items={surfaces} format={wallName} onChange={setWall} />
      <p>
        안지름 {retuned.bore} mm와 {retuned.grams} g, 바닥 간격 8 mm는 같습니다. {wallName(wall)}에서 4 W로
        얻은 속도는 {preciseHz(r.fixed)}입니다. 열을 더 적게 내도록 전류를 줄이면 그 속도에서 금속이 벽에
        걸릴 수 있습니다.
      </p>
      <Choices
        label="다시 비교할 구리와 합금의 발열"
        value={target}
        items={powers}
        onChange={set}
        format={watts}
      />
      <div aria-live="polite">
        <Figures
          items={[
            [preciseHz(r.fixed) + " 유지 · 평균 폭", motion(r.original)],
            [preciseHz(r.speed) + " 선택 · 평균 폭", motion(r.mean)],
            ["72바퀴에서 다시 잰 평균", motion(r.extended)],
            ["72바퀴에서 다시 잰 최소", motion(r.extendedMin)],
          ]}
        />
      </div>
      <p>
        마지막 두 바퀴에서 벽을 따라 오르내린 평균 높이 차는 약{" "}
        <strong>{n(r.extended * 1000, 1)} µm</strong>입니다. 1,000 µm가 1 mm입니다.{" "}
        {r.extendedMin < 0.00001 ? "움직이지 않은 지점도 있습니다." : ""} 이 값은 방울이 튀어 오른 높이와
        구분합니다.
      </p>
      <p>
        새 속도에서 코일 하나에 실효값 {n(r.amps, 2)} A와 {n(r.volts, 2)} V가 필요합니다. 네 코일의 피상
        전력 합은 약 {n(r.va)} VA입니다. 이때에도 병과 받침이 상온을 유지한다는 보장은 없습니다.
      </p>
      <Notes title="약한 구동에서 비교한 속도">
        <p>
          31곳으로 탐색한 뒤 {preciseHz(slowest)}에서 {preciseHz(fastest)} 사이의 다음 점들을 47곳에서
          비교했습니다. 기준 속도와 1차 최고점 주변 ±0.15 Hz의 일곱 속도를 씁니다. 둘이 겹치면 한 번만
          표시합니다.
        </p>
        <div className="gridtable">
          <table>
            <thead>
              <tr>
                <th>물결 속도</th>
                <th>24바퀴 후 평균</th>
              </tr>
            </thead>
            <tbody>
              {r.detail.map(([s, m]) => (
                <tr key={s}>
                  <th>
                    {preciseHz(s)}
                    {s === r.speed ? " · 선택" : ""}
                  </th>
                  <td>{motion(m)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          구동 속도를 고른 뒤 정지 상태에서 72바퀴를 다시 계산했습니다. 마지막 다섯 바퀴에서 한 위치의 이동
          폭이 가장 많이 달라진 값은 {motion(r.last)}입니다. 유리와 합금의 표면 상태는 계산 내내 같습니다.
        </p>
      </Notes>
    </div>
  )
}
function Cooling() {
  const [width, set] = useState(68)
  const [h, rate] = useState(10)
  const small = baseArea(width, 30, 15, h, 4)
  const big = baseArea(width, bottle.width, 15, h, 4)
  const a = bottle.width / 2
  return (
    <div className="stack">
      <h3>병이 가린 만큼 열이 덜 빠집니다</h3>
      <p>
        받침 높이는 34.75 mm입니다. 탁자와 맞닿은 바닥과 병을 뺀 옆면과 윗면에서만 열이 빠진다고 놓습니다.
        받침의 표면이 주위보다 고르게 15 °C 높을 때를 비교합니다.
      </p>
      <svg
        className="neckGraph"
        viewBox="0 0 419 147"
        role="img"
        aria-label={"지름 " + width + " mm 받침과 56 mm 병 사이 노출 면적"}
      >
        <g transform="translate(210 12) scale(2)">
          <rect x={-a} width={a * 2} height="22" stroke="#678697" fill="#d4e1e3" rx="1.1" />
          <path d="M-28 1 h56" stroke="#d4e1e3" strokeWidth="3" />
          <rect x={-width / 2} y="22" width={width} height="34.75" fill="#323737" />
          <path
            d={"M" + -width / 2 + " 56.75V22H-28M28 22H" + width / 2 + "V56.75"}
            fill="none"
            stroke="#e87943"
            strokeWidth="1.9"
          />
          <text fill="#263636" textAnchor="middle" y="15" fontSize="7">
            56 mm
          </text>
          <text fill="#ffffff" textAnchor="middle" y="42" fontSize="7">
            {width} mm
          </text>
        </g>
      </svg>
      <Range
        label="받침 바깥지름"
        min={68}
        max={180}
        step={1}
        value={width}
        display={width + " mm"}
        onChange={set}
      />
      <Range
        label="대류와 복사를 합친 계수"
        min={5}
        max={20}
        value={h}
        display={h + " W/(m²·K)"}
        onChange={rate}
      />
      <Figures
        items={[
          ["지름 30 mm가 가릴 때", watts(small.watts)],
          ["지름 56 mm가 가릴 때", watts(big.watts)],
          ["56 mm 병 옆 노출 면적", n(big.area * 10000) + " cm²"],
          ["4 W와 균형을 이룰 지름", mm(big.target)],
        ]}
      />
      <p className="small">
        주황색 선이 이룬 회전면의 넓이에 계수와 온도 차를 곱해 초당 빠지는 열을 계산합니다. 외장 안의
        열저항이나 심·회로의 발열이 크면 이 면적을 확보해도 권선은 더 뜨거워질 수 있습니다. 15 °C는 비교를
        위한 가정입니다.
      </p>
    </div>
  )
}
