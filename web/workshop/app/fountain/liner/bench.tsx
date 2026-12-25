"use client"
import { useState, useEffect } from "react"
import { Choices, Range, Figures, Notes } from "../../ui"
import { number as n, signed } from "../../paths"
import { Model } from "../../model"
import {
  names,
  candidates,
  coating,
  sizes,
  joint,
  layouts,
  drive,
  driveLabels,
  envelope,
  heatRows,
  thermometer,
  type Material,
} from "./calculation"

const mm = (x: number) => n(x, 2) + " mm"
const pct = (x: number) => n(100 * x, 1) + "%"
const W = (x: number) => n(x, 2) + " W"

export function Materials() {
  const [kind, pick] = useState<Material>("muscovite")
  const { best, points, check } = coating(kind)
  const [i, select] = useState(3)
  const row = points[i],
    x = (i: number) => 39 + i * 21.8,
    y = (z: number) => 201 - z * 180
  return (
    <div className="pair center">
      <div className="stack">
        <Choices
          items={candidates}
          label="합금과 닿는 면"
          value={kind}
          onChange={(k) => {
            pick(k)
            select(coating(k).points.indexOf(coating(k).best))
          }}
          format={(k) => names[k]}
        />
        <Figures
          items={[
            ["전진각", n(best.advance) + "°"],
            ["후퇴각", n(best.recede) + "°"],
            ["붙드는 힘의 기준", n(best.limit) + " mN/m"],
            ["17곳 평균의 최댓값", mm(best.mean)],
          ]}
        />
        <p>
          선택한 면에서 평균 이동 폭이 가장 큰 속도는 초당 {n(best.speed)}바퀴입니다.{" "}
          {check ? (
            <>
              이 속도를 47곳에서 다시 계산하면 평균 <strong>{mm(check.mean)}</strong>, 가장 덜 움직이는
              구간은 {mm(check.whole)}입니다.
            </>
          ) : (
            <>이 면은 17곳만 계산했습니다. 가까운 결과끼리 순위를 확정할 수 없습니다.</>
          )}
        </p>
        <p className="small">
          조건마다 정지 상태에서 19바퀴를 계산했습니다. 가로축의 양 끝에서 가장 큰 값이 나오면 범위 밖에 더
          큰 값이 남아 있을 수 있습니다.
        </p>
      </div>
      <div className="lnPanel stack">
        <div className="lnRow">
          <b>{names[kind]}</b>
          <span>{mm(row.mean)}　평균</span>
        </div>
        <svg
          viewBox="0 0 390 245"
          role="img"
          aria-label={names[kind] + "의 물결 속도별 평균 이동 폭, 유리와 비교"}
          className="lnPlot"
        >
          {[0, 0.25, 0.5, 0.75, 1].map((y0) => (
            <g key={y0}>
              <text x={30} y={y(y0) + 4} textAnchor="end">
                {y0}
              </text>
              <line x1={39} x2={366} y1={y(y0)} y2={y(y0)} stroke="var(--line)" />
            </g>
          ))}
          {points.map(
            (r, k) =>
              k % 3 === 0 && (
                <text key={k} x={x(k)} y={223} textAnchor="middle">
                  {n(r.speed)}
                </text>
              ),
          )}
          {kind !== "glass" && (
            <polyline
              fill="none"
              stroke="var(--mute)"
              strokeWidth={1.7}
              strokeDasharray="5 4"
              points={coating("glass")
                .points.map((r, k) => x(k) + "," + y(r.mean))
                .join(" ")}
            />
          )}
          <polyline
            stroke="var(--accent)"
            strokeWidth={2.4}
            fill="none"
            points={points.map((r, k) => x(k) + "," + y(r.mean)).join(" ")}
          />
          {points.map((r, k) => (
            <circle key={k} r={i === k ? 5.4 : 2.8} cx={x(k)} cy={y(r.mean)} fill="var(--accent)" />
          ))}
          <line x1={x(i)} x2={x(i)} y1={y(row.mean)} y2={201} stroke="var(--accent)" strokeWidth={1} />
          <text x={367} y={14} textAnchor="end">
            평균 이동 폭 · mm
          </text>
        </svg>
        <Range
          label="물결이 도는 속도"
          value={i}
          min={0}
          max={15}
          display={n(row.speed) + " Hz"}
          onChange={select}
        />
        <p className="small">
          원둘레 17곳의 평균입니다.{kind === "glass" ? "" : " 점선은 같은 속도의 유리입니다."} 표면별로 바꾼
          값은 두 접촉각뿐입니다.
        </p>
      </div>
    </div>
  )
}

