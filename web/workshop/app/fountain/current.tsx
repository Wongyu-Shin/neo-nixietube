"use client"
import { useEffect, useState, useRef } from "react"
import { Model } from "../model"
import { Choices, Figures, Range } from "../ui"
import { number as n, signed, url, view } from "../paths"
import column from "../data/column.json"

const programs = column.transient
type Program = (typeof programs)[number]
const modes = ["외관", "내부", "압력 경계", "하단 확대", "액면"] as const
const hint = {
  외관: "상단 덮개는 밸브와 뒤로 뻗은 관을, 아래 받침은 코일을 가립니다. 투명한 원통은 하나입니다.",
  내부: "받침과 뒷기둥을 벗겼습니다. 네 코일 모두 유리 바깥에 있습니다. 코일을 벌려 용기 아랫부분을 보세요.",
  "압력 경계":
    "파란색 유리 안쪽의 금속 위 공간에만 저압 기체를 가둡니다. 위쪽 밸브의 밀봉면까지가 경계입니다. 외장은 압력을 받지 않습니다.",
  "하단 확대":
    "서로 마주 보는 두 코일이 한 쌍입니다. 네 틀 사이에 지름 24 mm가 남습니다. 외경 22 mm를 가정하면 한쪽 틈이 1 mm뿐입니다.",
  액면: "드래그해 표면 위에서 내려다보세요. 맨 위의 은빛 면이 회전할 때 내려앉는 중앙과 벽 쪽의 움직임을 비교합니다.",
}
export function ObjectStudy() {
  const [mode, setMode] = useState<(typeof modes)[number]>("외관")
  const [open, move] = useState(0)
  const [time, tick] = useState(3)
  const c = programs[2]
  const expanded = mode === "하단 확대" || mode === "내부"
  return (
    <div className="board">
      <div className="stage">
        <Model
          kind="column"
          mode={mode}
          surface={{ radii: c.radii, line: c.line[Math.round(time * 8)] }}
          amount={expanded ? open : 0}
        />
      </div>
      <div className="pad">
        <Choices label="앰플에서 볼 부분" items={modes} value={mode} onChange={setMode} />
        <h3>
          {mode === "압력 경계"
            ? "무엇을 밀봉하나요?"
            : mode === "액면"
              ? "한 주기를 천천히 보기"
              : mode === "외관"
                ? "세로로 세운 한 개의 용기"
                : "하단에 코일을 숨긴 구조"}
        </h3>
        <p>{hint[mode]}</p>
        {expanded && (
          <Range
            label="코일 벌리기"
            min={0}
            max={100}
            value={open}
            onChange={move}
            display={open ? n(open * 0.16) + " mm" : "조립"}
          />
        )}
        <Range
          label="구동 주기"
          min={0}
          max={9}
          step={0.125}
          value={time}
          display={n(time, 2) + "초"}
          onChange={tick}
        />
        <Figures
          items={[
            ["바닥부터 벽의 액면", n(21 + c.line[time * 8].at(-1)!, 2) + " mm"],
            ["바닥부터 중앙", n(21 + c.line[time * 8][0], 2) + " mm"],
          ]}
        />
        <p className="small">
          금속이 한 각속도로 돈다고 보고 3초 구동과 6초 감속을 반복했습니다. 본체 치수는 카탈로그, 안지름과
          밸브·외장 형상은 배치 가정입니다. GLB에는 한 시점의 액면이 담깁니다.
        </p>
      </div>
    </div>
  )
}

