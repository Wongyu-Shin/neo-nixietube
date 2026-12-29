"use client"
import { useState } from "react"
import { Model } from "../../model"
import { Choices, Figures, Notes, Range, Out } from "../../ui"
import { number as fmt, signed } from "../../paths"
import data from "../../data/contactBench.json"
import force from "../../data/contactForce.json"
import {
  area,
  initial,
  labels,
  row,
  readCharges,
  inverse,
  chargeGoal,
  criterion,
  type Shape,
  type Plate,
  type Face,
} from "./field"
const modes = ["조립", "층 분리", "접점 확대", "전극 제거"]
const instructions = [
  "검은 고정구가 유리 가장자리만 잡습니다. 구리박은 각각 위판의 윗면과 아래판의 아랫면에 붙습니다.",
  "위에서부터 중앙을 비운 구리박, 위 유리, 합금, 아래 유리, 아래 구리박입니다. 이 간격은 부품을 구별하기 위해 늘렸습니다.",
  "접촉했다가 물러난 뒤입니다. 유리와 금속 사이에서 가장 짧은 거리가 꼭대기 틈입니다. 실제로 드러난 자리는 영상으로 확인합니다.",
  "금속박을 아예 없앤 광학 비교군입니다. 두 판 사이의 모양과 합금 질량은 같습니다.",
]
export function Fixture() {
  const [mode, M] = useState(modes[0]),
    [gap, G] = useState(2),
    [spread, P] = useState(100)
  return (
    <div className="board ctObject">
      <div className="stage">
        <Model kind="coupon" mode={mode} lift={gap} amount={spread / 100} />
      </div>
      <div className="pad">
        <div className="tag">시험편　/　분리 후 정지 상태</div>
        <Choices label="두 유리판의 구조" items={modes} value={mode} onChange={M} />
        <p>{instructions[modes.indexOf(mode)]}</p>
        {mode === "층 분리" ? (
          <Range label="부품 펼치기" min={0} max={100} value={spread} onChange={P} display={spread + "%"} />
        ) : (
          <Range
            label="꼭대기 틈"
            min={0.5}
            max={5}
            step={0.1}
            value={gap}
            onChange={G}
            display={fmt(gap) + " mm"}
          />
        )}
        <Figures
          items={[
            ["판 지름 × 두께", "25 × 3.3 mm"],
            ["두 전극 안지름", "9 mm"],
            ["합금 질량", "1.00 g"],
            ["합금 높이", "4.33 mm"],
          ]}
        />
        <p className="small">
          중력과 표면장력이 균형을 이룬 한 가지 기준 형상입니다. 분수에서 방울이 생긴다는 예측으로 쓰지
          않습니다.
        </p>
      </div>
    </div>
  )
}

