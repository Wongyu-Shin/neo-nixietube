"use client"
import { useEffect, useRef, useState } from "react"
import { Model } from "../../model"
import { Choices, Range, Figures } from "../../ui"
import { number as n, url, view } from "../../paths"
type Film = {
  angles: number
  frames: number
  top: number[]
  width: number[]
  exposed: number[][]
  start: number
}
type Scene = { kind: "orbit" | "rock" | "single" | "cup"; data: Film; speed: number; variant?: number }
const alt = ["영상", "액면", "금속만", "외관"] as const
const openView = ["액면", "금속만", "외관", "코일"] as const
const fullView = [...alt, "압력 경계", "코일"] as const
const point = (angle: number, r: number) => [170 + r * Math.cos(angle), 146 - r * Math.sin(angle)]
function arcs(angle: number, outer: number, inner: number, slots: number) {
  const a = (angle * 2 * Math.PI) / slots,
    b = a + (2 * Math.PI) / slots
  return (
    "M" +
    point(a, outer) +
    "A" +
    outer +
    " " +
    outer +
    " 0 0 0 " +
    point(b, outer) +
    " L" +
    point(b, inner) +
    "A" +
    inner +
    " " +
    inner +
    " 0 0 1 " +
    point(a, inner) +
    "Z"
  )
}

function Sector({
  tick,
  i,
  pick,
  kind,
  data,
  speed,
}: Scene & { tick: number; i: number; pick: (i: number) => void }) {
  const { angles, frames } = data
  const slots = kind === "orbit" ? angles : angles * 2
  const full = (j: number) => (j < angles ? j : 2 * angles - 1 - j)
  const closeup = kind === "single" || kind === "cup"
  const k = full(i)
  const x = (j: number) => 22 + (j / frames) * 296
  const scale = closeup
    ? Math.max(0.05, ...data.exposed.map((row) => Math.abs(row[k] - data.top.at(-1)!)))
    : 0.8
  const y = (h: number) => 344 - (h - data.top.at(-1)!) * (43 / scale)
  const path = [...data.exposed, data.exposed[0]].map((a, j) => x(j) + "," + y(a[k])).join(" ")
  const x1 = x(tick)
  const h = data.exposed[tick][k]
  const deg = ((i + 0.5) * 360) / slots
  const mark = point((deg * Math.PI) / 180, 117)
  return (
    <div className="rkGauge">
      <svg
        viewBox="0 0 340 410"
        role="img"
        aria-label={"원통을 위에서 봤을 때 동쪽에서 반시계로 " + n(deg, 1) + "도인 구간과 두 주기의 높이"}
      >
        <circle cx="170" cy="146" r="116" fill="none" stroke="#505655" />
        <circle cx="170" cy="146" r="84" fill="#212425" />
        {Array.from({ length: slots }, (_, j) => {
          const t = full(j)
          const rise = data.exposed[tick][t] - data.top.at(-1)!
          const a = 100 + (kind === "cup" ? 88 : 27) * rise
          return (
            <g key={j} onClick={() => pick(j)} style={{ cursor: "pointer" }}>
              <path d={arcs(j, 124, 77, slots)} fill="transparent" />
              <path
                d={arcs(j, 114, 85, slots)}
                fill={data.width[t] >= 1 ? "#804329" : data.width[t] > 0.01 ? "#394b4a" : "#282c2d"}
              />
              <path
                d={arcs(j, Math.max(a, 100) + 0.8, Math.min(100, a) - 0.8, slots)}
                fill={rise >= 0 ? "#ff9954" : "#70cfc9"}
              />
              <path d={arcs(j, 115, 114, slots)} fill={i === j ? "#fff" : "#636463"} />
            </g>
          )
        })}
        <g textAnchor="middle" fill="#bfc3c1">
          <text x="170" y="20">
            북
          </text>
          <text x="170" y="284">
            남
          </text>
          <text x="313" y="151">
            동
          </text>
          <text x="27" y="151">
            서
          </text>
          <text x="170" y="119">
            지금 높이
          </text>
          <text x="170" y="153" fill="#fff" fontSize="25" fontWeight="600">
            {n(h, 3)} mm
          </text>
          <text x="170" y="178">
            이동 폭 {n(data.width[k], closeup ? 3 : 2)} mm
          </text>
        </g>
        <circle cx={mark[0]} cy={mark[1]} r="6" fill="white" stroke="#202222" strokeWidth="2" />
        <path d="M22 344H318 M170 298V387" stroke="#626868" strokeDasharray="3 4" fill="none" />
        <polyline points={path} fill="none" stroke="#e6dfd1" strokeWidth="2.4" strokeLinejoin="round" />
        <path d={"M" + x1 + " 296V389"} fill="none" stroke="#ff8d44" />
        <circle cx={x1} cy={y(h)} r="4.6" fill="#ff8d44" />
        <g fill="#bfc3c1">
          <text x="20" y="404">
            0
          </text>
          <text x="170" y="404" textAnchor="middle">
            {Math.round(1000 / speed)}
          </text>
          <text x="320" y="404" textAnchor="end">
            {Math.round(2000 / speed)} ms
          </text>
        </g>
      </svg>
      <Range
        label="유리 둘레"
        min={0}
        max={slots - 1}
        step={1}
        value={i}
        onChange={pick}
        display={n(deg, 1) + "°"}
      />
      <p className="small">
        눈금이 있는 원을 눌러 위치를 바꿔 보세요. 주황은 정지선보다 높은 곳, 청록은 낮은 곳입니다. 아래
        그래프는 선택한 한 구간의 실제 시간입니다.{" "}
        {closeup && (
          <>
            점선은 정지 높이입니다. 세로 범위는 이 선에서 위아래로 {n(scale, 3)} mm씩입니다. 이동 폭은
            마지막 두 주기에서 더 작은 왕복 폭입니다.
          </>
        )}
      </p>
    </div>
  )
}

