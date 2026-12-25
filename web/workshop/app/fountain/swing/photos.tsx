"use client"
import { useEffect, useRef, useState } from "react"
import { Range, Figures } from "../../ui"
import { view, number as n, signed } from "../../paths"
import { read, readDetailed, detailedLimit } from "../photo"
import { detect, compare, verdict } from "./read"

type Shot = { pic: ImageData; marks: ReturnType<typeof detect> }
const originalLabels = ["통전 직전", "표시등이 꺼지는 순간"]
const originalExamples = [
  ["swing-side-0", "swing-side-384"],
  ["swing-mirror-0", "swing-mirror--384"],
]
const mm = (q: number) => n(q, 3) + " mm"

const sideExamples = [
  ["lateral-track-0", "lateral-track-85"],
  ["lateral-track-0", "lateral-track--85"],
]
function Display({
  shot,
  index,
  preset,
  labels,
  exampleNames,
}: {
  shot: Shot | null
  index: number
  preset: number
  labels: string[]
  exampleNames: string[][]
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!shot || !ref.current) return
    const { pic, marks } = shot
    const c = ref.current
    c.width = pic.width
    c.height = pic.height
    const pen = c.getContext("2d")!
    pen.putImageData(pic, 0, 0)
    if (!marks) return
    const y = pic.height / 2
    pen.lineWidth = pic.width * 0.002
    for (const x of [marks.left, marks.mark, marks.right]) {
      pen.strokeStyle = x === marks.mark ? "#ff8a47" : "#30dbc2"
      pen.beginPath()
      pen.moveTo(x, y - pic.width * 0.055)
      pen.lineTo(x, y + pic.width * 0.055)
      pen.stroke()
    }
  }, [shot])
  const q = shot?.marks
  return (
    <figure className="plate">
      {shot ? (
        <canvas ref={ref} aria-label={labels[index] + "과 검출한 검은 선의 중심"} />
      ) : (
        <img
          src={view(exampleNames[Math.max(preset, 0)][index])}
          alt={labels[index] + "의 기준 장면"}
          loading="lazy"
        />
      )}
      <figcaption>
        {shot ? labels[index] : "기준 장면 · " + labels[index]}{" "}
        {shot &&
          (q
            ? "　" + n(q.span, 1) + " px 간격 · 중심 " + signed(q.mm, 3) + " mm"
            : "　검은 선 세 개를 확인하세요.")}
      </figcaption>
    </figure>
  )
}