export function Section({ s, which }: { s: Shape; which: Plate }) {
  const shape = data.shapes.find((h) => h.angle === s.angle)!
  const r = Math.min(14.7, 152 / (shape.height + s.gap + s.t)),
    center = 230,
    cy = 181
  const top = cy - r * (shape.height + s.gap),
    gl = s.t * r
  const scaleY = (y: number) => cy - r * y
  const arc = shape.profile.map(([x, y]) => [r * x, scaleY(y)])
  const path = [
    ...arc
      .slice(1)
      .reverse()
      .map(([x, y]) => [center - x, y]),
    ...arc.map(([x, y]) => [center + x, y]),
  ]
  const ends = which === "two" ? 0 : 4.5 * r
  const left = center - r * 12.5,
    right = center + r * 12.5
  const line = which === "freeRing" ? "#ad927c" : "#ec8b53"
  const gapText = fmt(s.gap) + " mm"
  return (
    <svg
      viewBox="0 0 460 298"
      className="ctDrawing"
      role="img"
      aria-label={
        labels[which] + "의 단면. 꼭대기 틈 " + gapText + "와 유리에서 드러난 지름 " + s.r * 2 + " mm"
      }
    >
      <defs>
        <linearGradient id="meniscus-silver" y2="1" x2=".2">
          <stop stopColor="#f9fbff" />
          <stop offset=".42" stopColor="#8699a4" />
          <stop offset=".57" stopColor="#f4f5fc" />
          <stop offset=".65" stopColor="#d0d8d9" />
          <stop offset="1" stopColor="#73777e" />
        </linearGradient>
      </defs>
      <path
        d={"M" + path.map((x) => x.join(",")).join("L") + "Z"}
        fill="url(#meniscus-silver)"
        stroke="#eee"
        strokeWidth=".8"
      />
      {[top - gl, cy].map((y, i) => (
        <rect
          key={i}
          x={left}
          y={y}
          width={right - left}
          height={gl}
          fill="#659999"
          fillOpacity=".26"
          stroke="#90c2c9"
        />
      ))}
      {which !== "bare" && (
        <path
          d={`M${left} ${top - gl - 3}H${center - ends} M${center + ends} ${top - gl - 3}H${right} M${left} ${cy + gl + 3}H${center - ends} M${center + ends} ${cy + gl + 3}H${right}`}
          stroke={line}
          strokeWidth="4"
          fill="none"
        />
      )}
      <path d={`M${center - s.r * r} ${top}h${2 * s.r * r}`} stroke="#ffb27c" strokeWidth="4" />
      <g fill="#fbf9f2" fontSize={14}>
        <path d={`M${center} ${top - 4}V${top - gl - 10}`} stroke="#ffb27c" strokeDasharray="3 2" />
        <text x={center} y={top - gl - 16} textAnchor="middle" fill="#ffc095">
          드러난 지름 {s.r * 2} mm
        </text>
        <path d={`M${center + 66} ${top}h14m-7 0v${s.gap * r}m-7 0h14`} stroke="#efe8d6" fill="none" />
        <text x={center + 90} y={top + (s.gap * r) / 2 + 5}>
          {gapText}
        </text>
        <text x={center} y="264" textAnchor="middle">
          {s.angle}°　·　금속 높이 {fmt(shape.height, 2)} mm
        </text>
        <text x={center} y="287" textAnchor="middle" fill="#9db5bd">
          아래판 접촉 지름 {fmt(shape.foot * 2, 2)} mm
        </text>
      </g>
    </svg>
  )
}