const polar = (a: number, r: number) => [166 + Math.cos(a) * r, 163 - Math.sin(a) * r]
function sector(j: number, m: number, ri: number, ro: number) {
  const u = (2 * Math.PI * j) / m + 0.003,
    v = (2 * Math.PI * (j + 1)) / m - 0.003
  return (
    "M" +
    polar(u, ro) +
    "A" +
    ro +
    " " +
    ro +
    " 0 0 0 " +
    polar(v, ro) +
    "L" +
    polar(v, ri) +
    "A" +
    ri +
    " " +
    ri +
    " 0 0 1 " +
    polar(u, ri) +
    "Z"
  )
}
export function Seams() {
  const [group, choose] = useState(1),
    [frame, show] = useState(0),
    [running, play] = useState(false),
    [slot, setSlot] = useState(0)
  const { sample: s, fixed, profile } = joint(group)
  const heights = s.wall[frame]
  const degrees = (s.heading[frame] * Math.PI) / 180
  const [px, py] = polar(degrees, 73)
  const [sx, sy] = polar((s.angles[slot] * Math.PI) / 180, 126)
  useEffect(() => {
    if (!running) return
    const handle = window.setInterval(() => show((a) => (a === 95 ? 0 : a + 1)), 65)
    return () => window.clearInterval(handle)
  }, [running])
  return (
    <div className="pair center">
      <div className="stack">
        <Choices
          label="붙잡힌 구간"
          value={group}
          items={layouts.map((_, i) => i)}
          format={(i) => layouts[i].label}
          onChange={(i) => {
            choose(i)
            setSlot(0)
          }}
        />
        <svg
          className="lnDisc"
          viewBox="0 0 332 322"
          role="img"
          aria-label={"원둘레를 " + s.arcs + "곳으로 나눈 접촉선 높이, " + layouts[group].label}
        >
          <circle cx={166} cy={163} r={96} fill="none" stroke="var(--line)" />
          {s.excursion.map((width, j) => {
            const c = heights[j],
              ink = c >= 0 ? "#ff995e" : "#64cacf"
            return (
              <g key={j}>
                <path
                  d={sector(j, s.arcs, 108, 121)}
                  fill={width >= 1 ? "#fbad64" : width >= 0.5 ? "#f3f0e8" : "#606568"}
                />
                <path
                  d={sector(j, s.arcs, 82, 104)}
                  fill={ink}
                  opacity={Math.min(0.95, 0.16 + Math.abs(c) / 800)}
                />
                {fixed[j] && <path d={sector(j, s.arcs, 75, 80)} fill="#ff705e" />}
              </g>
            )
          })}
          <path d={"M166 163L" + px + " " + py} stroke="#f5f3ed" strokeWidth="1.4" strokeDasharray="2 3" />
          <circle cx={px} cy={py} r="4" fill="#f5f3ed" />
          <circle cx={sx} cy={sy} r={4.7} fill="var(--bg)" stroke="white" strokeWidth="2" />
          {["동", "북", "서", "남"].map((t, i) => {
            const [x, y] = polar((i * Math.PI) / 2, 144)
            return (
              <text key={i} x={x} y={y + 5} textAnchor="middle">
                {t}
              </text>
            )
          })}
          <circle cx={166} cy={163} r={49} fill="var(--bg)" />
          <text x={166} y={159} fontSize={20} textAnchor="middle">
            {n((frame * 1000) / 288, 1)}
          </text>
          <text x={166} y={178} fontSize={12} textAnchor="middle">
            ms
          </text>
        </svg>
        <div className="lnLegend">
          <span>높아진 곳</span>
          <span>낮아진 곳</span>
          <span>강하게 붙는 곳</span>
        </div>
        <Range
          label="두 바퀴 중 시점"
          min={0}
          max={95}
          value={frame}
          display={frame + 1 + " / 96"}
          onChange={(x) => {
            play(false)
            show(x)
          }}
        />
        <div className="row">
          <button type="button" className="btn" onClick={() => play(!running)}>
            {running ? "일시정지" : "느리게 재생"}
          </button>
          <button
            type="button"
            className="btn quiet"
            onClick={() => {
              play(false)
              show(0)
            }}
          >
            처음으로
          </button>
        </div>
      </div>
      <div className="stack">
        <h3>
          {s.arcs}곳 중 {s.excursion.filter((x) => x >= 0.5).length}곳에서 0.5 mm 이상
        </h3>
        <Figures
          items={[
            ["둘레 평균", mm(profile.mean)],
            ["가장 작은 폭", mm(profile.whole)],
            ["0.5 mm 이상", pct(s.fraction)],
            ["1 mm 이상", pct(s.one)],
          ]}
        />
        <p>
          바깥 고리에서 주황은 1 mm 이상, 흰색은 0.5~1 mm 미만, 회색은 0.5 mm 미만입니다. 두 바퀴 중 덜
          움직인 바퀴를 기준으로 칠했습니다.
        </p>
        <p>
          안쪽 색은 그 순간에 정지 높이보다 얼마나 오르내렸는지 나타냅니다. 흰 점선은 높은 쪽의 평균
          방향입니다. 이 방향이 회전해도 이음매에 붙은 부분은 정지해 있을 수 있습니다.
        </p>
        <Range
          label="바깥쪽 점의 위치"
          min={0}
          max={s.arcs - 1}
          value={slot}
          display={n(s.angles[slot]) + "°"}
          onChange={setSlot}
        />
        <div className="lnRow">
          <b>{fixed[slot] ? "이음매 구간" : "기본 표면"}</b>
          <span>현재 {signed(heights[slot] / 1000, 3)} mm</span>
          <span>왕복 폭 {mm(s.excursion[slot])}</span>
        </div>
        <p className="small">
          계산 {s.run}번 · {s.count ? "한 곳당 약 " + mm(s.width * s.arc) + "를 강하게 붙들었습니다. " : ""}
          이 각도에서는 바닥에서 {mm(s.edge + heights[slot] / 1000)} 높이에 있습니다. 표시하는 시점은 한
          바퀴에 48개입니다.
        </p>
      </div>
    </div>
  )
}
export function Collar() {
  const [lift, move] = useState(4),
    [diameter, setD] = useState(26),
    [paper, setT] = useState(0.1),
    [gap, setG] = useState(0.4)
  const a = sizes(diameter, paper, gap)
  return (
    <div className="pair center">
      <div className="stack">
        <Model kind="liner" lift={lift} />
        <Range
          label="두 띠를 위로 꺼내기"
          min={0}
          max={18}
          display={mm(lift)}
          value={lift}
          onChange={move}
        />
        <p className="small">
          3D에는 도면의 고정 치수를 썼습니다. 주황색과 청록색은 인쇄한 눈금입니다. 열린 고리에서 위아래로
          움직일 수 있는지만 봅니다.
        </p>
      </div>
      <div className="stack">
        <h3>종이 두께가 달라지면</h3>
        <Range
          label="고리 안지름"
          min={23}
          max={30}
          step={0.1}
          display={mm(diameter)}
          value={diameter}
          onChange={setD}
        />
        <Range
          label="종이 한 장 두께"
          min={0.05}
          max={0.25}
          step={0.01}
          display={mm(paper)}
          value={paper}
          onChange={setT}
        />
        <Range
          label="이음새 하나의 틈"
          min={0}
          max={1.2}
          step={0.05}
          display={mm(gap)}
          value={gap}
          onChange={setG}
        />
        <Figures
          items={[
            ["바깥 고리 길이", mm(a.shell)],
            ["안쪽 한 조각 길이", mm(a.strip)],
            ["조립 후 안지름", mm(a.inside)],
          ]}
        />
        <p>
          바깥 고리는 높이 14 mm, 두 조각은 10 mm입니다. 인쇄물은 안지름 26 mm, 두께 0.10 mm, 틈 0.40 mm에
          맞췄습니다. 값이 다르면 자르기 전에 길이를 다시 표시하세요.
        </p>
        <div>
          <button
            type="button"
            className="btn quiet"
            onClick={() => {
              setD(26)
              setT(0.1)
              setG(0.4)
              move(0)
            }}
          >
            인쇄물 치수로 되돌리기
          </button>
        </div>
      </div>
    </div>
  )
}