export function Photos({ lateral = false }: { lateral?: boolean } = {}) {
  const labels = lateral ? ["점등 직전", "점등 시작 0.50초 뒤"] : originalLabels
  const exampleNames = lateral ? sideExamples : originalExamples
  const gauge = lateral ? 10 : 40
  const [pair, show] = useState<(Shot | null)[]>([null, null])
  const [preset, select] = useState(0)
  const [pixels, limit] = useState(0.5)
  const [margin, setMargin] = useState(lateral ? 0.025 : 0.04)
  const [loading, busy] = useState(false)
  const [error, fail] = useState("")
  const run = useRef(0)
  async function open(i: number, file?: File) {
    const id = ++run.current
    const example = !file
    const fresh = example || preset >= 0
    const next = fresh ? [null, null] : [...pair]
    next[i] = null
    show([...next])
    select(example ? i : -1)
    fail("")
    busy(true)
    try {
      if (file && file.size > 24e6) {
        fail("한 장에 24 MB 이하의 파일을 사용하세요.")
        return
      }
      const inputs = file ? [file] : exampleNames[i]
      const list = await Promise.all(inputs.map(lateral ? readDetailed : read))
      if (run.current !== id) return
      list.forEach((pic, j) => {
        next[example ? j : i] = { pic, marks: detect(pic, gauge) }
      })
      show(next)
    } catch {
      if (run.current === id) fail("사진을 열 수 없습니다. JPEG, PNG 또는 WebP로 다시 저장하세요.")
    } finally {
      if (run.current === id) busy(false)
    }
  }
  const [a, b] = pair
  const same = a && b && a.pic.width === b.pic.width && a.pic.height === b.pic.height
  const result = same && a.marks && b.marks ? compare(a.marks, b.marks, pixels, gauge) : null
  const total =
    result && a?.marks && b?.marks
      ? result.uncertainty + a.marks.scatter + b.marks.scatter + (preset < 0 ? margin : 0)
      : 0
  const issue =
    error ||
    (loading
      ? "파일을 읽고 있습니다."
      : a && b && !same
        ? "두 사진을 같은 크기로 자르세요."
        : pair.some((p) => p && !p.marks)
          ? "사진 가운데에 검은 세로선 세 개가 모두 선명하게 보이도록 자르세요."
          : result && !result.stable
            ? "배율이 바뀌었거나 선의 위치가 불안정합니다. 다시 촬영하세요."
            : "")
  return (
    <div className="swPhoto">
      <div className="row">
        {(lateral ? ["오른쪽 85 µm", "왼쪽 85 µm"] : ["왼쪽 기준 장면", "오른쪽 기준 장면"]).map(
          (label, i) => (
            <button key={label} disabled={loading} className="btn quiet" onClick={() => void open(i)}>
              {label}
            </button>
          ),
        )}
        <button
          className="btn quiet"
          onClick={() => {
            run.current++
            show([null, null])
            select(-1)
            fail("")
            busy(false)
          }}
        >
          사진 지우기
        </button>
      </div>
      <div className="pair">
        {labels.map((label, i) => (
          <div key={label} className="stack">
            {preset < 0 && !pair[i] ? (
              <div className="swEmpty">{label}의 사진을 선택하세요</div>
            ) : (
              <Display
                index={i}
                shot={pair[i]}
                preset={preset}
                labels={labels}
                exampleNames={exampleNames}
              />
            )}
            <label className="swUpload">
              {label}
              <input
                type="file"
                disabled={loading}
                accept="image/jpeg,image/png,image/webp"
                aria-label={label + " 사진 선택"}
                onChange={(e) => {
                  const file = e.currentTarget.files?.[0]
                  e.currentTarget.value = ""
                  if (file) void open(i, file)
                }}
              />
            </label>
          </div>
        ))}
      </div>
      <div className="pair space">
        <div className="stack">
          <Range
            label="선 중심 하나의 오차"
            min={0.25}
            max={3}
            step={0.25}
            value={pixels}
            onChange={limit}
            display={n(pixels, 2) + " px"}
          />
          {preset < 0 && (
            <Range
              label="시점과 그 밖의 오차 합"
              min={0}
              max={0.5}
              step={0.005}
              value={margin}
              onChange={setMargin}
              display={mm(margin)}
            />
          )}
          <p className="small">
            한 장에 24 MB 이하, JPEG·PNG·WebP. 사진은 이 브라우저 안에서만 읽습니다. 긴 변이{" "}
            {n(lateral ? detailedLimit : 1700, 0)} px보다 크면 줄인 뒤 계산합니다. 주황선은 고리, 청록선 두
            개는 {gauge} mm 떨어진 고정 표식입니다.
          </p>
        </div>
        <div className="stack" aria-live="polite">
          {issue ? (
            <p className="note">{issue}</p>
          ) : result ? (
            <>
              <h3>
                {preset < 0
                  ? "선택한 두 사진"
                  : (preset === 0 ? "고리를 오른쪽으로" : "고리를 왼쪽으로") +
                    (lateral ? " 0.085 mm" : " 0.384 mm") +
                    " 옮긴 기준 장면"}
              </h3>
              <Figures
                items={[
                  ["판독한 이동", signed(result.delta, 3) + " mm"],
                  ["가정한 오차 합", "±" + mm(total)],
                ]}
              />
              <p>
                {Math.abs(result.delta) > total
                  ? (result.delta > 0 ? "오른쪽으로" : "왼쪽으로") + " 움직인 차이가 오차 합보다 큽니다."
                  : "오차 범위에 0이 포함됩니다. 방향을 판정할 수 없습니다."}{" "}
                {preset < 0
                  ? "사진 한 쌍으로 원인을 알 수 없습니다. 고리의 연결을 끊은 대조군과 비교하세요."
                  : "3D 장면에 지정한 이동을 읽는 시험입니다. 실제 고리의 측정값으로 기록하지 마세요."}
              </p>
            </>
          ) : (
            <p className="note">
              {preset < 0
                ? "위 두 칸에 같은 시험의 시작과 끝 사진을 한 장씩 넣으세요."
                : "기준 장면 버튼으로 판독부터 시험해 보세요. 준비한 사진이 있으면 위 파일 선택 칸 두 곳을 사용하세요."}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export function Log() {
  const [lines, change] = useState("")
  const [error, limit] = useState(0.15)
  const result = verdict(lines, error)
  return (
    <div className="pair">
      <div className="stack">
        <h3>한 줄에 이동량 다섯 개</h3>
        <p>
          왼쪽 닫음, 왼쪽 열림, 오른쪽 닫음, 오른쪽 열림, 전원 끔 순입니다. 오른쪽으로 움직이면 양수, 왼쪽은
          음수입니다. 단위는 mm입니다.
        </p>
        <textarea
          className="swEntries"
          aria-label="기록한 이동량 5열"
          rows={5}
          value={lines}
          placeholder="다섯 값을 공백이나 쉼표로 구분하세요"
          onChange={(e) => change(e.currentTarget.value)}
          spellCheck={false}
        />
        <Range
          label="한 쌍의 오차 상한"
          min={0.01}
          max={1}
          step={0.005}
          value={error}
          onChange={limit}
          display={"±" + mm(error)}
        />
        <p className="small">
          가장 불확실한 쌍을 기준으로 올림해 입력하세요. 1 mm보다 크면 먼저 촬영 조건을 바꾸세요. 이
          페이지를 닫기 전에 기록지에 옮겨 적으세요.
        </p>
      </div>
      <div className="stack" aria-live="polite">
        <h3>
          {result
            ? result.ok
              ? "모든 묶음에서 방향이 뒤집혔습니다"
              : result.trials.length < 3
                ? "세 묶음 이상 필요합니다"
                : "양쪽 모두 선명하다고 보기 어렵습니다"
            : "방향과 반복성을 따로 봅니다"}
        </h3>
        {result ? (
          <>
            <p>
              좌우 차의 절반을 평균하면 {signed(result.average, 3)} mm입니다.{" "}
              {result.ok
                ? "유도 반발과 일치하는 방향입니다. 힘의 크기도 맞는지 계산과 비교하세요."
                : "실이 꼬이거나 기준점이 흔들리지 않았는지 확인하세요."}
            </p>
            <div className="gridtable">
              <table className="narrow">
                <thead>
                  <tr>
                    <th>회</th>
                    <th>왼쪽 차</th>
                    <th>오른쪽 차</th>
                    <th>문턱</th>
                    <th>양쪽</th>
                  </tr>
                </thead>
                <tbody>
                  {result.trials.map((q, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>{signed(q.left, 3)}</td>
                      <td>{signed(q.right, 3)}</td>
                      <td>{n(q.residual + 2 * error, 3)}</td>
                      <td>{q.keep ? "일치" : "보류"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : lines.trim() ? (
          <p>매 줄에 −4.8에서 +4.8 사이 숫자 다섯 개만 입력하세요. 음수에는 키보드의 - 를 씁니다.</p>
        ) : null}
        <p>
          같은 쪽에서 고리가 닫혔을 때의 값에서 열렸을 때의 값을 뺍니다. 고리를 열거나 전원을 끈 세 조건에서
          가장 큰 절댓값에 오차 상한 두 배를 더해 문턱으로 삼습니다.
        </p>
        <p>
          왼쪽 차는 양수, 오른쪽 차는 음수여야 하며 양쪽 크기가 모두 문턱을 넘어야 합니다. 세 묶음 이상에서
          매번 성립해야 통과시키는 실험 기준입니다. 신뢰수준을 보장하는 통계 검정은 아닙니다.
        </p>
      </div>
    </div>
  )
}
