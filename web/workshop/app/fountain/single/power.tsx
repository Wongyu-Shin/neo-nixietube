"use client"
import { useState } from "react"
import { number as n } from "../../paths"
import { Figures, Choices, Range, Notes } from "../../ui"
import { Selector, useStudy } from "./choice"
import { label, lengths, labs, mm, pc, loadAt, variants, type Wire } from "./values"
import screen from "../../data/single-scan.json"

const chosen = screen.top.reduce((a, b) => (a.selected > b.selected ? a : b))
const details = {
  rings: "원형 72바퀴만 셉니다. 영상과 같은 입력입니다. 감기 시작과 끝에 여분으로 남긴 선은 빠져 있습니다.",
  wire: "세 줄을 이어 쓰는 경우로, 한 줄 2.10 m의 전체 길이에 흐르는 전류를 셉니다. 여분 구간에서는 직류 저항의 발열만 더했습니다.",
  reserve:
    "선 전체를 센 뒤, 다른 부품에서 열로 빠질 몫으로 0.25 W를 먼저 떼어 보았습니다. 실측 손실이나 안전 여유 규격은 아닙니다.",
  peak: "선 전체를 포함하고, 순간 전류 3 A와 순간 전압 12 V를 모두 넘지 않도록 전류 크기를 줄였습니다. 전압 성분의 최대 크기를 모두 더한 보수적인 조건입니다.",
}
function Bar({ title, width, value }: { title: string; width: number; value: string }) {
  return (
    <div className="sgBar">
      <span>{title}</span>
      <div>
        <i style={{ width: 100 * width + "%" }} />
      </div>
      <b>{value}</b>
    </div>
  )
}
export function Budget() {
  const { which } = useStudy()
  const d = labs[which].main
  const [wire, select] = useState<Wire>("wire")
  const a = loadAt(which, wire)
  const b = loadAt(which, wire, false)
  const [m, peak, middle, share] = a.motion!
  const exceeds = a.amps > 3 || a.volts > 12
  return (
    <div className="stack">
      <Selector label="힘을 계산할 벽과 발열" />
      <div className="pair">
        <div className="stack">
          <h3>길이와 전원 제한</h3>
          <Choices
            label="연결선을 포함하는 방법"
            items={lengths}
            value={wire}
            onChange={select}
            format={(k) => label[k]}
          />
          <p>{details[wire]}</p>
          <div className="sgBars">
            <Bar title="합금 무게" width={1} value={n(a.weight, 1) + " mN"} />
            <Bar title="위로 미는 힘" width={a.maxZ / a.weight} value={n(a.maxZ, 2) + " mN"} />
          </div>
          <div data-result="force" aria-live="polite">
            <p>
              금속 전체에 작용하는 힘을 더하면 가장 셀 때도 무게의 <b>{pc(a.maxZ / a.weight)}</b>입니다.
              전류의 빠른 진동을 평균한 값입니다. 바닥 전체가 떠오르려면 부족합니다. 한쪽을 밀어서
              기울이려면 전체 무게를 들어 올릴 필요가 없습니다.
            </p>
            <Figures
              items={[
                ["벽 평균", mm(m)],
                ["벽 최대", mm(peak)],
                ["액면 중 최대", mm(middle)],
                ["두 번 다 0.1 mm 이상", pc(share)],
              ]}
            />
          </div>
          <p className="small">
            영상의 속도 {n(d.speed, 2)} Hz를 유지했습니다. 힘 계산을 더 촘촘히 하면 위로 미는 최대 힘은{" "}
            {n(b.maxZ, 3)} mN입니다. 선 길이 변경에 따른 새 물결 영상은 만들지 않았습니다.
          </p>
        </div>
        <div className="stack">
          <h3>전원이 실제로 감당할 값</h3>
          <Figures
            items={[
              ["전류 실효값", n(a.amps, 2) + " A"],
              ["순간 최대 전류", n(a.peakA, 2) + " A"],
              ["전압 실효값", n(a.volts, 2) + " V"],
              ["순간 전압의 상한", n(a.boundV, 2) + " V"],
            ]}
          />
          <p>
            실효값은 저항에 같은 열을 내는 직류의 크기입니다.{" "}
            {exceeds
              ? "이 조건은 실효값부터 12 V 또는 3 A를 초과합니다."
              : wire === "peak"
                ? "순간값을 제한하면 이 조건의 벽은 사실상 움직이지 않습니다."
                : "평균적인 발열은 작아도 전류가 한꺼번에 몰립니다. 전압의 상한은 각 주파수의 최대치가 모두 겹친다고 본 값입니다."}{" "}
            5 V 동전 측정기로는 이 파형을 구동할 수 없습니다.
          </p>
          <div className="sgBars">
            <Bar title="원형 선과 합금" width={a.watts / a.limit} value={n(a.watts, 3) + " W"} />
            <Bar title="더해진 선" width={a.lead / a.limit} value={n(a.lead, 3) + " W"} />
            <Bar title="떼어 둔 몫" width={a.reserve / a.limit} value={n(a.reserve, 3) + " W"} />
          </div>
          <p className="small">
            선 {n(a.length, 3)} m, 추가 저항 {n(a.extra * 1000, 2)} mΩ. 발열 가정 {a.limit} W 중 합계는{" "}
            {n(a.total, 3)} W입니다. 전압과 전류가 서로 어긋나는 코일에서는 실효값의 곱{" "}
            {n(a.amps * a.volts, 1)} VA가 전부 열로 바뀌지 않습니다.
          </p>
        </div>
      </div>
    </div>
  )
}

