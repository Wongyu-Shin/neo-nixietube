"use client"
import { useEffect, useRef, useState } from "react"
import { Digits, Range, Choices } from "../ui"
import { view } from "../paths"

const all = Array.from({ length: 10 }, (_, i) => i)
function randomDigits() {
  const list = [...all]
  for (let i = 9; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}
type Trial = { truth: number; answer: number }
export function Read() {
  const [time, setTime] = useState(750),
    [status, set] = useState("start"),
    [error, warn] = useState("")
  const [trials, add] = useState<Trial[]>([]),
    order = useRef<number[]>([]),
    [show, toggle] = useState(false)
  const [kind, select] = useState("설계 화면")
  const [images, supply] = useState<Record<number, string>>({})
  const current = order.current[trials.length] ?? 0
  const custom = kind === "내 사진"
  const urlFor = (n: number) => (custom ? images[n] : view("bank-hero-" + n))
  const loaded = useRef<HTMLImageElement[]>([])
  const shots = useRef<Record<number, string>>({})
  useEffect(
    () => () => {
      Object.values(shots.current).forEach((src) => URL.revokeObjectURL(src))
    },
    [],
  )
  useEffect(() => {
    if (status !== "flash") return
    const id = setTimeout(() => set("answer"), time)
    return () => clearTimeout(id)
  }, [status, time])
  async function start() {
    warn("")
    set("wait")
    try {
      order.current = randomDigits()
      add([])
      toggle(false)
      loaded.current = await Promise.all(
        all.map(async (i) => {
          const img = new Image()
          img.src = urlFor(i)
          await img.decode()
          return img
        }),
      )
      set("ready")
    } catch {
      warn("열지 못한 이미지가 있습니다. 파일을 확인한 뒤 다시 시도하세요.")
      set("start")
    }
  }
  function answer(n: number) {
    if (status !== "answer") return
    const next = [...trials, { truth: current, answer: n }]
    add(next)
    set(next.length === 10 ? "end" : "ready")
  }
  const correct = trials.filter((o) => o.truth === o.answer).length
  const active = ["flash", "answer", "ready"].includes(status)
  return (
    <div className="board">
      <div className="stage eyeTest" aria-live="polite">
        {status === "flash" ? (
          <img src={urlFor(current)} alt="제시된 숫자" />
        ) : status === "start" ? (
          <img src={view("bank-hero")} alt="열 겹의 선이 겹쳐 보이는 모습" />
        ) : status === "end" ? (
          <div>
            <span className="tag">읽기 결과</span>
            <h2>{correct} / 10</h2>
          </div>
        ) : (
          <strong>
            {status === "answer"
              ? "무엇을 봤나요?"
              : status === "ready"
                ? trials.length + 1 + " / 10"
                : "열 장 준비 중"}
          </strong>
        )}
      </div>
      <div className="pad">
        {!active && (
          <>
            <Choices
              label="읽기 시험 사진"
              items={["설계 화면", "내 사진"]}
              value={kind}
              onChange={(next) => {
                select(next)
                warn("")
                set("start")
              }}
            />
            {custom && (
              <label className="upload">
                0~9로 이름을 붙인 사진 열 장
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => {
                    for (const file of e.target.files || []) {
                      if (!/^\d\.\w+$/i.test(file.name)) continue
                      const n = Number(file.name[0])
                      if (shots.current[n]) URL.revokeObjectURL(shots.current[n])
                      shots.current[n] = URL.createObjectURL(file)
                    }
                    supply({ ...shots.current })
                    warn("")
                  }}
                />
                <small>
                  {Object.keys(images).length} / 10 · 예를 들어 6.jpg, 9.png처럼 저장합니다. 사진은 이
                  탭에서만 엽니다.
                </small>
              </label>
            )}
            <Range
              label="한 장을 보여줄 시간"
              min={250}
              max={2000}
              step={250}
              value={time}
              onChange={setTime}
              display={time + " ms"}
            />
            {status === "end" ? (
              <>
                <button className="btn quiet" onClick={() => toggle(!show)}>
                  {show ? "틀린 숫자 접기" : "틀린 숫자 확인"}
                </button>
                {show && (
                  <div>
                    {correct === 10
                      ? "모두 맞혔습니다."
                      : trials
                          .filter((o) => o.truth !== o.answer)
                          .map(({ truth, answer }) => (
                            <p key={truth}>
                              실제 {truth} → {answer < 0 ? "모르겠음" : answer + "로 응답"}
                            </p>
                          ))}
                  </div>
                )}
                <a
                  className="link"
                  download="recognition.csv"
                  href={
                    "data:text/csv;charset=utf-8," +
                    encodeURIComponent(
                      "image,ms,actual,answer\n" +
                        trials
                          .map((o) => [custom ? "own" : "cycles", time, o.truth, o.answer].join(","))
                          .join("\n"),
                    )
                  }
                >
                  시험 기록 CSV
                </a>
              </>
            ) : (
              <p>열 숫자가 무작위로 한 번씩 나옵니다. 화면이 사라진 뒤 읽은 숫자를 골라 보세요.</p>
            )}
            <button
              className="btn"
              disabled={status === "wait" || (custom && Object.keys(images).length !== 10)}
              onClick={start}
            >
              {status === "end" ? "다시 시험하기" : "열 장 준비하기"}
            </button>
          </>
        )}
        {status === "ready" && (
          <button className="btn" onClick={() => set("flash")}>
            한 장 보기
          </button>
        )}
        {status === "flash" && <p>화면이 바뀐 뒤 선택하세요.</p>}
        {status === "answer" && (
          <>
            <Digits label="읽은 숫자" value={-2} onChange={answer} />
            <button className="btn quiet" onClick={() => answer(-1)}>
              모르겠음
            </button>
          </>
        )}
        {active && (
          <button
            className="link"
            onClick={() => {
              set("start")
              add([])
            }}
          >
            시험 끝내기
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        <small>
          화면 표시 시간은 브라우저 타이머를 따릅니다. 조명과 거리, 사용한 사진 묶음을 같게 두고 비교하세요.
        </small>
      </div>
    </div>
  )
}