export function Mirror() {
  const ref = useRef<HTMLVideoElement>(null)
  const [pos, seek] = useState(0),
    [play, setPlay] = useState(false)
  const c = programs[2]
  const i = Math.min(Math.round(pos * 8), c.line.length - 1)
  function goto(t: number) {
    if (!ref.current) return
    ref.current.pause()
    ref.current.currentTime = t
    seek(t)
  }
  return (
    <figure className="mirror">
      <video
        controls
        ref={ref}
        muted
        loop
        playsInline
        preload="metadata"
        poster={view("column-film-0")}
        onTimeUpdate={(ev) => seek(ev.currentTarget.currentTime)}
        onPlay={() => setPlay(true)}
        onPause={() => setPlay(false)}
        aria-label="한 각속도로 돌 때의 액체 표면을 계산한 아홉 초. 외부 조명의 반사만 있습니다."
      >
        <source src={url("/views/vortex.mp4")} type="video/mp4" />
        <source src={url("/views/vortex.webm")} type="video/webm" />
      </video>
      <figcaption>
        <div className="row">
          <span className="counter">{n(pos, 1)} s</span>
          <b>{pos < 3 ? "코일에 전류를 흘릴 때" : "전류를 끈 뒤"}</b>
          <span>중앙 {signed(c.line[i][0], 2)} mm</span>
          <span>유리벽 {signed(c.line[i].at(-1)!, 2)} mm</span>
        </div>
        <div className="choices">
          <button
            type="button"
            onClick={() =>
              play ? ref.current?.pause() : void ref.current?.play()?.catch(() => setPlay(false))
            }
          >
            {play ? "일시 정지" : "9초 재생"}
          </button>
          <button type="button" onClick={() => goto(0)}>
            낮은 속도
          </button>
          <button type="button" onClick={() => goto(3)}>
            최고 속도
          </button>
          <button type="button" onClick={() => goto(3.5)}>
            감속 중
          </button>
        </div>
      </figcaption>
    </figure>
  )
}