const lenses = [0.5, 1, 2, 3, 5]
const thickness = [3.3, 1.1, 0.15]
const plateModes: Plate[] = ["two", "ring", "freeRing", "bare"]
export function Probe() {
  const [s, change] = useState(initial),
    [face, select] = useState<Face>("ring"),
    [sigma, Q] = useState(6),
    [extra, M] = useState(0)
  const w = row(s)[face]
  const [upper, lower] = readCharges(w, area(s) * sigma, extra - area(s) * sigma)
  const out = inverse(w, upper, lower)
  const k = w.top - w.mt
  function adjust(field: keyof Shape, val: number) {
    change({ ...s, [field]: val })
  }
  return (
    <>
      <div className="board">
        <div className="stage pad">
          <div className="ctChartRow">
            <span className="tag">축대칭 단면</span>
            <span>유리 {s.t} mm</span>
          </div>
          <Section s={s} which={face} />
          <div className="ctChartRow">
            <span>두 물체에 반대 전하가 남을 때</span>
            <strong>{fmt(100 * k)}% 감지</strong>
          </div>
          <div className="ctTrackGauge">
            <i style={{ width: 100 * k + "%" }} />
          </div>
          <p>
            여기서 100%는 유리에 남은 순전하입니다. 위 전극의 신호에는 유리의 영향 {fmt(w.top * 100)}%와
            반대 부호인 합금의 영향 {fmt(w.mt * 100)}%가 함께 들어갑니다.
          </p>
        </div>
        <div className="pad">
          <h3>전하를 얼마나 읽을까</h3>
          <Choices
            label="진단용 전극"
            items={["ring", "two"] as Face[]}
            value={face}
            onChange={select}
            format={(a) => (a === "ring" ? "중앙 9 mm 개방" : "양쪽 전면")}
          />
          <div>
            <h4>판 한 장의 두께</h4>
            <Choices
              label="유리 두께"
              items={thickness}
              value={s.t}
              onChange={(v) => adjust("t", v)}
              format={(v) => v + " mm"}
            />
          </div>
          <Range
            label="분리한 뒤 꼭대기 틈"
            min={0}
            max={4}
            value={lenses.indexOf(s.gap)}
            onChange={(v) => adjust("gap", lenses[v])}
            display={fmt(s.gap) + " mm"}
          />
          <Range
            label="접촉한 최대 지름"
            min={0}
            max={4}
            value={[1.5, 2, 2.5, 3, 4].indexOf(s.r)}
            onChange={(v) => adjust("r", [1.5, 2, 2.5, 3, 4][v])}
            display={s.r * 2 + " mm"}
          />
          <div>
            <h4>아래 유리와 합금의 접촉각</h4>
            <Choices
              label="합금 접촉각"
              items={[75, 122, 142]}
              value={s.angle}
              onChange={(v) => adjust("angle", v)}
              format={(v) => v + "°"}
            />
          </div>
          <button
            className="btn quiet"
            type="button"
            onClick={() => {
              change(initial)
              select("ring")
              Q(6)
              M(0)
            }}
          >
            기준 형상으로
          </button>
        </div>
      </div>
      <div className="pair space">
        <div className="stack">
          <h3>합금에만 전하를 더해 보세요</h3>
          <p>
            두 채널의 시간 기록으로 복원한 값을 각각 위·아래 신호로 씁니다. 두 판이 같은 자리에 돌아왔다면
            처음부터 있던 전하는 상쇄됩니다. 아래 슬라이더는 한 주기 동안 새로 늘거나 줄어든 양을 바꿉니다.
          </p>
          <Range
            label="유리에 남은 전하 밀도 가정"
            min={-20}
            max={20}
            step={0.5}
            value={sigma}
            onChange={Q}
            display={signed(sigma) + " µC/m²"}
          />
          <Range
            label="합금에만 더해진 전하"
            min={-300}
            max={300}
            step={10}
            value={extra}
            onChange={M}
            display={signed(extra, 0) + " pC"}
          />
          <button
            type="button"
            className="btn quiet"
            onClick={() => {
              Q(0)
              M(200)
            }}
          >
            유리는 0, 합금만 +200 pC
          </button>
        </div>
        <div className="stack">
          <Figures
            items={[
              ["위 신호", signed(upper) + " pC"],
              ["아래 신호", signed(lower) + " pC"],
              ["유리에서 복원", signed(out.glass) + " pC"],
              ["합금에서 복원", signed(out.metal) + " pC"],
            ]}
          />
          <p>
            위 신호만 보고 양쪽의 양이 같고 부호가 반대라고 가정하면{" "}
            <b>{signed(upper / k / area(s), 2)} µC/m²</b>입니다. 두 신호를 함께 풀면{" "}
            <b>{signed(out.glass / area(s), 2)} µC/m²</b>입니다. 독립적으로 변하는 곳이 세 군데면 두
            신호로는 답을 정할 수 없습니다.
          </p>
          <div className="ctFormula">
            위 = {fmt(w.top, 4)} × 유리 + {fmt(w.mt, 4)} × 합금
            <br />
            아래 = {fmt(w.bottom, 4)} × 유리 + {fmt(w.mb, 4)} × 합금
          </div>
        </div>
      </div>
    </>
  )
}

