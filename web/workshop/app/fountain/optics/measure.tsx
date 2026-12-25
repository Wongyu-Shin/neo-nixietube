"use client"
import { useState, useRef, useEffect } from "react"
import { read } from "../photo"
import { sample, type XY } from "./sample"
import { Choices, Figures, Range } from "../../ui"
import { number as n, signed, url, view } from "../../paths"
import data from "../../data/optics.json"

export function Screen() {
  const [pictures, set] = useState<ImageData[] | null>(null)
  const [marks, select] = useState<XY[]>([]),
    [state, choose] = useState(1)
  const [floor, adjust] = useState(0.003)
  const [message, fail] = useState(""),
    [example, preset] = useState(false),
    [pending, wait] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null),
    input = useRef<HTMLInputElement>(null)
  const result =
    pictures && marks.length === 2
      ? [1, 2].map((i) => sample(pictures[0], pictures[i], marks[0], marks[1], floor))
      : null
  const active = result && state ? result[state - 1] : null
  const center = active?.center
  const frame = pictures?.[state]
  function setDefault() {
    select([
      [72, 36],
      [172, 636],
    ])
  }
  async function load(files?: FileList) {
    if (files && (files.length !== 3 || Array.from(files).some((f) => f.size > 24e6))) {
      fail("어두운 사진, A, B를 24 MB 이내 파일 세 장으로 함께 선택하세요.")
      return
    }
    const list = files
      ? Array.from(files).sort((a, b) => a.name.localeCompare(b.name, "ko", { numeric: true }))
      : [0, 1, 2].map((i) => url("/views/read-" + i + ".png"))
    wait(true)
    fail("")
    set(null)
    select([])
    choose(1)
    preset(!files)
    adjust(0.003)
    try {
      const images = await Promise.all(list.map(read))
      if (images.some((p) => p.width !== images[0].width || p.height !== images[0].height)) {
        fail("세 장의 사진 크기와 방향을 같게 맞춰 주세요.")
        return
      }
      set(images)
      if (!files) setDefault()
    } catch {
      fail("사진을 읽을 수 없습니다. JPEG, PNG 또는 WebP로 저장하세요.")
    } finally {
      wait(false)
    }
  }
  useEffect(() => {
    const g = canvas.current?.getContext("2d")
    if (!g || !frame) return
    g.putImageData(frame, 0, 0)
    const r = Math.max(2, frame.height / 160)
    g.lineWidth = r * 0.65
    for (const [x, y] of marks) {
      g.beginPath()
      g.arc(x, y, r * 1.7, 0, Math.PI * 2)
      g.strokeStyle = "#fff177"
      g.stroke()
    }
    if (marks.length !== 2) return
    const [[x, y], [u, v]] = marks
    g.strokeStyle = "#83ecfc"
    g.strokeRect(x, y, u - x, v - y)
    if (center === undefined) return
    const z = v - (center * (v - y)) / 60
    g.fillStyle = "#fff177"
    g.fillRect(x - r * 3, z - r / 3, u - x + r * 6, r * 0.66)
  }, [marks, frame, center])
  return (
    <div className="board">
      <div className="stage pad">
        {pictures && frame ? (
          <>
            <Choices
              items={[0, 1, 2]}
              value={state}
              onChange={choose}
              format={(i) => ["불 꺼짐", "A", "B"][i]}
              label="측정할 사진"
            />
            <canvas
              ref={canvas}
              width={frame.width}
              height={frame.height}
              className="screenSample"
              aria-label="화면의 왼쪽 위와 오른쪽 아래를 지정하는 사진"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                const p: XY = [
                  ((e.clientX - r.left) * frame.width) / r.width,
                  ((e.clientY - r.top) * frame.height) / r.height,
                ]
                select(marks.length === 1 ? [...marks, p] : [p])
              }}
            />
            <p className="small">
              {!marks.length
                ? "눈금은 빼고 화면의 왼쪽 위를 찍으세요."
                : marks.length === 1
                  ? "같은 화면의 오른쪽 아래를 찍으세요."
                  : "하늘색이 측정 범위입니다. 노란 선은 밝기 중심입니다. 다시 누르면 첫 점부터 바꿉니다."}
            </p>
            <div className="row">
              <button type="button" className="btn quiet" onClick={() => select([])}>
                범위 지우기
              </button>
              {example && (
                <button type="button" className="btn quiet" onClick={setDefault}>
                  예제 범위 복원
                </button>
              )}
            </div>
          </>
        ) : (
          <img
            className="demoOpt"
            src={view("paper-view-1")}
            alt="아래쪽에 반사광이 모인 B로 놓은 종이 시험대"
          />
        )}
      </div>
      <div className="pad">
        <h3>
          {!pictures
            ? "같은 화면을 세 번 찍습니다"
            : example
              ? "광선 계산으로 만든 기준 이미지"
              : "내 사진의 밝기 중심"}
        </h3>
        <p>
          카메라를 앞에 고정하고 노출과 초점을 잠급니다. 화면이 똑바로 보이게 자릅니다. 조명을 끈 사진, A,
          B를 순서대로 0, 1, 2로 이름 붙이고 함께 선택하세요.
        </p>
        <input
          hidden
          type="file"
          multiple
          ref={input}
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            if (e.currentTarget.files?.length) void load(e.currentTarget.files)
            e.currentTarget.value = ""
          }}
        />
        <div className="row">
          <button type="button" className="btn" disabled={pending} onClick={() => input.current?.click()}>
            사진 세 장 선택
          </button>
          <button type="button" className="btn quiet" disabled={pending} onClick={() => void load()}>
            계산 예제 불러오기
          </button>
        </div>
        {message && <p role="alert">{message}</p>}
        {pictures && (
          <Range
            label="무시할 밝기 차이"
            min={0}
            max={0.04}
            step={0.001}
            value={floor}
            onChange={adjust}
            display={n(floor * 100, 1) + "%"}
          />
        )}
        {result && (
          <div aria-live="polite" className="stack">
            {result.map((s, i) =>
              s.center === undefined ? (
                <p role="alert" key={i}>
                  {i ? "B" : "A"}　{s.error}
                </p>
              ) : (
                <div key={i}>
                  <h4>
                    {i ? "B" : "A"}　아래에서 {n(s.center, 2)} mm
                  </h4>
                  <p className="small">
                    예상과{" "}
                    {Math.abs(s.center - (data.dry[i][4] - 27)) < 0.005
                      ? "0.01 mm 미만"
                      : signed(s.center - (data.dry[i][4] - 27), 2) + " mm"}{" "}
                    차이 · 가운데 80%는 {n(s.p10)}~{n(s.p90)} mm입니다.
                  </p>
                  {s.clip > 0 && (
                    <p className="note">포화된 픽셀이 {n(s.clip, 2)}%입니다. 노출을 낮춰 다시 찍으세요.</p>
                  )}
                  {s.negative > 0.12 && (
                    <p className="note">
                      불을 켠 사진에서 더 어두워진 곳이 많습니다. 주변광과 위치가 달라졌는지 확인하세요.
                    </p>
                  )}
                </div>
              ),
            )}
            {result[0].center !== undefined && result[1].center !== undefined && (
              <Figures
                items={[
                  ["A와 B의 차이", n(result[0].center - result[1].center, 2) + " mm"],
                  ["사진 한 줄의 높이", n(result[0].mm, 2) + " mm"],
                ]}
              />
            )}
          </div>
        )}
        <small>
          사진은 이 브라우저에서만 처리합니다. 긴 변을 최대 1,700픽셀로 줄이고 sRGB를 선형 밝기로 바꿔 불을
          끈 장면을 뺍니다. 기준값보다 큰 차이만 가중치로 씁니다. 화면 높이는 60 mm입니다. 휴대전화의 자동
          보정과 원근은 따로 확인해야 합니다.
        </small>
      </div>
    </div>
  )
}