function outline(c: Program, j: number) {
  const pts = c.radii.map((r, k) => [r, c.line[j][k]])
  return [
    ...pts
      .slice(1)
      .reverse()
      .map(([x, y]) => [-x, y]),
    ...pts,
  ]
    .map(([x, y]) => nxy(300 + x * 25, 125 - y * 25))
    .join(" ")
}
const nxy = (x: number, y: number) => +x.toFixed(2) + "," + +y.toFixed(2)
function Profile({ c, index }: { c: Program; index: number }) {
  const edge = (i: number) => c.line[i].at(-1)!
  const x = (i: number) => 75 + (450 * i) / (c.t.length - 1)
  const max = c.t.length - 1
  const j = c.on * 8
  const t = c.t[index]
  const line = outline(c, index)
  const y = (v: number) => 348 - 25 * v
  const e = 125 - edge(index) * 25
  const moved = Math.abs(edge(index) - edge((index + max - 1) % max)) > 0.00005
  return (
    <svg
      className="vesselPlot"
      viewBox="0 0 600 454"
      role="img"
      aria-label={"액면 단면과 시간 변화. 벽의 왕복 폭 " + n(c.edge, 2) + " mm"}
    >
      <defs>
        <linearGradient id="poolfill" x1="0" x2=".96" y1="0" y2=".2">
          <stop stopColor="#545a62" />
          <stop offset=".3" stopColor="#deded9" />
          <stop offset=".5" stopColor="#8d9499" />
          <stop offset=".8" stopColor="#444a51" />
          <stop offset="1" stopColor="#afb5b7" />
        </linearGradient>
      </defs>
      <path fill="#9bdaf41c" d="M25 45H75V224H25ZM525 45H575V224H525Z" />
      <path d="M75 45V224M525 45V224" stroke="#94bbce" />
      <text x="25" y="24">
        {c.on > t ? "자기장 켜짐" : "자기장 꺼짐"}　{n(t, 2)}초
      </text>
      <text x="575" y="24" textAnchor="end" fill="#ffa469">
        {moved ? "접촉선 이동" : "접촉선 정지"}
      </text>
      <polygon points={line + " 525,224 75,224"} fill="url(#poolfill)" opacity=".8" />
      <path d="M31 125H569M300 44V222" stroke="#ffffff6e" strokeDasharray="4 5" />
      <polyline
        points={outline(c, index > j ? j : 0)}
        fill="none"
        stroke="#e6e9e47e"
        strokeWidth="2"
        strokeDasharray="6 5"
      />
      <polyline points={line} fill="none" stroke="#fff" strokeWidth="3" />
      <circle cx="300" cy={125 - 25 * c.line[index][0]} r="6" fill="#8dd9f7" stroke="#172129" />
      <path
        stroke="#ff9159"
        strokeWidth="6"
        d={"M525 " + (125 - c.highH * 25) + "V" + (125 - c.lowH * 25)}
      />
      <circle cx="525" cy={e} r="6" fill="#ff9159" stroke="#171109" />
      <path d="M110 215v-6h25v6" stroke="#121416" strokeWidth="2" fill="none" />
      <text x="142" y="216" fill="#141616">
        1 mm
      </text>
      <text x="75" y="261" fill="#8dd9f7">
        중앙 {signed(c.line[index][0], 2)} mm
      </text>
      <text x="525" y="261" fill="#ffa469" textAnchor="end">
        벽 {signed(edge(index), 2)} mm
      </text>
      <rect x="75" y="285" width={x(j) - 75} height="132" fill="#fff3c612" />
      {[-2, 0, 2].map((k) => (
        <g key={k}>
          <path d={"M75 " + y(k) + "H525"} stroke="#ffffff2e" />
          <text x="62" y={y(k) + 6} textAnchor="end">
            {k}
          </text>
        </g>
      ))}
      {[0, j, max].map((k) => (
        <text x={x(k)} y="442" textAnchor="middle" key={k}>
          {c.t[k]} s
        </text>
      ))}
      {[0, -1].map((k) => (
        <polyline
          key={k}
          points={c.line.map((row, m) => nxy(x(m), y(row.at(k)!))).join(" ")}
          stroke={k === 0 ? "#8dd9f7" : "#ff9159"}
          fill="none"
          strokeWidth="3"
        />
      ))}
      <path d={"M" + x(index) + " 285V417"} stroke="#fff" strokeWidth="1.5" />
      <circle cx={x(index)} cy={y(edge(index))} r="5" fill="#ff9159" />
      <circle cx={x(index)} cy={y(c.line[index][0])} r="5" fill="#8dd9f7" />
    </svg>
  )
}
export function Motion() {
  const [id, choose] = useState(2),
    [time, set] = useState(3),
    [play, start] = useState(false)
  const c = programs[id],
    end = c.on + c.off,
    t = Math.min(time, end)
  useEffect(() => {
    if (!play) return
    const timer = setInterval(() => set((t) => (t + 0.125) % end), 125)
    return () => clearInterval(timer)
  }, [play, end])
  return (
    <div className="board">
      <div className="stage pad">
        <Profile c={c} index={t * 8} />
        <Range
          min={0}
          max={end}
          step={0.125}
          label="시간"
          value={t}
          display={n(t, 2) + " s"}
          onChange={(q) => {
            start(false)
            set(q)
          }}
        />
        <div className="row">
          <button type="button" className="btn quiet" onClick={() => start(!play)}>
            {play ? "멈춤" : "단면 재생"}
          </button>
          <button
            type="button"
            className="btn quiet"
            onClick={() => {
              start(false)
              set(c.on)
            }}
          >
            전류를 끄는 순간
          </button>
        </div>
        <small>
          높이의 기준은 같은 부피를 평평하게 채운 면입니다. 위 단면의 가로와 세로 축척은 같습니다. 아래
          그래프의 왼쪽 눈금은 mm입니다.
        </small>
      </div>
      <div className="pad">
        <h3>코일이 뜨거워지는 속도</h3>
        <Choices
          label="켜진 동안 구리선에서 나는 열"
          items={[0, 1, 2, 3]}
          value={id}
          format={(i) => programs[i].peak + " W"}
          onChange={(i) => {
            choose(i)
            set(programs[i].on)
            start(false)
          }}
        />
        <p>
          선에서 열로 바뀌는 전력을 골라 보세요. 이 조건은 {c.on}초 동안 켜고 {c.off}초 동안 끕니다. 한 주기
          평균은 {n(c.W, 1)} W입니다.
        </p>
        <Figures
          items={[
            ["벽을 쓴 높이", n(c.edge, 2) + " mm"],
            ["중앙이 움직인 폭", n(c.middle, 2) + " mm"],
            ["현재 환산 회전수", n((c.speed[t * 8] * 30) / Math.PI, 0) + " rpm"],
            ["현재 접촉각", n(c.theta[t * 8]) + "°"],
          ]}
        />
        <p>
          {id === 0
            ? "중앙의 반사광은 달라지지만 벽에서 새로 드러나는 면적은 0입니다. 이 상태는 접촉대전 실험의 대조군으로 쓸 수 있습니다."
            : "유리에서 한 번에 드러나는 띠의 넓이는 약 " +
              n(2 * Math.PI * 9 * c.edge) +
              " mm²입니다. 원둘레에 움직인 높이를 곱한 값입니다."}
        </p>
        <Figures
          items={[
            ["한 쌍에 걸리는 전압", n(c.V, 2) + " V"],
            ["한 쌍의 전류", n(c.A, 2) + " A"],
            ["두 쌍의 피상 전력", n(c.VA) + " VA"],
            ["금속의 평균 발열", n(c.joule, 2) + " W"],
          ]}
        />
        <p className="small">
          전압·전류는 구동 중 2,500 Hz의 실효값입니다. 코일이 에너지를 주고받아 전압과 전류의 곱인 피상
          전력이 실제 발열보다 큽니다. 5 V 시험 회로로 이 조건을 걸 수 없습니다.
        </p>
      </div>
    </div>
  )
}

