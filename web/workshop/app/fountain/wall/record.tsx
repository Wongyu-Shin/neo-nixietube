"use client"
import { useRef, useEffect, useState } from "react"
import { Figures, Range } from "../../ui"
import { number as n, signed, view } from "../../paths"
import { read } from "../photo"
import { inspect, subtract, type Level } from "./read"

type Frame = { image: ImageData; line: Level | null }
const trials = [
  ["물 높이 +1.060 mm", "1060"],
  ["물 높이 +0.081 mm", "81"],
  ["카메라만 +0.420 mm", "-420"],
]
const steps = ["첫 사진", "둘째 사진"]
const sample = (suffix: string) => "scope-eye-" + suffix
const quantity = (value: number) => signed(value, 3) + " mm"

function ImageBox({
  data,
  index,
  ready,
  origin,
}: {
  data: Frame | null
  index: number
  ready: boolean
  origin: number
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  const line = data?.line
  useEffect(() => {
    if (!ref.current || !data) return
    const { image, line } = data
    const w = image.width,
      h = image.height
    const canvas = ref.current
    canvas.width = w
    canvas.height = h
    const p = canvas.getContext("2d")!
    p.putImageData(image, 0, 0)
    if (!line) return
    const { x, y, top, bottom } = line
    p.lineWidth = w * 0.0047
    const rule = (x1: number, y1: number, x2: number, y2: number, color: string) => {
      p.strokeStyle = color
      p.beginPath()
      p.moveTo(x1, y1)
      p.lineTo(x2, y2)
      p.stroke()
    }
    for (const mark of [top, bottom])
      rule(
        0.59 * w,
        mark - (line.reference - 0.59 * w) * line.slope,
        0.79 * w,
        mark + (0.79 * w - line.reference) * line.slope,
        "#5ce5d8",
      )
    rule(x - w * 0.079, y, x + w * 0.073, y, "#ff8246")
    rule(x, y - w * 0.03, x, y + w * 0.03, "#ff8246")
  }, [data])
  const label = steps[index]
  return (
    <figure className="plate wallPhoto">
      {data ? (
        <canvas ref={ref} aria-label={label + (line ? " 눈금과 검출된 경계" : " 원본")} />
      ) : origin >= 0 ? (
        <img
          loading="lazy"
          src={view(sample(index ? trials[origin][1] : "0"))}
          alt={label + "에서 왼쪽에 세로 반사와 오른쪽에 눈금 두 줄"}
        />
      ) : (
        <div className="wallBlank">{ready ? "읽는 중" : label + "을 선택하세요"}</div>
      )}
      <figcaption>
        {label}　
        {line
          ? n(line.pixels, 1) + " px/mm　·　높이 " + quantity(line.level)
          : data
            ? "경계 또는 눈금이 불분명합니다."
            : ""}
      </figcaption>
    </figure>
  )
}

export function Record() {
  const [photos, update] = useState<(Frame | null)[]>([null, null])
  const [origin, pick] = useState(0)
  const [slack, vary] = useState(0.04)
  const [error, fail] = useState("")
  const [waiting, busy] = useState(false)
  const job = useRef(0)
  async function show(index: number, file?: File) {
    const token = ++job.current
    fail("")
    busy(true)
    const demo = !file
    const next: (Frame | null)[] = demo || origin >= 0 ? [null, null] : [...photos]
    if (file) next[index] = null
    update(next.slice())
    pick(demo ? index : -1)
    try {
      if (file && file.size > 24e6) {
        fail("한 장에 24 MB 이하의 사진을 고르세요.")
        return
      }
      const images = await Promise.all((file ? [file] : [sample("0"), sample(trials[index][1])]).map(read))
      if (token !== job.current) return
      images.forEach((image, j) => {
        next[demo ? j : index] = { image, line: inspect(image) }
      })
      update(next)
    } catch {
      if (token === job.current) fail("사진을 열지 못했습니다. JPEG, PNG 또는 WebP로 다시 저장해 보세요.")
    } finally {
      if (token === job.current) busy(false)
    }
  }
  function clear() {
    ++job.current
    pick(-1)
    fail("")
    busy(false)
    update([null, null])
  }
  const a = photos[0]?.line,
    b = photos[1]?.line
  const change = a && b ? subtract(a, b, slack) : null
  const trouble = photos.some((t) => t && !t.line)
  return (
    <>
      <div className="row wallActions">
        {trials.map(([label], i) => (
          <button
            type="button"
            key={i}
            className={"btn" + (i === origin ? "" : " quiet")}
            aria-pressed={origin === i}
            onClick={() => show(i)}
          >
            {label}
          </button>
        ))}
        <button type="button" className="btn quiet" onClick={clear}>
          사진 비우기
        </button>
      </div>
      <div className="pair">
        {steps.map((text, i) => (
          <div key={i} className="stack">
            <ImageBox data={photos[i]} index={i} origin={origin} ready={waiting} />
            <label className="wallFile">
              {text} 선택
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                aria-label={text + " 선택"}
                disabled={waiting}
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0]
                  e.currentTarget.value = ""
                  if (file) void show(i, file)
                }}
              />
            </label>
          </div>
        ))}
      </div>
      <div className="pair space">
        <div className="stack">
          <h3>사진 두 장의 기준을 맞춥니다</h3>
          <p>
            청록선 두 개의 중간을 높이 0으로 둡니다. 주황색 십자가는 위는 밝고 아래는 어두워지는 지점입니다.
            반복해서 움직여도 줄 전체가 밝으면 유리 바깥면의 반사일 수 있습니다.
          </p>
          <Range
            label="사진마다 추가로 허용할 오차"
            min={0}
            max={0.3}
            step={0.005}
            value={slack}
            onChange={vary}
            display={"±" + n(slack, 3) + " mm"}
          />
          <p className="small">
            처음 ±0.04 mm는 판독을 시험할 때 넣은 가정입니다. 실물에서는 물을 그대로 두고 여러 번 촬영한 뒤
            기준 위치에서 가장 크게 벗어난 값과 눈금 오차를 반영하세요.
          </p>
          <p className="small">
            사진은 브라우저 안에서만 읽습니다. 긴 변이 1,700 px를 넘으면 줄입니다. 한 장은 최대 2,400만
            바이트, 5천만 화소까지 읽습니다. 예시와 내 사진은 섞어 쓰지 않습니다.
          </p>
        </div>
        <div className="stack wallResult" aria-live="polite" aria-busy={waiting}>
          <h3>{origin >= 0 ? "계산 장면 판독" : "선택한 사진 판독"}</h3>
          {error ? (
            <p>{error}</p>
          ) : waiting ? (
            <p>눈금과 반사 띠를 읽고 있습니다.</p>
          ) : change && a && b ? (
            <>
              <strong>{quantity(change.delta)}</strong>
              <p>
                {change.lo <= 0 && change.hi >= 0
                  ? "정지 상태와 구별하기 어렵습니다."
                  : change.lo > 0
                    ? "가정한 오차 범위에서 경계가 위로 이동했습니다."
                    : "가정한 오차 범위에서 경계가 아래로 이동했습니다."}
              </p>
              <Figures
                items={[
                  ["범위 아래", quantity(change.lo)],
                  ["범위 위", quantity(change.hi)],
                  ["첫 사진 폭", a.columns + "열"],
                  ["둘째 사진 폭", b.columns + "열"],
                ]}
              />
              <p>
                같은 세로줄들의 밝기가 25~75%로 바뀌는 구간 전체와 각 사진 반 픽셀, 지정한 오차를 양쪽에
                반영했습니다. 이 값은 통계적인 신뢰구간이나 기기의 정밀도 보증치가 아닙니다.
              </p>
            </>
          ) : trouble ? (
            <p>
              가로세로가 비슷한 모양으로 잘라 주세요. 오른쪽 ⅓ 지점에 검은 가로선 두 개, 왼쪽 ⅓에 밝다가
              끊기는 줄 하나가 필요합니다. 번짐, 강한 반사, 중복 경계, 잘린 눈금이 없는지 확인하세요.
            </p>
          ) : a && b ? (
            <p>
              두 사진의 크기나 기울기, 판독 위치가 다릅니다. 카메라와 눈금판을 고정하고 같은 영역을 잘라
              주세요.
            </p>
          ) : (
            <p>
              위의 예시 하나를 누르거나, 같은 원통에서 찍은 사진 두 장을 선택하세요. 사진에 표시된 검출
              위치가 의도한 선인지 먼저 확인합니다.
            </p>
          )}
        </div>
      </div>
    </>
  )
}