export function Heat() {
  const [index, select] = useState(1),
    [h, setH] = useState(10),
    [rise, setT] = useState(15),
    [size, setSize] = useState(68),
    [glass, setGlass] = useState(0)
  const c = drive(index),
    a = envelope(index, rise, h, size, !!glass)
  return (
    <>
      <Choices
        label="전력 비교"
        items={[0, 1, 2]}
        value={index}
        format={(i) => driveLabels[i]}
        onChange={select}
      />
      <div className="pair space">
        <div className="stack">
          <h3>
            {driveLabels[index]}　/　{W(c.power)}
          </h3>
          <p>
            받침 속 코일 네 개의 심과 합금 사이 간격은 5 mm입니다. 물결은 초당 {n(c.speed)}바퀴 돌고, 벽
            전체 평균 이동 폭은 {mm(c.mean)}입니다.
          </p>
          <Figures
            items={[
              ["코일 한 개 실효 전류", n(c.amps, 2) + " A"],
              ["코일 한 개 실효 전압", n(c.volts, 2) + " V"],
              ["네 코일 구리 손실", W(c.copper)],
              ["합금에서 나는 열", W(c.metal)],
              ["네 출력의 피상전력", n(c.va, 1) + " VA"],
              ["구리선 총길이", n(c.wire, 1) + " m"],
            ]}
          />
          <p>
            피상전력은 출력마다 전압과 전류 실효값을 곱해 더한 값입니다. 코일이 자기장에 에너지를 넣었다가
            돌려주기 때문에, 열이 {W(c.power)}만 나더라도 회로는 더 큰 전류와 전압을 견뎌야 합니다.
          </p>
          {index === 2 && (
            <p className="note">
              128회는 감은 높이가 19.2 mm로 두 배가 됩니다. 64회용 틀과 호환되지 않습니다. 높이와 받침
              간섭을 다시 설계해야 합니다.
            </p>
          )}
          <Notes title="보호재를 포함해 간격이 더 벌어지면" open>
            {index === 0 ? (
              <p>
                기본 유리의 물결은 8 mm에서 6.6 Hz, 12 mm에서 7.0 Hz로 조정했을 때 가장 덜 움직이는 폭이
                각각 0.39 mm와 0.10 mm입니다.
              </p>
            ) : (
              <>
                <p>
                  두 띠 조건에서는 이음매가 멎기 때문에 둘레 평균을 봅니다. 각 간격에서 한 속도만 다시
                  계산했습니다.
                </p>
                {heatRows
                  .filter((q) => q.windings === c.windings)
                  .map((q) => (
                    <div className="lnRow" key={q.gap}>
                      <b>{q.gap} mm</b>
                      <span>{n(q.speed)} Hz</span>
                      <span>평균 {mm(q.mean)}</span>
                    </div>
                  ))}
              </>
            )}
          </Notes>
        </div>
        <div className="lnPanel stack">
          <h3>밖으로 빠져나갈 열</h3>
          <Choices
            items={[0, 1]}
            label="열이 나가는 면"
            value={glass}
            onChange={setGlass}
            format={(i) => (i ? "받침과 유리 전체" : "받침 옆면과 윗면")}
          />
          <Range
            label="받침 외경"
            min={68}
            max={150}
            step={2}
            value={size}
            onChange={setSize}
            display={size + " mm"}
          />
          <Range
            label="외장과 주변 공기의 온도 차"
            min={5}
            max={35}
            value={rise}
            onChange={setT}
            display={rise + " °C"}
          />
          <Range
            label="열전달계수 가정"
            min={5}
            max={20}
            step={0.5}
            value={h}
            onChange={setH}
            display={n(h) + " W/(m²·K)"}
          />
          <div className="lnBars">
            <b>발생　{W(c.power)}</b>
            <div style={{ width: (100 * c.power) / Math.max(a.watts, c.power) + "%" }} />
            <b>방출 가정　{W(a.watts)}</b>
            <div style={{ width: (100 * a.watts) / Math.max(a.watts, c.power) + "%" }} />
          </div>
          <p aria-live="polite">
            {a.margin < 0 ? (
              <>
                가정한 표면에서 <strong>{W(-a.margin)}</strong>를 더 내보내야 합니다.
              </>
            ) : (
              <>산술상 {W(a.margin)}의 차이가 남습니다. 내부 온도와 빠진 손실을 재야 합니다.</>
            )}
          </p>
          <Figures
            items={[
              ["노출 면적", n(a.area * 1e4, 1) + " cm²"],
              ["동일 면적에 필요한 계수", n(a.required, 1) + " W/(m²·K)"],
            ]}
          />
          <p className="small">
            이 조건에서 필요한 원통 지름은 열수지만 보면 {mm(a.target)}입니다. 실제로는 최소 68 mm 안에 넣은
            부품과 전기 절연, 온도 편차, 바닥 방호도 고려해야 합니다.
          </p>
        </div>
      </div>
      <div className="space">
        <Notes title="구리 안쪽 온도를 따로 확인해야 하는 이유">
          <p>
            구리선 지름 0.50 mm, 네 코일 총 {n(a.mass, 1)} g입니다. 처음에 구리의 열이 전혀 빠져나가지
            않으면 평균 온도는 1초당 {n(a.rate, 2)} °C씩 상승하는 셈입니다. 전류가 일정하고 구리도 {rise} °C
            오르면 구리에서만 {W(a.hotCopper)}가 납니다. 이 초기 기울기로 장시간 온도를 예측할 수 없습니다.
          </p>
          <Copper first={Math.round(c.ohm * 1000)} key={c.ohm} />
        </Notes>
      </div>
    </>
  )
}
function Copper({ first }: { first: number }) {
  const [cold, setCold] = useState(first),
    [warm, setWarm] = useState(Math.round(first * 1.08)),
    [temp, setTemp] = useState(20),
    [error, setError] = useState(1)
  const t = thermometer(cold, warm, temp, error)!
  return (
    <div className="pair space">
      <div className="stack">
        <Range label="시작 온도" min={10} max={35} value={temp} display={temp + " °C"} onChange={setTemp} />
        <Range
          label="처음 저항"
          min={Math.round(0.96 * first)}
          max={Math.round(1.04 * first)}
          value={cold}
          display={cold + " mΩ"}
          onChange={setCold}
        />
        <Range
          label="나중 저항"
          min={first}
          max={Math.round(1.26 * first)}
          value={warm}
          display={warm + " mΩ"}
          onChange={setWarm}
        />
        <Range
          label="저항 한 번당 오차 한도"
          min={0}
          max={10}
          value={error}
          display={"±" + error + " mΩ"}
          onChange={setError}
        />
      </div>
      <div className="stack">
        <h3>저항으로 본 권선 평균 온도</h3>
        <Figures
          items={[
            ["중심 추정", n(t.value) + " °C"],
            ["오차만 반영", n(t.low) + "~" + n(t.high) + " °C"],
          ]}
        />
        <p>
          초깃값은 예시입니다. 코일 한 개의 원래 저항 부근만 비교합니다. 구리는 더워지면 저항이 커집니다.
          시험실에서는 전원을 분리한 뒤 네 단자 방식으로 리드선 저항을 분리하고 냉각 시간도 기록합니다. 각
          측정의 오차를 반대 방향으로 두어 양 끝을 계산합니다.
        </p>
        <p className="small">
          시작 온도에 (나중 저항 ÷ 처음 저항 − 1) × (234.5 + 시작 온도)를 더합니다. 최고 온도와 전원 분리 후
          냉각 오차는 별도입니다.{" "}
          {warm < cold ? "저항이 작아졌습니다. 온도와 배선, 측정 시점을 확인하세요." : ""}
        </p>
      </div>
    </div>
  )
}