export function Timeline({ kind, data, speed, variant = 0 }: Scene) {
  const { frames, angles } = data
  const orbit = kind === "orbit"
  const single = kind === "single"
  const cup = kind === "cup"
  const target = (col: number) =>
    data.exposed.reduce((best, row, j) => (row[col] > data.exposed[best][col] ? j : best), 0)
  const movie = single ? "single" + variant : kind
  const sec = (t: number) => data.start + (2 * t) / (frames * speed)
  const west = orbit ? Math.floor(angles / 2) : angles - 1
  const [tick, set] = useState(0),
    [i, pick] = useState(0)
  const [mode, choose] = useState<(typeof fullView)[number]>(cup ? "액면" : "영상")
  const [playing, play] = useState(false)
  const [issue, fail] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const frame = useRef(0)
  function seek(j: number) {
    video.current?.pause()
    play(false)
    frame.current = j
    set(j)
    if (video.current) video.current.currentTime = (j + 0.15) / 24
  }
  useEffect(() => {
    if (!playing) return
    const start = performance.now() - (frame.current / 24) * 1000
    let raf = 0
    const onFrame = (t: number) => {
      const pos = video.current?.currentTime ?? Math.max(0, (t - start) * 0.001)
      const j = Math.floor(pos * 24) % frames
      frame.current = j
      set(j)
      raf = requestAnimationFrame(onFrame)
    }
    raf = requestAnimationFrame(onFrame)
    return () => cancelAnimationFrame(raf)
  }, [playing, frames])
  function toggle() {
    if (playing) {
      video.current?.pause()
      play(false)
      return
    }
    if (video.current) void video.current.play().catch(() => fail(true))
    else play(true)
  }
  return (
    <div className="rkLayout">
      <div className="stack">
        <Choices
          label="원통 안의 장면"
          items={cup ? openView : single ? fullView : alt}
          value={mode}
          onChange={(v) => {
            seek(tick)
            choose(v)
            fail(false)
          }}
        />
        {mode === "영상" ? (
          <video
            className="rkFilm"
            ref={video}
            controls
            loop
            muted
            playsInline
            preload="metadata"
            poster={view(movie + "-film-0")}
            aria-label={
              single
                ? "세로 원통 아래 단일 코일로 흔든 액면의 마지막 두 주기"
                : orbit
                  ? "유리벽을 따라 파도가 두 바퀴 움직이는 계산 영상"
                  : "계산한 액체금속의 두 주기, 실제 시간의 13분의 1 속도"
            }
            onLoadedMetadata={(e) => {
              e.currentTarget.currentTime = (frame.current + 0.15) / 24
            }}
            onSeeked={(e) => {
              if (e.currentTarget.paused) {
                const s = Math.min(frames - 1, Math.floor(e.currentTarget.currentTime * 24))
                frame.current = s
                set(s)
              }
            }}
            onPlay={() => play(true)}
            onPause={() => play(false)}
            onError={() => fail(true)}
          >
            <source src={url("/views/" + movie + ".mp4")} type="video/mp4" />
            <source src={url("/views/" + movie + ".webm")} type="video/webm" />
          </video>
        ) : (
          <Model kind={kind} mode={mode} turn={variant * frames + tick} />
        )}
        <div className="row">
          <button className="btn" type="button" onClick={toggle}>
            {playing ? "멈춤" : "두 주기 재생"}
          </button>
          {orbit ? (
            [
              ["남쪽", 6],
              ["동쪽", 18],
              ["북쪽", 30],
              ["서쪽", 42],
            ].map(([label, at]) => (
              <button type="button" key={at} className="btn quiet" onClick={() => seek(Number(at))}>
                {label}이 높을 때
              </button>
            ))
          ) : (
            <>
              <button
                className="btn quiet"
                type="button"
                onClick={() => seek(single || cup ? target(west) : 42)}
              >
                왼쪽이 높을 때
              </button>
              <button
                className="btn quiet"
                type="button"
                onClick={() => seek(single || cup ? target(0) : 66)}
              >
                오른쪽이 높을 때
              </button>
            </>
          )}
        </div>
        {issue && (
          <p className="note">
            영상을 불러오지 못했습니다. 액면 보기에서도 같은 좌표를 확인할 수 있습니다.
          </p>
        )}
        <Range
          label="구동을 시작한 뒤"
          min={0}
          max={frames - 1}
          step={1}
          value={tick}
          onChange={seek}
          display={n(sec(tick), 4) + "초"}
        />
        <Figures
          items={[
            [orbit ? "동쪽에서 약 3°" : "오른쪽 벽", n(data.exposed[tick][0], 3) + " mm"],
            [orbit ? "서쪽 벽" : "왼쪽 벽", n(data.exposed[tick][west], 3) + " mm"],
          ]}
        />
        <p className="small">
          위치는 위에서 내려다본 방향입니다.{" "}
          {cup
            ? "원의 높이 변화는 확대해 표시하고 3D는 원래 비율을 유지합니다."
            : "영상은 남쪽에서 봅니다."}{" "}
          실제 {n(2 / speed, 3)}초를 4초에 걸쳐 보여줍니다.{" "}
          {orbit && "방향 단추는 높은 쪽이 그 방향에 가까워진 시점입니다."}{" "}
          {!cup && "3D에서도 같은 높이를 씁니다."} 저장하는 GLB에는 {single ? "유리 1.25 W의 " : ""}첫
          장면만 들어 있습니다.
          {cup &&
            " 액면은 열린 유리컵을, 외관은 목재 받침까지 보여줍니다. 코일을 누르면 덮개 안쪽이 보입니다."}
          {single &&
            " 액면에서는 바깥병과 덮개를, 압력 경계에서는 받침과 뚜껑을 숨겼습니다. 코일 보기에서는 받침 안을 확인할 수 있습니다."}
        </p>
      </div>
      <Sector tick={tick} i={i} pick={pick} kind={kind} data={data} speed={speed} />
    </div>
  )
}
