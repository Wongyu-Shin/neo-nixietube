"use client"
import { useRef, useState, useEffect } from "react"
import { locate, align, coupon } from "../../scan"
import { Choices, Digits, Figures } from "../../ui"
import { view, number, signed } from "../../paths"
import stock from "../../data/wire.json"
import Link from "next/link"
type Sample = "정위치" | "이동" | "휨" | "그림자" | "내 사진"
type Result = { wire?: ReturnType<typeof align>; angle?: number; scale: number; dot: number }
function plot(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement,
  fold: boolean,
  digit: number,
  overlay: boolean,
): Result {
  const factor = Math.min(1, 1680 / Math.max(img.naturalWidth, img.naturalHeight))
  const w = (canvas.width = Math.max(1, Math.round(img.naturalWidth * factor))),
    h = (canvas.height = Math.max(1, Math.round(img.naturalHeight * factor)))
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0, w, h)
  const frame = locate(ctx.getImageData(0, 0, w, h)),
    map = frame.project
  const size = frame.scale
  function line(line: number[][], c: string, weight: number, dash = false) {
    if (!overlay) return
    ctx.lineWidth = weight * size
    ctx.strokeStyle = c
    ctx.lineJoin = "round"
    ctx.lineCap = "round"
    ctx.setLineDash(dash ? [size * 0.72, size * 0.53] : [])
    ctx.beginPath()
    for (const [x, y] of line) ctx.lineTo(...map(x, y))
    ctx.stroke()
  }
  function dot(x: number, y: number, r: number, c: string) {
    if (!overlay) return
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.arc(...map(x, y), r * size, 0, Math.PI * 2)
    ctx.fill()
  }
  if (overlay) {
    for (const x of [-36, 36]) for (const y of [-42, 42]) dot(x, y, 0.63, "#56eddf")
    dot(-23, 42, 0.55, "#56eddf")
  }
  const base = { scale: size, dot: frame.dot }
  if (fold) {
    const q = coupon(frame)
    for (const arm of q.lines) line(arm, "#00ebee", 0.27)
    return { ...base, angle: q.open }
  }
  const target = stock.rows[digit].points
  const fit = align(frame, target)
  line(target, "#ff5026", 0.23, true)
  line(fit.fitted, "#0acfff", 0.19)
  for (const { found, pt, shift } of fit.readings)
    if (found && Math.abs(shift) >= 0.28) dot(pt[0], pt[1], 0.24, "#7c139d")
  return { ...base, wire: fit }
}

