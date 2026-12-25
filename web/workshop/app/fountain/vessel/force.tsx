"use client"
import { useState } from "react"
import { Choices, Figures, Range } from "../../ui"
import { number as n, signed } from "../../paths"
import d from "../../data/baseplate.json"
import { wallArea } from "./limits"

const gapItems = d.sensors.map((x) => x[0])
const labels = (x: number) => x + " mm"
const ceramic = "#85d6cf",
  copper = "#ff9b5d",
  paper = "#e1dfd8"
const sampleOptions = ["18 mm · 10 g", "26 mm · 20 g", "26 mm · 29.5 g", "28 mm · 29.5 g"]
const cx = 244
const xx = (x: number) => cx + 8 * x,
  zz = (z: number) => 212 - 8 * z
function Flux({
  gap,
  core,
  phase,
  r,
  h,
}: {
  gap: number
  core: boolean
  phase: number
  r: number
  h: number
}) {
  const c = Math.cos((phase * Math.PI) / 180),
    s = Math.sin((phase * Math.PI) / 180)
  return (
    <svg
      viewBox="0 0 488 333"
      className="rodChart"
      role="img"
      aria-label="각 위치의 자속 밀도와 금속 단면이 놓일 위치의 관계"
    >
      <g fill="none">
        {[0, 5, 10, 15, 20].map((z) => (
          <g key={z}>
            <text x="29" y={zz(z) + 5} fill={paper} textAnchor="end">
              {z}
            </text>
            <path d={"M36 " + zz(z) + "H454"} stroke="#393d3d" />
          </g>
        ))}
        <path
          d={"M" + xx(-r) + " " + zz(gap) + "h" + 16 * r + "v" + -8 * h + "h" + -16 * r + "z"}
          fill={ceramic}
          fillOpacity=".09"
          stroke={ceramic}
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
      </g>
      {d.field.map
        .filter(([, z], i) => z % 2 === 1 && (i % d.field.nx) % 4 === 0)
        .flatMap(([x, z, ...a]) => {
          const k = core ? 3 : 0
          return (x ? [1, -1] : [1]).map((sign) => {
            const u = c * a[k],
              v = sign * c * a[k + 2],
              t = s * a[k + 1]
            const amp = Math.hypot(u, v, t) * 3 * Math.SQRT2
            const w = Math.min(7.4, 1 + 2.14 * Math.log1p(amp)),
              length = (w * Math.hypot(u, v)) / Math.max(1e-10, Math.hypot(u, v, t))
            return (
              <g key={x * sign + "," + z} transform={"translate(" + xx(x * sign) + "," + zz(z) + ")"}>
                {Math.abs(t) > 0.0001 && (
                  <circle
                    r={Math.max(1, ((w * Math.abs(t)) / Math.hypot(u, v, t)) * 0.67)}
                    fill={t > 0 ? ceramic : "none"}
                    stroke={ceramic}
                  />
                )}
                {length > 0.65 && (
                  <g
                    transform={"rotate(" + (-Math.atan2(v, u) * 180) / Math.PI + ")"}
                    stroke={copper}
                    fill="none"
                    strokeLinecap="round"
                    strokeWidth="1.3"
                  >
                    <path
                      d={
                        "M" +
                        -length +
                        " 0H" +
                        length +
                        "l" +
                        -length * 0.56 +
                        " " +
                        -length * 0.4 +
                        "M" +
                        length +
                        " 0l" +
                        -length * 0.56 +
                        " " +
                        length * 0.4
                      }
                    />
                  </g>
                )}
              </g>
            )
          })
        })}
      {[-1, 1].map((i) => (
        <g key={i} transform={"translate(" + xx(i * 12.303658) + " 212)"}>
          <rect x="-38" width="76" height="81" rx="3" fill={core ? "#4e5558" : "#c0ab82"} />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((j) => (
            <g key={j} strokeWidth="5.7" stroke="#c27446" strokeLinecap="round">
              <path d={"M-60 " + (15 + j * 8) + "h13M47 " + (15 + j * 8) + "h13"} />
            </g>
          ))}
          <text y="46" fill={core ? paper : "#141515"} textAnchor="middle">
            {i > 0 ? "A+" : "A−"}
          </text>
        </g>
      ))}
      <g fill={paper}>
        <text x="8" y="28">
          mm
        </text>
        <text x="244" y="322" textAnchor="middle">
          심 끝의 높이 = 0　/　액체를 놓기 전
        </text>
      </g>
    </svg>
  )
}
export function FieldSlice() {
  const [gap, set] = useState(5),
    [phase, shift] = useState(0),
    [type, pick] = useState("페라이트"),
    [body, select] = useState(sampleOptions[1])
  const index = sampleOptions.indexOf(body),
    a = d.cycles.filter((x) => x.gap === gap)[index]
  const row = d.sensors.find((v) => v[0] === gap)!,
    core = type === "페라이트"
  return (
    <>
      <div className="board">
        <div className="stage pad">
          <Flux gap={gap} phase={phase} core={core} r={a.radius} h={a.height} />
          <Range
            label="자기장의 위상"
            min={0}
            max={360}
            value={phase}
            step={5}
            onChange={shift}
            display={phase + "°"}
          />
          <small>
            동서 단면입니다. 주황 화살표는 단면 안의 자기장입니다. 청록 원을 채우면 화면 뒤쪽, 비우면
            앞쪽입니다. 작은 장도 보이게 길이를 로그 척도로 압축했습니다. 점선은 합금이 들어갈 위치입니다.
          </small>
        </div>
        <div className="pad">
          <h3>심 끝과 금속 바닥 사이</h3>
          <Choices label="구동 거리" items={gapItems} value={gap} onChange={set} format={labels} />
          <Choices label="막대 재료" items={["수지", "페라이트"]} value={type} onChange={pick} />
          <Figures
            items={[
              ["중심의 가로 자기장", n(row[core ? 4 : 1], 2) + " mT"],
              ["10 mm 위", n(row[core ? 6 : 3], 2) + " mT"],
            ]}
          />
          <p>
            교류 한 주기의 가로 한 성분 실효값을 표시합니다. 0°에서 90°로 옮기면 남북 쌍이 동서 쌍의 역할을
            이어받습니다.
          </p>
          <small>
            자기장의 분포를 알기 위한 3 A 계산입니다. 액체를 넣으면 유도 전류가 자기장을 바꿉니다. 아래 전압
            표에서 이 영향을 포함합니다.
          </small>
        </div>
      </div>
      <div className="space stack">
        <h3>합금을 넣은 뒤의 계산　/　페라이트 네 개</h3>
        <Choices label="원통 안지름과 금속 질량" items={sampleOptions} value={body} onChange={select} />
        <Figures
          items={[
            ["정지 상태의 회전력", n(a.torque, 2) + " µN·m"],
            ["금속 평균 깊이", n(a.height, 2) + " mm"],
            ["코일 한 쌍의 전압", n(a.volts, 2) + " V"],
            ["합산 피상전력", n(a.VA, 1) + " VA"],
          ]}
        />
        <div className="gridtable">
          <table className="narrow">
            <thead>
              <tr>
                {["거리", "회전력", "중앙 이동", "벽 이동", "합금 발열¹", "한 쌍 전압"].map((t) => (
                  <th key={t}>{t}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {gapItems.map((t) => {
                const q = d.cycles.filter((v) => v.gap === t)[index]
                return (
                  <tr key={t} className={gap === t ? "selected" : ""}>
                    <th>{t} mm</th>
                    <td>{n(q.torque, 2)} µN·m</td>
                    <td>{n(q.center, 3)} mm</td>
                    <td>{n(q.edge, 3)} mm</td>
                    <td>{n(q.joule, 3)} W</td>
                    <td>{n(q.volts, 2)} V</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <p className="small">
          ¹ 3초 켜고 6초 쉰 한 주기의 평균입니다. 표 전체는 유리 바닥이 수평이고 금속 전체가 같은 각속도로
          돈다고 놓은 1차 계산입니다. 위에서 수지로 바꾸면 자기장만 바뀝니다. 출력용 전원과 온도 정격을
          결정할 수치는 아닙니다.
        </p>
      </div>
    </>
  )
}

const flows = d.flow
const title = (k: number) => (k === 1 ? "기본" : "점도 " + k + "배")
function Trace({ track, i }: { track: (typeof flows.track)[number]; i: number }) {
  const data = track.frames
  const q = data[i]
  const one = (points: number[]) =>
    [
      ...flows.r.map((r, j) => [246 - 14 * r, 136 - 14 * points[j + 4]]).reverse(),
      ...flows.r.map((r, j) => [246 + 14 * r, 136 - 14 * points[j + 4]]),
    ]
      .map((x) => x.join(","))
      .join(" ")
  const tx = (t: number) => 64 + (t * 364) / 9
  const ty = (h: number) => 351 - 19 * h
  const line = (j: number) => data.map((row) => [tx(row[0]), ty(row[j])].join(",")).join(" ")
  const last = q.length - 1
  return (
    <svg
      viewBox="0 0 484 407"
      className="rodChart"
      role="img"
      aria-label="2주기째 금속의 단면, 아래에 시간에 따른 중심 및 가장자리 높이"
    >
      <path d="M62 16V138H430V16" stroke="#8d999c" strokeWidth="4" fill="none" />
      <polygon points={"64,136 " + one(q) + " 428,136"} fill="#96bbc0" fillOpacity=".55" />
      <polyline points={one(data[0])} stroke={paper} strokeDasharray="4 3" fill="none" />
      <polyline points={one(q)} stroke="#f4f4f4" strokeWidth="2" fill="none" />
      {[
        [246, 4, copper],
        [428, last, ceramic],
      ].map(([x, j, c]) => (
        <circle key={x} cx={x} cy={136 - 14 * q[+j]} r="5" fill={String(c)} />
      ))}
      <g fill={paper}>
        <text x="246" y="162" textAnchor="middle">
          안지름 26 mm　/　높이 배율 1배
        </text>
        <text x="64" y="197" fill={copper}>
          ● 중앙
        </text>
        <text x="145" y="197" fill={ceramic}>
          ● 벽
        </text>
        <text x="428" y="197" textAnchor="end">
          높이 (mm)
        </text>
      </g>
      <rect x="64" y="213" width={364 / 3} height={138} fill="#3a3027" />
      {[0, 2, 4, 6].map((y) => (
        <g key={y}>
          <text x="43" textAnchor="end" fill={paper} y={ty(y) + 4}>
            {y}
          </text>
          <path d={"M64 " + ty(y) + "H428"} stroke="#585858" />
        </g>
      ))}
      <polyline points={line(4)} fill="none" strokeWidth="2.4" stroke={copper} />
      <polyline points={line(last)} fill="none" strokeWidth="2.4" stroke={ceramic} />
      <path d={"M" + tx(q[0]) + " 208V357"} stroke="#f6efef" strokeDasharray="3 4" />
      {[0, 3, 6, 9].map((t) => (
        <text key={t} x={tx(t)} y="376" textAnchor="middle" fill={paper}>
          {t}초
        </text>
      ))}
      <text x="125" y="401" fill={copper} textAnchor="middle">
        구동
      </text>
      <text x="309" y="401" textAnchor="middle" fill={paper}>
        자유 감속
      </text>
    </svg>
  )
}
export function Movement() {
  const [gap, set] = useState(5),
    [ratio, choose] = useState(1),
    [i, seek] = useState(30),
    [charge, amount] = useState(58)
  const group = flows.grid.filter((q) => q.gap === gap && q.viscosity === ratio)
  const track = flows.track.find((q) => q.gap === gap && q.viscosity === ratio)!
  const fine = group.find((q) => q.grid === 96)!,
    q = track.frames[i]
  const exposure = wallArea(26, fine.edge, charge)
  return (
    <>
      <div className="board">
        <div className="stage pad">
          <Trace track={track} i={i} />
          <Range label="두 번째 주기" min={0} max={90} value={i} onChange={seek} display={n(q[0]) + "초"} />
          <small>
            점선은 2주기 시작 때의 표면입니다. 아래 곡선의 높이는 바닥을 기준으로 잽니다. 시점은 0.1초
            간격으로 골랐습니다.
          </small>
        </div>
        <div className="pad">
          <h3>벽까지 움직이는지 보세요</h3>
          <Choices label="유동 계산 거리" items={[3, 5, 8]} value={gap} onChange={set} format={labels} />
          <Choices label="점성 가정" items={[1, 2, 4]} value={ratio} onChange={choose} format={title} />
          <Figures
            items={[
              ["이 순간의 중앙", n(q[4], 2) + " mm"],
              ["이 순간의 벽", n(q.at(-1)!, 2) + " mm"],
              ["벽과 중심의 압력 차", signed(q[2], 0) + " Pa"],
              ["벽에서의 각도", n(q[3]) + "°"],
            ]}
          />
          <Figures
            items={[
              ["중앙의 전체 이동 폭", n(fine.center, 3) + " mm"],
              ["벽의 전체 이동 폭", n(fine.edge, 3) + " mm"],
            ]}
          />
          <p>
            {fine.edge < 0.001
              ? "표면의 반사 무늬는 움직일 수 있습니다. 벽에서 떨어져 새로 드러난 띠는 계산상 없습니다."
              : "금속이 물러나면서 새로 드러나는 벽이 생깁니다. 그곳에 전하가 남는지는 따로 확인합니다."}
          </p>
        </div>
      </div>
      <div className="pair space">
        <div className="stack">
          <h3>계산을 더 잘게 나누면</h3>
          <div className="gridtable">
            <table className="narrow">
              <thead>
                <tr>
                  <th>가로 × 세로</th>
                  <th>최저 높이¹</th>
                  <th>중앙 폭</th>
                  <th>벽 폭</th>
                </tr>
              </thead>
              <tbody>
                {group.map((q) => (
                  <tr key={q.grid} className={q.grid === 96 ? "selected" : ""}>
                    <th>
                      {q.grid} × {q.grid / 2}
                    </th>
                    <td>{n(q.floor, 2)}</td>
                    {!q.accepted ? (
                      <td colSpan={2}>바닥 통과 · 제외</td>
                    ) : (
                      <>
                        <td>{n(q.center, 3)}</td>
                        <td>{n(q.edge, 3)}</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <small>
            ¹ 두 주기 전체의 중앙과 벽 높이 중 가장 작은 값입니다. 모두 mm입니다. 바닥 아래까지 내려간
            계산은 물리적으로 성립하지 않습니다. 0보다 높아도 계산이 수렴했다는 뜻은 아닙니다.
          </small>
        </div>
        <div className="stack">
          <h3>떨어져 나온 벽에 전하가 남는다면</h3>
          <Range
            label="가정한 표면 전하 밀도"
            min={0}
            max={150}
            value={charge}
            onChange={amount}
            display={charge + " µC/m²"}
          />
          <Figures
            items={[
              ["한 번 드러난 면적", n(exposure.area, 2) + " mm²"],
              ["가정한 전하", n(exposure.nC, 2) + " nC"],
            ]}
          />
          <p>
            한 번에 둘레 전체가 같은 높이만큼 물러났다고 놓습니다. 원주 × 벽 이동 폭 × 표면 전하 밀도입니다.
            해당 원통의 실측 전하는 아직 없습니다.
          </p>
          <p className="small">
            다른 지름의 전기장 계산에서 쓴 58 µC/m²를 비교용으로만 넣었습니다. 원통 지름과 띠 높이가
            달라지면 전압과 방전도 다시 계산해야 합니다.
          </p>
        </div>
      </div>
    </>
  )
}
