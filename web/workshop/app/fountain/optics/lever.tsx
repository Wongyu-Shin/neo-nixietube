"use client"
import { useState, useRef } from "react"
import { Choices, Figures, Range } from "../../ui"
import { Model } from "../../model"
import { number as n, signed, view, url } from "../../paths"
import data from "../../data/optics.json"
import column from "../../data/column.json"
import align from "../../data/align.json"
import dry from "../../data/dry.json"

const program = column.transient[2]
const low = 0,
  fast = 24,
  focus = 32
const stops = [low, fast, focus]
const keys = ["상단", "하단", "빛이 모일 때"]
const modes = ["단면도", "외관", "광선", "액면"] as const
const captions = {
  단면도:
    "왼쪽은 옆에서 본 중심 광선입니다. 오른쪽은 앞에서 본 화면입니다. 눈금은 받침 안쪽의 유리관 바닥 기준입니다.",
  외관: "뒷기둥에서 보낸 빛을 앞쪽의 가느다란 화면으로 받습니다. 표면과 빛의 위치는 시간에 맞춰 함께 변합니다.",
  광선: "마우스나 손가락으로 돌려서 보세요. 굵게 표시한 중심 광선은 뒤의 두 틈을 지나 유리에서 꺾이고, 금속에서 한 번 반사됩니다.",
  액면: "두 광학 부품을 벗겼습니다. 금속은 한 덩어리로 남습니다. 빛을 보내지 않아도 표면의 변화는 같습니다.",
}
const track = (i: number) => data.time[i % data.time.length]
function Slice({ i }: { i: number }) {
  const t = track(i)
  const x = (u: number) => 236 + 4.4 * u
  const y = (v: number) => 495 - 4.4 * v
  const q = (u: number, v: number) => x(u) + "," + y(v)
  const film = program.radii.map((r, j) => [r, 21 + program.line[i][j]])
  const edge = [
    ...film
      .slice(1)
      .reverse()
      .map(([r, z]) => q(-r, z)),
    ...film.map(([r, z]) => q(r, z)),
  ]
  const path = t.ray.map(([u, v]) => q(u, v))
  const shift = i % 72
  return (
    <svg
      viewBox="0 0 500 548"
      className="optPlot"
      role="img"
      aria-label={"측면 광선 경로와 정면의 화면. 밝기 중심은 " + n(t.z, 1) + " mm"}
    >
      <defs>
        <linearGradient id="metalOpt">
          <stop stopColor="#53636e" />
          <stop offset=".36" stopColor="#eee" />
          <stop offset="1" stopColor="#7e919a" />
        </linearGradient>
        <clipPath id="optFrame">
          <rect x="358" y={y(87)} width="44" height="264" />
        </clipPath>
      </defs>
      <g fill="#9ca5a9" stroke="#42474a" strokeWidth=".8">
        {[30, 40, 50, 60, 70, 80].map((z) => (
          <g key={z}>
            <path d={"M316 " + y(z) + "h94"} />
            <text x="431" y={y(z) + 6} stroke="none">
              {z}
            </text>
          </g>
        ))}
      </g>
      <path
        fill="#62b0ce"
        fillOpacity=".18"
        stroke="#89aebf"
        strokeWidth="1.6"
        d={
          "M" +
          q(-11, 91) +
          " L" +
          q(-11, 9) +
          "a48.4,48.4 0 0,0 96.8,0L" +
          q(11, 91) +
          "h-8.8L" +
          q(9, 9) +
          "a39.6,39.6 0 0,1 -79.2,0L" +
          q(-9, 91) +
          "Z"
        }
      />
      <path fill="url(#metalOpt)" d={"M" + edge.join(" L") + "L" + q(9, 9) + "a39.6,39.6 0 0,1 -79.2,0Z"} />
      <rect x={x(13)} y={y(87)} width="3.6" height="264" fill="#c2beb2" />
      <path d={"M" + path[0] + "L" + path[1]} stroke="#878d8e" strokeWidth="23" />
      <path d={"M" + path[0] + "L" + path[1]} stroke="#242628" strokeWidth="18" />
      {path.slice(0, 2).map((p, j) => (
        <g transform={"translate(" + p + ") rotate(-20.3)"} key={j}>
          <path d="M-16,0h32" stroke="#e2e1df" strokeWidth="4" />
        </g>
      ))}
      <polyline points={path.slice(0, 5).join(" ")} fill="none" stroke="#ffe6b4" strokeWidth="2.5" />
      <polyline points={path.slice(4).join(" ")} fill="none" stroke="#ff8e57" strokeWidth="3" />
      {t.ray.map(([u, v], j) => (
        <circle key={j} fill={j < 4 ? "#ffe6b4" : "#ff8e57"} cx={x(u)} cy={y(v)} r={j === 4 ? 5 : 3.2} />
      ))}
      <g clipPath="url(#optFrame)">
        <rect x={358} y={y(87)} width={44} height={264} fill="#fd7933" />
        <image
          href={url("/views/irradiance.png")}
          width="528"
          height="1584"
          x={358 - (shift % 12) * 44}
          y={y(87) - Math.floor(shift / 12) * 264}
          style={{ mixBlendMode: "multiply", filter: "brightness(2.9)" }}
        />
      </g>
      <rect x={358} y={y(87)} width={44} height={264} stroke="#8b8a85" fill="none" />
      <path d={"M343 " + y(t.max) + "V" + y(t.min)} stroke="#fff3cc" strokeWidth="4" />
      <path d={"M336 " + y(t.z) + "H415"} stroke="#ffb48c" strokeDasharray="4 4" strokeWidth="2" />
      <text x="26" y="40">
        광원
      </text>
      <text x="28" y="177">
        출구
      </text>
      <path d="M84 171 H116 L128 166 M56 48 L79 55" stroke="#aaa" fill="none" />
      <text textAnchor="middle" x="236" y="69">
        유리
      </text>
      <text x="380" y="90" textAnchor="middle">
        앞면
      </text>
      <text x="445" y="92" textAnchor="middle" fill="#aaa">
        mm
      </text>
      <text x="212" y="531" textAnchor="middle">
        옆에서 본 단면
      </text>
      <text x="390" y="419" textAnchor="middle" fill="#ffab7d">
        {n(t.z, 1)} mm
      </text>
      <path d={"M68 430H131L" + q(t.ray[4][0] - 1, t.ray[4][1] - 1)} stroke="#9eadaf" fill="none" />
      <text x="30" y="418">
        반사점
      </text>
    </svg>
  )
}
export function Lever() {
  const [mode, set] = useState<(typeof modes)[number]>("단면도")
  const [i, tick] = useState(32)
  const [power, setPower] = useState(1)
  const t = track(i)
  return (
    <div className="board">
      <div className="stage">
        {mode === "단면도" ? (
          <Slice i={i} />
        ) : (
          <Model
            kind="relay"
            turn={i % 72}
            mode={mode}
            surface={{ radii: program.radii, line: program.line[i], ray: t.ray }}
          />
        )}
      </div>
      <div className="pad">
        <Choices label="빛과 표면의 관계" items={modes} value={mode} onChange={set} />
        <p className="small">{captions[mode]}</p>
        <Range
          label="구동을 시작한 뒤"
          min={0}
          max={72}
          value={i}
          display={n(i / 8, 3) + "초"}
          onChange={tick}
        />
        <Choices
          label="빛의 위치"
          items={stops}
          value={i}
          format={(v) => keys[stops.indexOf(v)]}
          onChange={tick}
        />
        <Figures
          items={[
            ["반사점 높이", n(t.ray[4][1], 2) + " mm"],
            ["밝기 중심 높이", n(t.z, 2) + " mm"],
            ["가운데 80%의 폭", n(t.max - t.min, 2) + " mm"],
            ["화면에 닿는 비율", n(t.flux, 1) + " ppm"],
          ]}
        />
        <Range
          label="첫 틈에서 나오는 빛"
          min={0.1}
          max={2}
          step={0.1}
          value={power}
          display={n(power, 1) + " lm"}
          onChange={setPower}
        />
        <p>
          화면에는 <b>{n(t.flux * power, 1)} µlm</b>이 닿습니다. 가장 밝은 곳의 조도는{" "}
          {n(t.peak * power, 2)} lx입니다. 절반이 앞쪽에 고르게 퍼지면 그곳의 휘도는{" "}
          {n((t.peak * power * 0.5) / Math.PI, 3)} cd/m²입니다.
        </p>
        <small>
          광량 조절은 수치에만 적용합니다. 도식은 어두운 영역도 보이게 밝기의 제곱근을 표시합니다. 9초에서
          첫 시점으로 돌아갑니다.
        </small>
      </div>
    </div>
  )
}
export function Clip() {
  const v = useRef<HTMLVideoElement>(null)
  const [time, set] = useState(0)
  const [playing, play] = useState(false)
  const t = track(Math.round(time * 8))
  const pause = (j: number) => {
    if (!v.current) return
    v.current.pause()
    v.current.currentTime = j / 8
    set(j / 8)
  }
  return (
    <figure className="mirror relayClip">
      <video
        ref={v}
        muted
        loop
        playsInline
        controls
        preload="metadata"
        poster={view("relay-film-0")}
        onPlay={() => play(true)}
        onPause={() => play(false)}
        onTimeUpdate={(e) => set(e.currentTarget.currentTime)}
        aria-label="9초 동안 금속의 반사광이 앞쪽 화면을 지나갑니다."
      >
        <source src={url("/views/relay.mp4")} type="video/mp4" />
        <source src={url("/views/relay.webm")} type="video/webm" />
      </video>
      <figcaption>
        <div className="row">
          <span className="counter">{n(time, 1)} s</span>
          <b>{time < 3 ? "가속" : "감속"}</b>
          <span>밝기 중심 {n(t.z)} mm</span>
        </div>
        <div className="choices">
          <button
            type="button"
            onClick={() =>
              playing ? v.current?.pause() : void v.current?.play()?.catch(() => play(false))
            }
          >
            {playing ? "일시 정지" : "9초 재생"}
          </button>
          {stops.map((j, k) => (
            <button key={j} type="button" onClick={() => pause(j)}>
              {keys[k]}
            </button>
          ))}
        </div>
      </figcaption>
    </figure>
  )
}