export function Camera() {
  const [kind, choose] = useState("직각 시험편"),
    [digit, pick] = useState(5)
  const [source, select] = useState<Sample>("정위치")
  const [url, setUrl] = useState("")
  const [nominal, setCup] = useState(4)
  const [result, set] = useState<Result>()
  const [warning, warn] = useState(""),
    [overlay, change] = useState(true)
  const canvas = useRef<HTMLCanvasElement>(null)
  const folded = kind === "직각 시험편"
  const manual = source === "내 사진"
  const id = folded
    ? "coupon-" + (nominal + 10)
    : source === "이동"
      ? "shift-5"
      : source === "휨"
        ? "bent-4"
        : source === "그림자"
          ? "strong-3"
          : "zero-" + digit
  const src = manual ? url : view("scan-" + id)
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url)
    },
    [url],
  )
  useEffect(() => {
    let active = true
    set(undefined)
    warn("")
    const c = canvas.current!
    c.width = 1
    c.height = 1
    if (!src) return
    const img = new Image()
    img.onload = () => {
      if (!active) return
      try {
        set(plot(img, c, folded, digit, overlay))
      } catch (err) {
        warn(err instanceof Error ? err.message : "이미지를 읽을 수 없습니다.")
      }
    }
    img.onerror = () => {
      if (active) warn("사진을 열지 못했습니다. JPEG나 PNG 파일로 다시 시도하세요.")
    }
    img.src = src
    return () => {
      active = false
    }
  }, [src, folded, digit, overlay])
  const [gain, z] = useState(1)
  const a = result?.angle,
    b = result?.wire
  const usable = a !== undefined && a >= -0.6 && a <= 8.25
  return (
    <div className="board">
      <div className="stage" style={{ overflow: "hidden" }}>
        <div style={{ display: "grid", placeItems: "center", aspectRatio: ".91", overflow: "hidden" }}>
          <canvas
            ref={canvas}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "contain",
              gridArea: "1/1",
              minHeight: 0,
              transform: "scale(" + gain + ")",
            }}
            role="img"
            aria-label="촬영지와 검사선"
          />
          {!src && <p style={{ gridArea: "1/1", alignSelf: "center" }}>검사할 사진 한 장을 열어 주세요.</p>}
        </div>
        <div className="pad">
          <div className="row">
            <button onClick={() => change(!overlay)} className="btn quiet">
              {overlay ? "표시 끄기" : "표시 켜기"}
            </button>
            <Choices
              label="검사 확대"
              items={[1, 1.5, 2.5]}
              value={gain}
              onChange={z}
              format={(v) => v + "배"}
            />
          </div>
          <small>
            {folded
              ? "하늘색은 검출한 두 직선입니다."
              : "주황 점선은 도안, 하늘색은 옮겨 맞춘 도안입니다. 보라색으로 표시한 지점은 맞춘 뒤에도 0.28 mm 이상 벗어났습니다."}
          </small>
        </div>
      </div>
      <div className="pad">
        <Choices
          label="사진 종류"
          items={["직각 시험편", "종이용 숫자"]}
          value={kind}
          onChange={(k) => {
            choose(k)
            if (!manual) select("정위치")
            z(1)
          }}
        />
        <Choices
          label="검사 사진"
          items={
            folded ? (["정위치", "내 사진"] as Sample[]) : ["정위치", "이동", "휨", "그림자", "내 사진"]
          }
          value={source}
          format={(x) => (x === "정위치" ? "기준 예시" : x)}
          onChange={(s) => {
            select(s)
            if (s === "이동") pick(5)
            if (s === "휨") pick(4)
            if (s === "그림자") pick(3)
          }}
        />
        {manual && (
          <label className="upload">
            이 기기에서 열기
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) setUrl(URL.createObjectURL(file))
              }}
            />
            <small>사진은 서버로 보내지 않습니다. 한 칸에 네모 네 개와 작은 원 하나가 보여야 합니다.</small>
          </label>
        )}
        {folded && !manual && (
          <Choices
            label="알려진 시험편 각도"
            value={nominal}
            items={[0, 4, 8]}
            format={(v) => v + "°"}
            onChange={setCup}
          />
        )}
        {!folded && (
          <Digits
            value={digit}
            onChange={(v) => {
              pick(v)
              if (!manual) select("정위치")
            }}
            label="검사할 숫자"
          />
        )}
        {warning && (
          <div role="alert" className="note">
            {warning}
          </div>
        )}
        {a !== undefined && (
          <>
            <Figures
              items={[
                ["펴진 각도", signed(a) + "°"],
                ["놓은 뒤 안쪽 각", number(90 + a) + "°"],
              ]}
            />
            {!manual && (
              <p>
                입력은 {nominal}° 벌어지게 만든 시험 장면입니다. 읽은 각도와의 차이는 {signed(a - nominal)}
                °입니다.
              </p>
            )}
            {usable ? (
              <Link
                className="btn"
                href={"/nixie/bend/?spring=" + Math.max(0, Math.round(a * 2) / 2) + "#bend"}
              >
                복원각 {number(Math.max(0, Math.round(a * 2) / 2))}°로 도안 보기
              </Link>
            ) : (
              <p className="note">보정 범위 밖입니다. 시험편을 다시 재거나 선재를 바꾸세요.</p>
            )}
          </>
        )}
        {b && (
          <>
            <Figures
              items={[
                ["오른쪽 이동", signed(b.pose.dx, 2) + " mm"],
                ["위쪽 이동", signed(b.pose.dy, 2) + " mm"],
                ["반시계 회전", signed(b.pose.angle) + "°"],
                ["맞춘 뒤 오차 95%", number(b.p95, 2) + " mm"],
              ]}
            />
            <p>
              {b.p95 >= 0.28
                ? "모양을 점검하세요. 보라색 부분이 그림자인지 실제 휜 곳인지 살펴보세요."
                : Math.hypot(b.pose.dx, b.pose.dy) > 0.28 || Math.abs(b.pose.angle) > 0.6
                  ? "카드에 고정하기 전에 표시값의 반대 방향으로 옮기고 다시 찍어 보세요."
                  : "선의 대부분이 도안 가까이 보입니다. 종이 밖으로 들린 부분은 옆에서 확인하세요."}
            </p>
            <a
              className="link"
              href={
                "data:text/csv;charset=utf-8," +
                encodeURIComponent(
                  "digit,dx_mm,dy_mm,rotation_deg,p95_mm,match_fraction,point,x_mm,y_mm,normal_error_mm\n" +
                    b.readings
                      .map((q, j) =>
                        [
                          digit,
                          b.pose.dx,
                          b.pose.dy,
                          b.pose.angle,
                          b.p95,
                          b.found,
                          j,
                          ...(q.found ? [...q.pt, q.shift] : ["", "", ""]),
                        ].join(","),
                      )
                      .join("\n"),
                )
              }
              download="wire-fit.csv"
            >
              검사 좌표 CSV ↓
            </a>
          </>
        )}
        {result && (
          <small>
            최소 {number(result.scale, 1)} 픽셀/mm · 기준 원의 위치 차이 {number(result.dot, 2)} mm. 표시한
            소수점 자릿수가 측정 정밀도를 뜻하지는 않습니다.
          </small>
        )}
      </div>
    </div>
  )
}