export function Response() {
  const { which } = useStudy(),
    d = labs[which]
  const rows = d.variants.filter((v) => v.group === "detail")
  const best = rows.findIndex((v) => v.speed === d.main.speed)
  return (
    <div className="stack">
      <Selector label="오차를 살필 조건" />
      <div className="pair center">
        <Frequency key={which} best={best} rows={rows} />
        <div className="stack">
          <h3>같은 속도에서 한 조건씩 변경</h3>
          <div className="sgBars">
            {variants(which).map(([key, v]) => (
              <Bar
                key={key}
                title={key}
                value={mm(v.mean)}
                width={v.mean / Math.max(...variants(which).map(([, x]) => x.mean))}
              />
            ))}
          </div>
          <p className="small">
            막대 길이는 벽에서의 평균 왕복 폭입니다. 심의 상대투자율을 125에서 30으로 낮추거나 바닥 간격을 8
            mm에서 10 mm로 늘렸습니다. 첫 네 가지 변경은 32칸, 영상은 48칸, 마지막 행은 64칸입니다. 심을
            빼거나 옮긴 뒤 공진점을 다시 찾지는 않았습니다.
          </p>
        </div>
      </div>
      <Notes title="실제 표면의 측정값과 임의로 가한 저항">
        <p>
          물결이 한 번 오갈 때 에너지가 얼마나 빨리 줄어드는지를 나타내는 감쇠비는 0.005에서 0.020으로
          높였습니다. 벽 저항 비교는 금속 가장자리가 미끄러지기 시작하는 힘을 두 배로 바꿉니다. 백운모의
          이음매에는 원래보다 20배 큰 저항을 따로 주어 거의 고정했습니다.
        </p>
        <p>
          같은 평형각을 유지하면서 접촉각만 바꿀 수 있는 범위는 한정됩니다. 각도의 코사인은 −1과 1 사이에
          있어야 하기 때문입니다. 백운모에서는 대칭으로 벌릴 때 약 1.74배가 한계입니다. 이음매와 두 배
          조건은 걸림에 대한 감도 시험입니다. 이 힘을 내는 코팅을 찾았다는 의미는 없습니다.
        </p>
      </Notes>
    </div>
  )
}
function Frequency({
  best,
  rows,
}: {
  best: number
  rows: { speed: number; mean: number; peak: number }[]
}) {
  const [index, pick] = useState(best)
  const x = (i: number) => 36 + i * 50
  const y = (v: number) => 164 - (v / rows[best].mean) * 127
  const a = rows[index]
  return (
    <div className="stack sgFrequency">
      <h3>합금을 미는 속도와 벽 평균</h3>
      <svg viewBox="0 0 372 202" role="img" aria-label="선택한 공진점 부근의 일곱 속도별 평균 왕복 폭">
        <path d="M36 18V164H338" stroke="currentColor" opacity={0.35} fill="none" />
        <path d={"M36 " + y(a.mean) + "H336"} stroke="currentColor" strokeDasharray="3 5" />
        <polyline
          points={rows.map((r, i) => [x(i), y(r.mean)].join(",")).join(" ")}
          stroke="#e87634"
          strokeWidth="2.6"
          fill="none"
        />
        {rows.map((q, i) => (
          <g key={i} onClick={() => pick(i)} style={{ cursor: "pointer" }}>
            <rect x={x(i) - 22} y="5" width="44" height="180" fill="transparent" />
            <circle
              r={i === index ? 7 : 4}
              cx={x(i)}
              cy={y(q.mean)}
              fill={i === index ? "#e87634" : "currentColor"}
            />
            {i % 2 === 0 && (
              <text x={x(i)} y={189} textAnchor="middle" fill="currentColor">
                {n(q.speed, 2)}
              </text>
            )}
          </g>
        ))}
        <text x="6" y="169" fill="currentColor">
          0
        </text>
        <text x={x(best)} y="20" fill="currentColor" textAnchor="middle">
          {mm(rows[best].mean)}
        </text>
      </svg>
      <Range
        label="초당 미는 횟수"
        min={0}
        max={rows.length - 1}
        value={index}
        display={n(a.speed, 2) + " Hz"}
        onChange={pick}
      />
      <Figures
        items={[
          ["벽 평균", mm(a.mean)],
          ["벽 최대", mm(a.peak)],
        ]}
      />
      <p className="small">
        같은 전류 파형과 발열에서 0.05 Hz 간격으로 다시 계산한 일곱 점입니다. 영상에는 평균이 가장 큰 점을
        썼습니다.
      </p>
    </div>
  )
}

