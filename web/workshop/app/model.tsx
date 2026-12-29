"use client"
import { useEffect, useRef, useState } from "react"
import { url, view } from "./paths"
import type { Kind, Settings, Surface, createViewer } from "./viewer"
type API = NonNullable<Awaited<ReturnType<typeof createViewer>>>
const names = ["사선", "정면", "옆면", "위"]
const preview: Record<Kind, string> = {
  bank: "bank-glass",
  cards: "cards-tilt",
  pair: "pair-wide",
  three: "three-glass",
  matrix: "matrix-array",
  column: "column-front",
  rim: "rim-glass",
  rig: "rig-rig",
  relay: "relay-portrait-96",
  paper: "paper-parts-0",
  wave: "wave-section-0",
  beat: "beat-front-168",
  mock: "mock-roll",
  swing: "swing-rig",
  scope: "scope-wide",
  rod: "rod-front",
  rock: "rock-dusk-66",
  orbit: "orbit-film-0",
  lateral: "lateral-wide",
  liner: "liner-full",
  bottle: "bottle-full",
  probe: "probe-main",
  coin: "coin-main",
  sole: "sole-inside",
  gauge: "gauge-hero-1",
  single: "single-hero-12",
  sectors: "sectors-film-0",
  cup: "cup-hero-0",
  coupon: "coupon-hero",
  pail: "pail-hero",
  fiber: "fiber-hero-0",
}
const labels: Record<Kind, string> = {
  bank: "유리 열 층",
  cards: "종이 열 층",
  pair: "6과 9",
  three: "8과 9와 6",
  matrix: "점 배열",
  column: "세로형 앰플",
  rim: "테두리 양극",
  rig: "구리 고리 시험대",
  relay: "빛의 경로",
  paper: "종이 시험대",
  wave: "공진 비교용 받침",
  beat: "원통과 한 개의 코일",
  mock: "원통 종이 모형",
  swing: "코일과 구리 진자",
  scope: "열린 원통과 눈금판",
  rod: "원통 아래 네 코일",
  rock: "좌우로 기운 액면",
  orbit: "한 바퀴 도는 물결",
  lateral: "구리 고리와 눈금",
  liner: "종이 고리와 두 띠",
  bottle: "27 mm 구멍과 세 원통",
  probe: "아래 코일과 측정 코일",
  coin: "고정 코일과 동전 받침",
  sole: "한 코일과 원통 받침",
  gauge: "상압 치수 검사와 수면",
  single: "두 겹 원통과 액체금속",
  sectors: "두 띠와 바닥 코일의 액면",
  cup: "대기압에서 열린 컵 한 개와 받침",
  coupon: "맨유리 두 장과 외부 전극",
  pail: "전하 상자와 슬라이드",
  fiber: "열린 컵과 고정한 유리봉",
}
export function Model({
  kind,
  digit = -1,
  amount = 0,
  mode = "",
  turn = 0,
  lift = 0,
  pixels,
  surface,
}: {
  kind: Kind
  digit?: number
  amount?: number
  mode?: string
  turn?: number
  lift?: number
  pixels?: boolean[]
  surface?: Surface
}) {
  const div = useRef<HTMLDivElement>(null),
    api = useRef<API | null>(null)
  const [pose, change] = useState(0),
    [state, set] = useState("wait")
  const settings = useRef<Settings>({ digit, amount, mode, pose, turn, lift, pixels, surface })
  useEffect(() => {
    settings.current = { digit, amount, mode, pose, turn, lift, pixels, surface }
    api.current?.update(settings.current)
  }, [digit, amount, mode, pose, turn, lift, pixels, surface])
  useEffect(() => {
    const ac = new AbortController()
    const h = div.current!
    set("wait")
    async function load() {
      try {
        const { createViewer } = await import("./viewer")
        const next = await createViewer(h, kind, ac.signal)
        if (!next || ac.signal.aborted) return
        api.current = next
        next.update(settings.current)
        set("ready")
      } catch {
        if (!ac.signal.aborted) set("fallback")
      }
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((a) => a.isIntersecting)) {
          io.disconnect()
          void load()
        }
      },
      { rootMargin: "320px" },
    )
    io.observe(h)
    return () => {
      ac.abort()
      api.current = null
      io.disconnect()
    }
  }, [kind])
  return (
    <div className="object">
      <div className="objectBar">
        <span>{labels[kind]}　/　3D</span>
        <a href={url("/views/" + kind + ".glb")} download>
          GLB 저장 ↓
        </a>
      </div>
      <div
        className="objectScene"
        ref={div}
        data-kind={kind}
        role="img"
        aria-label={labels[kind] + "의 회전 가능한 모형"}
      >
        {state !== "ready" && (
          <img
            src={view(
              kind === "rod"
                ? mode === "시험대"
                  ? "rod-test"
                  : mode === "한 코일"
                    ? "rod-pack"
                    : mode === "바닥"
                      ? "rod-bare"
                      : mode === "액면"
                        ? "rod-silver"
                        : "rod-front"
                : preview[kind],
            )}
            alt=""
          />
        )}
      </div>
      <div className="objectBar">
        <span role="status">
          {state === "fallback"
            ? "3D 사용이 어려운 환경입니다. 정지 화면과 GLB 파일로 보세요."
            : state === "ready"
              ? "끌어서 회전"
              : "3D 모델 준비 중"}
        </span>
        {state === "ready" && (
          <div className="zoom">
            {names.map((n, i) => (
              <button
                type="button"
                key={n}
                onClick={() => {
                  change(i)
                  api.current?.home(i)
                }}
              >
                {n}
              </button>
            ))}
            <button aria-label="축소" onClick={() => api.current?.zoom(1.24)}>
              −
            </button>
            <button aria-label="확대" onClick={() => api.current?.zoom(0.81)}>
              ＋
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