export function Threshold() {
  const [which, M] = useState<Plate>("bare"),
    [s, Q] = useState(6),
    [gamma, G] = useState(1),
    [hz, F] = useState(1),
    [pct, E] = useState(1)
  const u = chargeGoal(initial, which, s, gamma / 100)
  const score = force[which]
  const lumens = u.nJ * hz * 0.683
  return (
    <>
      <div className="board">
        <div className="stage pad">
          <div className="tag">같은 전하, 다른 뒷면　/　질소</div>
          {plateModes.map((name) => {
            const r = chargeGoal(initial, name, s, gamma / 100)
            return (
              <div className="ctThreshold" key={name} data-focus={which === name}>
                <div className="ctChartRow">
                  <b>{labels[name]}</b>
                  <strong>{fmt(r.volts, 0)} V</strong>
                </div>
                <div className="ctTrackGauge">
                  <i
                    style={{
                      width: (((row(initial)[name].volt / row(initial).bare.volt) * s) / 20) * 100 + "%",
                    }}
                  />
                </div>
                <div className="ctChartRow">
                  <span>계산상 시작 경계</span>
                  <span>{fmt(r.bound!.sigma, 2)} µC/m²</span>
                </div>
              </div>
            )
          })}
          <p className="small">
            막대는 0~{fmt(20 * row(initial).bare.volt, 0)} V입니다. 고리 절연은 전선을 떼고 금속박 두 장을
            각각 중성 상태로 남긴 경우입니다.
          </p>
        </div>
        <div className="pad">
          <h3>방전에 유리한 쪽은 어디일까</h3>
          <Choices
            label="광학 비교 조건"
            items={plateModes}
            value={which}
            onChange={M}
            format={(a) => labels[a]}
          />
          <Range
            label="남아 있는 전하 밀도의 크기"
            min={0}
            max={20}
            step={0.25}
            value={s}
            onChange={Q}
            display={fmt(s, 2) + " µC/m²"}
          />
          <div>
            <h4>양이온 100개당 다시 나오는 전자 수</h4>
            <Choices
              label="이차전자 가정"
              items={[0.1, 1, 5]}
              value={gamma}
              onChange={G}
              format={(q) => q + "개"}
            />
          </div>
          <p aria-live="polite">
            기준 단면에서 그 경계는 <b>{fmt(u.bound!.sigma, 2)} µC/m²</b>입니다. 이때 필요한 전하는{" "}
            {fmt(u.bound!.sigma * area(initial), 0)} pC, 가장 유리한 질소 압력은 약{" "}
            {fmt(u.bound!.pressure, 2)} Torr입니다. 지금 입력은 경계의 {fmt(s / u.bound!.sigma, 2)}배입니다.
          </p>
          <Figures
            items={[
              ["주어진 전하", fmt(u.q) + " pC"],
              ["중앙 전위차", fmt(u.volts, 0) + " V"],
              ["저장 에너지", fmt(u.nJ, 2) + " nJ"],
              ["인력에 해당하는 무게", fmt((score[1] * s * s) / 9806.65, 3) + " mg"],
            ]}
          />
          <p className="small">
            전하가 균일하고 합금에는 같은 양의 반대 전하가 있는 경우입니다. 방전 뒤의 값과 실제 환한 정도는
            광학 시험에서 확인합니다.
          </p>
        </div>
      </div>
      <div className="pair space">
        <div className="stack">
          <h3>방전 문턱을 넘은 다음의 문제</h3>
          <p>
            빛이 한 번 보이더라도 계속 보는 조명으로 쓸 수 있을까요? 정지한 틈에 저장된 에너지를 한 번에
            전부 꺼내고 다음 회차에 같은 양이 찬다고 가정해 봅니다. 움직이는 동안 추가로 한 일은 여기에
            없습니다.
          </p>
          <p>
            사람 눈이 밝은 곳에서 가장 민감한 파장 부근에서는 빛 1 W를 약{" "}
            <Out href="https://www.bipm.org/en/si-base-units/candela">683 lm</Out>으로 셉니다. 이 조건으로
            유리 밖까지 나온 빛의 양을 낙관적으로 계산했습니다. 실제 스펙트럼과 주변 밝기, 순간 섬광의
            길이에 따라 보이는 정도는 달라집니다.
          </p>
        </div>
        <div className="stack">
          <Range
            label="같은 크기의 사건 수"
            min={1}
            max={20}
            value={hz}
            onChange={F}
            display={"초당 " + hz + "번"}
          />
          <div>
            <h4>저장 에너지 중 외부 가시광으로 나오는 비율</h4>
            <Choices
              label="빛으로 바뀌는 비율"
              items={[0.1, 1, 10, 100]}
              value={pct}
              onChange={E}
              format={(v) => v + "%"}
            />
          </div>
          <Figures
            items={[
              ["평균 전력 환산", fmt(u.nJ * hz, 1) + " nW"],
              ["낙관적 평균 광속", fmt((lumens * pct) / 100, 3) + " µlm"],
            ]}
          />
          <p>
            빛에 쓸 에너지가 작으면 암실에서 짧은 섬광을 먼저 확인합니다. µlm은 루멘의 백만분의 일입니다. 위
            계산에서 전자가 늘지 않아도 저장 에너지는 있을 수 있습니다.
          </p>
        </div>
      </div>
    </>
  )
}
export function PatchMap() {
  const [factor, setFactor] = useState("면적당 전하 고정"),
    [gamma, G] = useState(1)
  const [density, D] = useState(4),
    [total, C] = useState(90)
  const [slot, S] = useState({ r: 2.5, gap: 2 })
  const sameMass = factor === "총전하 고정"
  const one = (r: number, gap: number) => {
    const s = { ...initial, r, gap }
    const h = criterion(row(s).bare, gamma / 100)
    const q = sameMass ? total : area(s) * density
    return {
      min: h ? area(s) * h.sigma : 0,
      limit: h?.sigma,
      q,
      ratio: h ? q / (area(s) * h.sigma) : 0,
      pressure: h?.pressure,
    }
  }
  const target = one(slot.r, slot.gap)
  return (
    <div className="board">
      <div className="stage pad">
        <div className="tag">전자 증식　/　계산 경계에 대한 비율</div>
        <div className="ctMap">
          <span>
            지름 ↓<br />틈 →
          </span>
          {lenses.map((d) => (
            <b key={d}>{d}</b>
          ))}
          {[1.5, 2, 2.5, 3, 4].map((r) => (
            <div className="ctMapRow" key={r}>
              <b>{2 * r}</b>
              {lenses.map((gap) => {
                const a = one(r, gap)
                return (
                  <button
                    key={gap}
                    type="button"
                    aria-pressed={slot.r === r && slot.gap === gap}
                    aria-label={`지름 ${2 * r} mm 틈 ${gap} mm, 경계의 ${fmt(a.ratio, 2)}배`}
                    onClick={() => S({ r, gap })}
                    style={{ backgroundColor: a.ratio >= 1 ? "#a7481f" : "#233e44" }}
                  >
                    {fmt(a.ratio, 2)}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
        <div className="ctChartRow">
          <span>단위 mm　·　각 칸을 눌러 확인</span>
          <span>주황색은 1 이상</span>
        </div>
        <p>
          각 칸에서 계산상 가장 낮은 문턱이 되는 질소 압력을 따로 찾습니다. 한 압력으로 비교한 표와 결과가
          다릅니다.
        </p>
      </div>
      <div className="pad">
        <h3>넓게 닿으면 늘 유리할까</h3>
        <Choices
          label="전하 발생 가정"
          items={["면적당 전하 고정", "총전하 고정"]}
          value={factor}
          onChange={setFactor}
        />
        {sameMass ? (
          <Range
            label="전체 전하량"
            min={10}
            max={300}
            step={5}
            value={total}
            onChange={C}
            display={total + " pC"}
          />
        ) : (
          <Range
            label="면적당 남는 전하"
            min={0.5}
            max={15}
            step={0.25}
            value={density}
            onChange={D}
            display={fmt(density, 2) + " µC/m²"}
          />
        )}
        <div>
          <h4>양이온 100개당 전자 수</h4>
          <Choices
            label="넓이 비교의 이차전자 가정"
            items={[0.1, 1, 5]}
            value={gamma}
            onChange={G}
            format={(a) => a + "개"}
          />
        </div>
        <p aria-live="polite">
          지름 <b>{slot.r * 2} mm</b>, 틈 <b>{slot.gap} mm</b>에서 {fmt(target.q, 1)} pC가 남는 조건입니다.
          가장 낮은 문턱은 {fmt(target.pressure!, 2)} Torr에서 {fmt(target.limit!, 2)} µC/m², 전체로는{" "}
          {fmt(target.min, 1)} pC입니다.
        </p>
        <p>
          {sameMass
            ? "양이 정해져 있으면 면적을 늘릴수록 전하가 옅어집니다. 같은 양으로 여러 자국 중 어느 쪽이 유리할지 봅니다."
            : "새 면적에서도 같은 밀도가 유지되면 넓은 자국에 더 많은 전하가 남습니다. 머무른 양이 면적에 비례하는지 먼저 확인합니다."}
        </p>
      </div>
    </div>
  )
}