export function Screen() {
  const [i, pick] = useState(screen.top.indexOf(chosen))
  const r = screen.top[i]
  return (
    <div className="stack">
      <Choices
        label="반경 방향 줄 수와 세로 층 수"
        items={screen.top.map((_, i) => i)}
        value={i}
        onChange={pick}
        format={(j) => screen.top[j].rows + " × " + screen.top[j].layers}
      />
      <Figures
        items={[
          ["바퀴 수", String(r.turns)],
          ["중심에서 이동", r.shift + " mm"],
          ["교류 주파수", n(r.hz, 0) + " Hz"],
          ["경계를 미는 힘의 비", n(r.selected, 2) + " 배"],
        ]}
      />
      <p>
        숫자는 감긴 줄 수 × 높이 방향의 층 수입니다. 원통 중심에서 32 mm 안에 들어오는 조합 {screen.rows}
        개를 비교했습니다. 움직이지 못하게 붙잡은 유리벽에서, 좌우로 흔드는 첫 번째 성분의 힘을 미끄러지기
        시작하는 힘으로 나눴습니다. 1을 넘는 값은 실제로 움직일지 계산해 볼 후보를 가리는 지표입니다.
      </p>
      <p>
        열 1.25 W와 실효값 12 V, 3 A 안에서 이 지표가 가장 컸던 것은 12 × 6입니다. 점수에 쓰인 정지 경계와
        실제 움직이는 경계의 조건이 달라, 이 순서가 왕복 폭의 최종 순위는 아닙니다.
      </p>
    </div>
  )
}