const factors = {
  기준: "reference",
  "유체 저항": "drag",
  "코일 내림": "recess_mm",
  반지름: "radius_mm",
  "충전 높이": "height_mm",
  표면장력: "surface_N_m",
  후퇴각: "recede_deg",
  전진각: "advance_deg",
  "표면 변경": "Teflon_AF",
} as const
type Factor = keyof typeof factors
const labels = Object.keys(factors) as Factor[]
const variation: Record<Factor, string> = {
  기준: "마찰 손실을 문헌의 밀폐 원통에서 옮겨온 기준입니다.",
  "유체 저항":
    "같은 속도에서 벽과 바닥 때문에 잃는 회전력을 바꿉니다. 산화막이 붙은 경우는 이 범위를 벗어날 수 있습니다.",
  "코일 내림":
    "액면을 더 많이 드러내려고 코일을 아래로 내릴 때의 손해입니다. 받침 윗면과의 간격은 작을수록 유리합니다.",
  반지름:
    "안쪽 반지름을 바꿉니다. 바깥지름이 같아도 유리 두께에 따라 성능이 달라집니다. 용기 두께를 수정하는 지시가 아닙니다.",
  "충전 높이": "액체를 덜 채우면 돌리기 쉽습니다. 그러나 낮아진 면이 받침에 가려질 수 있습니다.",
  표면장력: "자유 표면이 작아지려는 힘을 바꿉니다. 산화막의 항복과 고착은 별도입니다.",
  후퇴각: "유리에서 액체가 물러나기 직전의 각입니다. 전진각은 그대로 둡니다.",
  전진각: "새 표면을 덮기 직전의 각입니다. 후퇴각은 그대로 둡니다.",
  "표면 변경":
    "다른 연구에서 유리에 얇게 입힌 Teflon AF의 각도 두 개를 함께 대입했습니다. 대전량과 내구성은 따로 비교해야 합니다.",
}
const units = ["", "배", " mm", " mm", " mm", " N/m", "°", "°", ""]
export function Bounds() {
  const [what, change] = useState<Factor>("코일 내림")
  const list = column.sensitivity.filter((k) => k.variation === factors[what])
  const coarse = ["코일 내림", "반지름", "충전 높이"].includes(what)
  const base = coarse
    ? column.sensitivity.find((k) => k.variation === "radius_mm" && +k.value === 9)!
    : column.sensitivity[0]
  const rows = [...list]
  if (!list.includes(base) && what !== "충전 높이") rows.unshift(base)
  const max = Math.max(...rows.map((x) => x.middle), 3)
  return (
    <div className="board">
      <div className="pad stage">
        <div className="row small">
          <strong style={{ color: "#ff9c6e" }}>벽을 쓴 높이</strong>
          <span>중앙의 이동 폭</span>
          <span>단위 mm</span>
        </div>
        {rows.map((x, i) => (
          <div key={i} className="spanBar">
            <div>
              {x === base
                ? "기준"
                : x.variation === "Teflon_AF"
                  ? "AF"
                  : x.value + units[labels.indexOf(what)]}
            </div>
            <div>
              <i style={{ width: (x.edge / max) * 100 + "%" }} />
              <i style={{ width: (x.middle / max) * 100 + "%" }} />
            </div>
            <div>
              <b>{n(x.edge, 2)}</b>　{n(x.middle, 2)}
            </div>
          </div>
        ))}
        <small>
          {coarse
            ? "치수 비교는 같은 해상도에서 다시 계산해 기준이 약 1.04 mm입니다."
            : "구리선에서 3초 동안 15 W가 나고 6초간 꺼지는 한 주기입니다."}
        </small>
      </div>
      <div className="pad">
        <h3>조건 하나씩 바꿔 보기</h3>
        <Choices label="민감도 비교" items={labels.slice(1)} value={what} onChange={change} />
        <p>{variation[what]}</p>
        <p className="small">
          막대는 하나씩 바꾼 결과입니다. 서로 다른 조건의 증가분을 더해서 새 성능을 예측할 수 없습니다.
        </p>
      </div>
    </div>
  )
}

