"use client"

import { useRef, useState, useEffect } from "react"
import { Model } from "../../model"
import { Range, Choices, Figures } from "../../ui"
import { view, url, number as n } from "../../paths"
import { d } from "./values"

const views = ["확대 영상", "봉 확대", "액면", "고정부", "코일", "외관"] as const
const size = 96
const fps = 24

function Level({ sample }: { sample: number }) {
  const { level, load } = d.path
  const point = (i: number, v: number) => [38 + (i * 291) / 287, 162 - (v - 5.65) * 145]
  const height = level[sample]
  const [x, y] = point(sample, height)
  const norm = load[sample]
  return (
    <div className="fPanel">
      <div className="fLabel">봉 둘레의 평균 높이</div>
      <div className="fNumber" data-result="contact">
        {n(height, 3)} <small>mm</small>
      </div>
      <svg viewBox="0 0 338 198" role="img" aria-label="한 주기 접촉 높이, 봉을 따라 움직일 때와 멈출 때">
        {[5.8, 6.0, 6.2, 6.4].map((h) => (
          <g key={h}>
            <text x="30" y={point(0, h)[1] + 4} textAnchor="end">
              {n(h, 1)}
            </text>
            <path d={"M38 " + point(0, h)[1] + "H329"} stroke="#485053" />
          </g>
        ))}
        <path
          d={"M" + level.map((z, i) => point(i, z)).join("L")}
          stroke="#8eded6"
          strokeWidth="2"
          fill="none"
        />
        <path d={"M" + x + " 19V165"} stroke="#ffc888" strokeDasharray="3 3" />
        <circle cx={x} cy={y} r={5} fill="#ffc888" stroke="#212427" strokeWidth={2} />
        <text x={38} y={186}>
          0 ms
        </text>
        <text x={329} y={186} textAnchor="end">
          {n(1000 / d.cases.main.hz)} ms
        </text>
      </svg>
      <p>
        {norm < -0.9999
          ? "금속이 내려가며 유리가 드러납니다."
          : norm > 0.9999
            ? "금속이 올라가며 유리를 덮습니다."
            : "봉 둘레의 일부 또는 전부에서 경계가 멈춥니다."}
      </p>
    </div>
  )
}

export function Scene() {
  const [mode, setMode] = useState<(typeof views)[number]>(views[0])
  const [frame, setFrame] = useState(25)
  const [play, setPlay] = useState(false)
  const [failed, fail] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const film = mode === views[0]
  const selected = useRef(25)
  function set(next: number) {
    selected.current = next
    setFrame(next)
  }
  function seek(next: number) {
    setPlay(false)
    video.current?.pause()
    set(next)
    if (video.current?.readyState) video.current.currentTime = (next + 0.2) / fps
  }
  useEffect(() => {
    if (!play) return
    let live = true,
      request = 0
    const movie = video.current
    const start = performance.now(),
      first = selected.current
    if (movie?.paused) {
      movie.currentTime = (first + 0.2) / fps
      void movie.play().catch(() => {
        if (live) {
          fail(true)
          setPlay(false)
        }
      })
    }
    const tick = (now: number) => {
      if (!live) return
      const i = movie
        ? Math.floor(movie.currentTime * fps)
        : first + Math.floor(((now - start) * fps) / 1000)
      set(i % size)
      request = requestAnimationFrame(tick)
    }
    request = requestAnimationFrame(tick)
    return () => {
      live = false
      cancelAnimationFrame(request)
      movie?.pause()
    }
  }, [play, film])
  return (
    <div className="fiberPlayer">
      <Choices
        label="유리봉을 볼 위치"
        items={views}
        value={mode}
        onChange={(v) => {
          seek(frame)
          setMode(v)
          fail(false)
        }}
      />
      <div className="fTwin">
        <div className="stack">
          {film ? (
            <video
              className="fFilm"
              controls
              preload="metadata"
              playsInline
              ref={video}
              muted
              loop
              onPlay={() => setPlay(true)}
              onPause={(e) => {
                if (e.currentTarget.paused) setPlay(false)
              }}
              onSeeked={(e) => {
                if (e.currentTarget.paused && !e.currentTarget.seeking)
                  set(Math.min(size - 1, Math.floor(e.currentTarget.currentTime * fps)))
              }}
              onLoadedMetadata={(e) => {
                if (!play) e.currentTarget.currentTime = (selected.current + 0.2) / fps
              }}
              onError={() => {
                fail(true)
                setPlay(false)
              }}
              aria-label="한 겹 원통에서 금속의 액면이 봉의 옆면을 적셨다가 내려오는 과정"
              poster={view("fiber-film-25")}
            >
              <source src={url("/views/fiber.mp4")} type="video/mp4" />
              <source src={url("/views/fiber.webm")} type="video/webm" />
            </video>
          ) : (
            <Model kind="fiber" mode={mode} turn={frame} />
          )}
          {failed && (
            <p role="alert">동영상을 불러오지 못했습니다. ‘봉 확대’에서 같은 움직임을 확인하세요.</p>
          )}
          <div className="fTransport">
            <button type="button" className="btn" onClick={() => setPlay(!play)} disabled={failed}>
              {play ? "정지" : "느리게 재생"}
            </button>
            <button type="button" className="btn quiet" onClick={() => seek(25)}>
              낮은 자리
            </button>
            <button type="button" className="btn quiet" onClick={() => seek(73)}>
              높은 자리
            </button>
          </div>
          <Range
            label="물결의 시각"
            min={0}
            max={95}
            value={frame}
            onChange={seek}
            display={n(d.path.time[frame * 3], 2) + " ms"}
          />
        </div>
        <Level sample={3 * frame} />
      </div>
      <Figures
        items={[
          ["봉을 적시는 폭", n(d.cases.main.line!, 3) + " mm"],
          ["벽 높이 변화의 평균", n(d.cases.main.share * 1000, 2) + " µm"],
          ["한 주기", n(1000 / 8.2, 2) + " ms"],
          ["재생 속도", "32.8배 느리게"],
        ]}
      />
    </div>
  )
}