const tests = [
  [
    "tilt_deg",
    "기울기",
    0,
    "두 틈을 묶어 출구를 축으로 돌립니다. 수직 아래 방향에서 앞쪽으로 기울인 기준각은 20.3°입니다.",
  ],
  ["height_mm", "높이", 0, "기준 출구의 높이는 75 mm입니다. 광원과 출구를 같은 높이만큼 함께 옮깁니다."],
  [
    "width_mm",
    "틈의 크기",
    0.4,
    "두 틈의 긴 쪽은 1.2 mm로 고정하고 짧은 쪽을 바꿉니다. 첫 틈에서 나오는 빛의 총량은 고정합니다.",
  ],
  [
    "scatter_deg",
    "산란",
    0.5,
    "거울이 반사한 광선에 수직인 두 방향에 각각 이 표준편차의 각도 오차를 줍니다.",
  ],
  ["lateral_mm", "좌우 이동", 0, "광원과 출구를 한꺼번에 원통 중심축에서 오른쪽으로 옮깁니다."],
  ["offset_mm", "광원 치우침", 0, "출구는 그대로 두고 첫 틈을 오른쪽 또는 왼쪽으로 옮깁니다."],
] as const

export function Tolerance() {
  const [which, pick] = useState(0)
  const [position, change] = useState(0)
  const [key, label, base, detail] = tests[which]
  const rows = data.check.filter((v) => v.key === key)
  const j = rows.findIndex((r) => r.value === base) + position
  const s = rows[j]
  const unit = key.endsWith("_deg") ? "°" : " mm"
  const text = (v: number) => (base === 0 ? signed(v, 2) : n(v, 2)) + unit
  return (
    <div className="board">
      <div className="stage pad">
        <h3>밝기 중심의 이동 거리</h3>
        <small>
          위아래 두 점은 각각 가속 직전과 3초 뒤의 위치입니다. 화면의 아래 끝은 27 mm, 위 끝은 87 mm에
          있습니다.
        </small>
        <svg
          viewBox="0 0 480 338"
          className="driftPlot"
          role="img"
          aria-label={label + "에 따른 빛의 왕복 거리"}
        >
          {[27, 37, 47, 57, 67, 77, 87].map((z) => (
            <g key={z} transform={"translate(0 " + (288 - 4.35 * (z - 27)) + ")"}>
              <path d="M45 0H470" stroke="#414344" />
              <text textAnchor="end" x="36" y="6">
                {z}
              </text>
            </g>
          ))}
          {rows.map(({ value, rest, spin }, i) => {
            const y = 288 - 4.35 * (rest - 27),
              y2 = 288 - 4.35 * (spin - 27)
            const color = i === j ? "#ff9759" : "#808991"
            return (
              <g key={value} transform={"translate(" + (48 + (417 * (i + 0.5)) / rows.length) + " 0)"}>
                <path d={"M0 " + y + "V" + y2} strokeWidth={i === j ? 6 : 2.8} stroke={color} />
                <circle cy={y} r="6" fill={color} />
                <circle cy={y2} r="6" fill="#101112" stroke={color} strokeWidth="3" />
                <text y="321" textAnchor="middle" fill={i === j ? "#ffb885" : "#ccc"}>
                  {+value.toFixed(2)}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="pad">
        <Choices
          label="조립 오차와 광학 조건"
          items={tests.map((_, i) => i)}
          value={which}
          format={(i) => tests[i][1]}
          onChange={(i) => {
            pick(i)
            change(0)
          }}
        />
        <p>{detail}</p>
        <Range
          label={label}
          min={0}
          max={rows.length - 1}
          value={j}
          onChange={(k) => change(k - j + position)}
          display={text(s.value)}
        />
        <Figures
          items={[
            ["이동 폭", n(Math.abs(s.rest - s.spin), 1) + " mm"],
            ["높이 변화", n(s.rest, 1) + " → " + n(s.spin, 1)],
            ["처음 도달량", n(s.rest_ppm, 1) + " µlm"],
            ["3초 뒤 도달량", n(s.spin_ppm, 1) + " µlm"],
          ]}
        />
        <small>
          첫 틈에서 1 lm이 나올 때의 계산입니다. 한 번에 한 조건만 바꿉니다. 이 비교에는 시점당 광선
          16,384개를 사용합니다.
        </small>
        <button className="btn quiet" type="button" onClick={() => change(0)}>
          기준값으로
        </button>
      </div>
    </div>
  )
}

const descriptions = [
  "영상과 도안의 기준입니다. 계산한 오차 조합 중 두 곳에서는 중심 광선이 한때 화면을 벗어납니다.",
  "좌우 치우침이 없고 높이와 기울기만 어긋날 때, 화면에 중심이 남도록 고른 후보입니다. 실물 높이 조절 범위에 이 점을 포함시킵니다.",
  "정확히 맞췄을 때 가장 길게 움직이는 배치입니다. 밝은 무늬의 일부가 화면 끝에서 잘릴 수 있고 조립 오차에도 민감합니다.",
]
export function Compare() {
  const [choice, set] = useState(1)
  const record = align.options[choice]
  return (
    <div className="stack">
      <Choices
        label="출구 배치"
        items={[0, 1, 2]}
        value={choice}
        onChange={set}
        format={(i) => ["영상 기준", "여유를 둔 배치", "가장 긴 이동"][i]}
      />
      <h3>
        출구 {n(record.height)} mm　·　{n(record.angle)}°
      </h3>
      <div className="passTrack">
        <span style={{ width: (100 * record.passCount) / record.tested + "%" }} />
      </div>
      <div>
        중심 광선이 계속 화면에 남은 경우　
        <b>
          {record.passCount} / {record.tested}
        </b>
      </div>
      <Figures
        items={[
          ["중심 광선 이동", n(record.travel, 1) + " mm"],
          ["빛 전체의 중심 이동", n(record.base, 1) + " mm"],
        ]}
      />
      <p>{descriptions[choice]}</p>
      <p className="small">
        중심 광선은 한 줄만 추적합니다. 빛 전체의 중심은 틈의 폭과 산란을 넣어 24시점에서 광선 4,096개씩
        다시 계산했습니다. 위 비율은 지정한 오차 조합을 센 값입니다. 제조 수율을 예측하지 않습니다.
      </p>
    </div>
  )
}

export function Paper() {
  const [i, choose] = useState(0),
    [mode, set] = useState("광선"),
    [distance, move] = useState(0)
  const s = dry[i]
  return (
    <div className="board">
      <div className="stage">
        <Model kind="paper" mode={mode} turn={i} amount={mode === "조립" ? distance : 0} />
      </div>
      <div className="pad">
        <Choices label="종이 모형" items={["광선", "조립"]} value={mode} onChange={set} />
        <Choices
          label="필름 기울기"
          items={[0, 1]}
          format={(j) => (j ? "B　앞을 낮게" : "A　앞을 높게")}
          value={i}
          onChange={choose}
        />
        <h3>필름의 앞쪽 끝을 {i ? "내립니다" : "올립니다"}</h3>
        {mode === "조립" ? (
          <Range
            label="옆판 사이 간격"
            min={0}
            max={100}
            value={distance}
            onChange={move}
            display={n(16 + distance * 0.32) + " mm"}
          />
        ) : (
          <p>
            옆판을 숨겼습니다. 화면이 오른쪽에 있는 상태에서 아래쪽 필름의 기울기와 빛의 방향을 비교해
            보세요.
          </p>
        )}
        <Figures
          items={[
            ["필름 중심의 높이", n(s.z, 2) + " mm"],
            ["기울기", signed(s.tilt, 2) + "°"],
            ["바닥부터 밝기 중심", n(data.dry[i][4]) + " mm"],
            ["화면 아래 끝부터", n(data.dry[i][4] - 27) + " mm"],
          ]}
        />
        <p className="small">
          가는 한 줄은 중심 광선입니다. 필름과 화면은 모두 평면입니다. 이 시험의 치수와 결과를 유리관 속
          곡면에 그대로 적용할 수 없습니다. GLB 파일에는 A가 들어 있습니다.
        </p>
      </div>
    </div>
  )
}