export function Field() {
  const [k, set] = useState(8)
  const [hz, w, v, torque, heat, min, first] = column.frequency[k]
  const p = column.frequency
  return (
    <div className="board">
      <div className="stage pad">
        <div className="small">같은 구리 발열 10 W　/　회전 속도 환산값 (rad/s)</div>
        <svg
          viewBox="0 0 520 269"
          className="vesselPlot"
          role="img"
          aria-label="주파수별 회전 속도. 4000 Hz에서 가장 높습니다."
        >
          {[0, 10, 20, 30, 40, 50].map((m) => (
            <g key={m}>
              <path d={"M50 " + (222 - m * 4) + "H490"} stroke="#ffffff2c" />
              <text x="36" y={228 - m * 4} textAnchor="end">
                {m}
              </text>
            </g>
          ))}
          {[0, 2500, 5000, 7500].map((m) => (
            <text x={50 + (440 * m) / 7500} y="252" textAnchor="middle" key={m}>
              {m}
            </text>
          ))}
          <polyline
            points={p.map(([x, y]) => nxy(50 + (440 * x) / 7500, 222 - 4 * y)).join(" ")}
            fill="none"
            stroke="#fbfbfb"
            strokeWidth="3"
          />
          <path d={"M50 " + (222 - 4 * column.move) + "H490"} stroke="#ffa66d" strokeDasharray="4 5" />
          <circle
            cx={50 + (440 * hz) / 7500}
            cy={222 - 4 * w}
            r="7"
            fill="#ff9256"
            stroke="#131314"
            strokeWidth="2"
          />
        </svg>
        <Range
          label="자기장이 도는 빈도"
          min={0}
          max={p.length - 1}
          value={k}
          display={n(hz, 0) + " Hz"}
          onChange={set}
        />
        <small>
          주황 점선은 깨끗한 유리의 접촉선이 움직이기 시작하는 계산값입니다. 1 rad/s는 분당 약
          9.55회전입니다.
        </small>
      </div>
      <div className="pad">
        <h3>회전력은 무한히 커지지 않습니다</h3>
        <Figures
          items={[
            ["정상 속도", n(w) + " rad/s"],
            ["회전력", n(torque, 2) + " µN·m"],
            ["한 쌍의 전압", n(v, 2) + " V"],
            ["금속의 발열", n(heat, 3) + " W"],
          ]}
        />
        <p>
          이 주파수에서 처음 벽을 움직이는 데 필요한 연속 구리 발열은 약 {n(min)} W, 정지 상태와 비교해 1
          mm를 얻으려면 약 {n(first)} W입니다.
        </p>
        <p className="small">
          장시간 같은 속도로 돈다고 놓은 계산입니다. 멈추고 다시 돌리는 위 그림과 다릅니다. 4,000 Hz에선
          속도가 가장 높지만, 2,500 Hz보다 금속의 발열과 코일 전압도 높습니다.
        </p>
      </div>
    </div>
  )
}
