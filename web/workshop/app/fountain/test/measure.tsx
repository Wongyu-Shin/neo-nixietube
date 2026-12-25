"use client"
import { useRef, useState, useEffect } from "react"
import { view, signed, number as n } from "../../paths"
import { Range, Figures } from "../../ui"
import { displacement } from "../physics"
import { type XY, match } from "./match"
import { read } from "../photo"
type Pair = [ImageData, ImageData]

export function Measure({ poles = false }: { poles?: boolean } = {}) {
  const samples = poles ? ["rod-eye-0", "rod-eye-650"] : ["rig-measure-0", "rig-measure-10"]
  const [pair, set] = useState<Pair | null>(null),
    [error, fail] = useState(""),
    [demo, preset] = useState(false)
  const [points, pick] = useState<XY[]>([]),
    [after, choose] = useState(false)
  const [automatic, setMatch] = useState<ReturnType<typeof match> | undefined>(undefined)
  const [tolerance, limit] = useState(2),
    [loading, busy] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null),
    file = useRef<HTMLInputElement>(null)
  const [center, start, end] = points
  const result = end && displacement(center, start, end, tolerance)
  function reset() {
    pick([])
    choose(false)
    setMatch(undefined)
  }
  async function load(files?: FileList | null) {
    if (files && (files.length !== 2 || Array.from(files).some((f) => f.size > 24e6))) {
      fail("각각 24 MB 이내의 사진 두 장을 선택하세요.")
      return
    }
    fail("")
    busy(true)
    set(null)
    reset()
    preset(!files)
    try {
      const [a, b] = await Promise.all((files ? Array.from(files) : samples).map(read))
      if (a.width !== b.width || a.height !== b.height) {
        fail("두 사진의 가로와 세로 크기를 맞춰 주세요.")
        return
      }
      set([a, b])
    } catch {
      fail("사진을 읽을 수 없습니다. JPEG, PNG 또는 WebP 두 장을 확인하세요.")
    } finally {
      busy(false)
    }
  }
  function find(c: XY, p: XY) {
    if (!pair) return
    const hit = match(pair, c, p, poles)
    setMatch(hit)
    choose(true)
    pick(hit ? [c, p, hit.result] : [c, p])
  }
  useEffect(() => {
    if (!pair || !canvas.current) return
    const frame = pair[after ? 1 : 0]
    const g = canvas.current.getContext("2d")!
    g.putImageData(frame, 0, 0)
    const unit = frame.width / 560
    const mark = (p: XY, color: string) => {
      g.lineWidth = 2 * unit
      g.strokeStyle = color
      g.beginPath()
      g.arc(...p, 9 * unit, 0, Math.PI * 2)
      g.stroke()
      g.fillStyle = color
      g.fillRect(p[0] - 1.8 * unit, p[1] - 1.8 * unit, unit * 3.6, unit * 3.6)
    }
    if (center) mark(center, "#ffffff")
    for (const [i, point] of [start, end].entries())
      if (point) {
        const color = i ? "#93eacf" : "#fff169"
        g.beginPath()
        g.moveTo(...center)
        g.lineTo(...point)
        g.lineWidth = unit * 1.3
        g.strokeStyle = color
        g.stroke()
        mark(point, color)
      }
  }, [pair, center, start, end, after])
  function point(input: XY) {
    if (!center) pick([input])
    else if (!start) find(center, input)
    else {
      pick([center, start, input])
      choose(true)
      setMatch(undefined)
    }
  }
  const instruction = !center
    ? "원형 고정부의 십자 중심을 찍으세요."
    : !start
      ? poles
        ? "아래쪽 흰 종이의 검은 점을 찍으세요."
        : "아래쪽 직사각형 표식의 중심을 찍으세요."
      : after
        ? "두 번째 장에서 표식의 중심을 확인하세요."
        : "첫 번째 장의 기준 위치입니다."
  return (
    <div className="board">
      <div className="stage pad">
        {pair ? (
          <>
            <div className="row">
              <span>
                {demo ? "기준 장면" : "내 사진"}　{after ? "② 뒤" : "① 앞"}
              </span>
              <span className="small">{instruction}</span>
            </div>
            <canvas
              className="trackView"
              aria-label="위에서 본 사진. 회전축과 고리 표식을 차례로 선택"
              ref={canvas}
              width={pair[0].width}
              height={pair[0].height}
              onClick={(e) => {
                if (start && !after) return
                const b = e.currentTarget.getBoundingClientRect()
                point([
                  ((e.clientX - b.left) * pair[0].width) / b.width,
                  ((e.clientY - b.top) * pair[0].height) / b.height,
                ])
              }}
            />
            <div className="row">
              <button className="btn quiet" onClick={reset} type="button">
                다시 찍기
              </button>
              {start && (
                <button className="btn quiet" onClick={() => choose(!after)} type="button">
                  {after ? "앞 장과 비교" : "뒤 장 보기"}
                </button>
              )}
              <button
                className="btn quiet"
                onClick={() => {
                  set([pair[1], pair[0]])
                  reset()
                  preset(false)
                }}
                type="button"
              >
                두 장 순서 바꾸기
              </button>
            </div>
          </>
        ) : (
          <img src={view(samples[0])} alt="천장에서 내려다본 고리 위의 십자 중심과 아래쪽 사각 표식" />
        )}
      </div>
      <div className="pad">
        <h3>{poles ? "첫 장과 고리가 처음 멎는 장면" : "첫 장과 0.20초 뒤의 장면"}</h3>
        <p>
          카메라를 고정하고 위에서 똑바로 내려다봅니다. 같은 영상에서 두 장을 꺼내 같은 크기로 자릅니다.{" "}
          {poles
            ? "0.25초가 지난 뒤 고리가 진행 방향을 바꾸는 순간을 앞뒤 프레임과 비교하세요."
            : "60 fps라면 12프레임 차이입니다."}
        </p>
        <input
          type="file"
          hidden
          ref={file}
          multiple
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            if (e.currentTarget.files?.length) void load(e.currentTarget.files)
            e.currentTarget.value = ""
          }}
        />
        <div className="row">
          <button type="button" disabled={loading} className="btn" onClick={() => file.current?.click()}>
            내 사진 두 장
          </button>
          <button type="button" disabled={loading} className="btn quiet" onClick={() => void load()}>
            {poles ? "6.50°" : "10°"} 기준 장면
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {demo && pair && (
          <button
            type="button"
            className="btn quiet"
            onClick={() => find([550, 550], [550, poles ? 822 : 726])}
          >
            기준점으로 자동 대조
          </button>
        )}
        <p className="small">
          첫 장에서 중심, 표식 순으로 선택합니다. 둘째 장에서 비슷한 무늬를 ±30° 안에서 찾습니다. 초록 원이
          어긋나면 둘째 장의 표식을 직접 찍어 고치세요. 사진은 이 브라우저에서 처리합니다.
        </p>
        {automatic === null && (
          <p className="note">무늬만으로 확정할 수 없습니다. 두 번째 장의 표식을 직접 지정하세요.</p>
        )}
        {result && (
          <>
            <Range
              label="한 점 선택 오차"
              min={1}
              max={6}
              value={tolerance}
              onChange={limit}
              display={tolerance + " px"}
            />
            <Figures
              items={[
                ["회전각", signed(result.value, 2) + "°"],
                ["점 선택 오차 상한", "±" + n(result.uncertainty, 2) + "°"],
                ["짧은 쪽 반지름", n(result.radius, 1) + " px"],
                ["반지름 변화", n(result.shift, 1) + " px"],
                ["무늬 일치도", automatic ? n(automatic.peak, 3) : "직접 선택"],
              ]}
            />
            <p aria-live="polite">
              {!result.stable
                ? "중심과 표식 사이의 거리가 변했습니다. 실의 흔들림, 카메라 이동이나 점 위치를 먼저 확인하세요."
                : Math.abs(result.value) <= result.uncertainty
                  ? "판독 오차 안의 변화입니다."
                  : "반시계 방향은 양수입니다. 같은 점을 다시 찍어 오차를 확인한 뒤 아래 기록에 옮기세요."}
            </p>
          </>
        )}
        {end && !result && <p>중심과 표식이 너무 가깝습니다. 확대해 다시 선택하세요.</p>}
        <small>
          오차는 표시용 사진 좌표에서 각 점을 지정할 때의 값입니다. 긴 변을 최대 1,700 px로 줄입니다. 중심과
          표식을 한 점당 e px까지 잘못 고르면 두 점 사이의 오차는 최대 2e입니다. 두 장 중 짧은 반지름을 r로
          놓고 각도 오차를 최대 2 × arcsin(2e/r)로 봅니다. 카메라 기울기, 촬영 시점 차이와 잘못 짝지은
          표식은 별도로 확인합니다.
        </small>
      </div>
    </div>
  )
}
