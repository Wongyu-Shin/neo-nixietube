"use client"
import { useState, useEffect, useRef } from "react"
import { bits, order, patterns, seq, hex, draw, scan, sketch, windowFor } from "./scan"
import { Model } from "../model"
import { Range, Choices, Figures, Notes, Part } from "../ui"
import { number, signed } from "../paths"
import "./panel.css"

const ids = Object.keys(patterns)
const bias = ["2등분", "3등분"] as const
const normal = (s: number) => (Math.abs(s) < 0.0001 ? "0" : signed(s, 0))
const rotate = ["0°", "90°", "180°", "270°"]
function save(words: number[]) {
  const tmp = URL.createObjectURL(new Blob([sketch(words)], { type: "text/plain;charset=utf-8" }))
  const a = document.createElement("a")
  a.href = tmp
  a.download = "NeoPixels.ino"
  a.click()
  setTimeout(() => URL.revokeObjectURL(tmp), 2000)
}
export function Panel() {
  const [pattern, set] = useState(() => bits(patterns["한"]))
  const [layer, choose] = useState(0),
    [turn, orient] = useState(0),
    [flip, reflect] = useState(false)
  const [row, select] = useState(3),
    [play, run] = useState(false)
  const [tab, change] = useState<(typeof bias)[number]>(bias[0])
  const [v, setV] = useState(165),
    [on, ignite] = useState(145),
    [off, extinguish] = useState(85)
  const [delay, blank] = useState(35),
    [memory, trace] = useState(18)
  const [s, edit] = useState(""),
    [invalid, error] = useState(false)
  const cells = useRef<(HTMLButtonElement | null)[]>([])
  const raw = hex(order(pattern, 0, false)),
    rows = order(pattern, turn, flip),
    portion = tab === bias[0] ? 0.5 : 1 / 3
  const fields = scan(pattern, row, portion, v)
  const residual = memory * Math.exp(-delay / 45)
  const bounds = windowFor(on, off, residual, portion)
  const lit = pattern.filter(Boolean).length
  const slot = 1e6 / 120 / 8
  const active = fields.filter((a) => a === v).length
  useEffect(() => {
    if (!play) return
    const id = window.setInterval(() => select((a) => (a + 1) % 8), 630)
    return () => clearInterval(id)
  }, [play])
  function preset(x: string) {
    set(bits(patterns[x]))
    edit("")
    error(false)
  }
  function changeRow(i: number) {
    select(i)
    run(false)
  }
  function choice(i: number) {
    const p = pattern.slice()
    p[i] = !p[i]
    set(p)
    edit("")
    error(false)
  }
  const selected = ids.find((i) => hex(patterns[i]) === raw) ?? ""
  return (
    <>
      <Part
        id="edit"
        tag="01　/　64개의 점"
        title="한 칸씩 눌러 바꿔 보세요"
        intro="위에서부터 한 줄이 1바이트입니다. 가장 왼쪽 점을 128, 맨 오른쪽을 1로 두고 켠 점의 값을 더하면 그 줄의 숫자가 됩니다."
      >
        <div className="pair">
          <div className="stack">
            <div className="dotEditor" role="group" aria-label="8행 8열 편집기">
              {seq.map((i) => (
                <button
                  type="button"
                  key={i}
                  aria-label={1 + (i >> 3) + "행 " + (1 + (i & 7)) + "열"}
                  aria-pressed={pattern[i]}
                  ref={(el) => {
                    cells.current[i] = el
                  }}
                  onClick={() => choice(i)}
                  onKeyDown={(e) => {
                    const dir = (
                      { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -8, ArrowDown: 8 } as Record<string, number>
                    )[e.key]
                    if (dir) {
                      e.preventDefault()
                      cells.current[(i + 64 + dir) % 64]?.focus()
                    }
                  }}
                >
                  <span />
                </button>
              ))}
            </div>
            <Choices label="그림 불러오기" items={ids} value={selected} onChange={preset} />
            <div>
              <b className="patternText">{raw.match(/../g)?.join(" ")}</b>
              <p className="small">왼쪽 위부터 16진수 8개 · 켠 점 {lit}개</p>
            </div>
          </div>
          <div className="stack">
            <div className="stage dotViewer">
              <Model kind="matrix" pixels={pattern} amount={layer} />
            </div>
            <Range
              label="전극 사이 벌리기"
              min={0}
              max={100}
              value={layer}
              onChange={choose}
              display={layer === 0 ? "조립" : layer + "%"}
            />
            <small>
              위쪽의 세로선과 아래쪽의 가로선 사이에 구멍이 있습니다. 주황 원은 입력한 표시 명령입니다. GLB
              파일에는 선택 가능한 64칸이 모두 들어 있습니다.
            </small>
            <Notes title="저장한 16진수 그림 넣기">
              <form
                className="dotInput"
                onSubmit={(e) => {
                  e.preventDefault()
                  const p = draw(s)
                  if (p) {
                    set(p)
                    edit("")
                  }
                  error(!p)
                }}
              >
                <label>
                  16진수 16자리
                  <input
                    value={s}
                    onChange={(e) => edit(e.target.value)}
                    placeholder="72 FA 02 73 8A 72 40 7E"
                    spellCheck={false}
                    maxLength={64}
                  />
                </label>
                <button className="btn">적용</button>
              </form>
              {invalid && (
                <p role="alert" className="note">
                  00부터 FF 사이의 두 자리 수를 8개 입력하세요.
                </p>
              )}
            </Notes>
          </div>
        </div>
      </Part>
      <Part
        id="bias"
        tag="02　/　원하는 점만 고르기"
        title="고르지 않은 칸에도 전압이 걸립니다"
        intro="아래는 방전판을 검토하기 위한 수치 실험입니다. 위쪽 편집기의 그림을 한 행씩 읽습니다. 모든 칸에 걸리는 전압은 세로선 전위에서 가로선 전위를 뺀 값입니다."
      >
        <div className="board">
          <div className="stage pad">
            <div className="row">
              <h3>
                {row + 1}행 · {active}점 선택
              </h3>
              <button type="button" className="btn" aria-pressed={play} onClick={() => run(!play)}>
                {play ? "멈춤" : "천천히 주사"}
              </button>
            </div>
            <div className="fieldGrid" aria-label="칸의 전압과 잔류 전하 영향">
              {fields.map((d, i) => {
                const wanted = d === v
                const risk = wanted ? d - residual < on : Math.abs(d) + residual >= off
                return (
                  <div
                    key={i}
                    className={
                      (wanted ? "want " : d < 0 ? "rev " : "") +
                      (risk ? "risk " : "") +
                      (i >> 3 === row ? "here" : "")
                    }
                    title={(i >> 3) + 1 + "행 " + ((i & 7) + 1) + "열 " + normal(d) + " V"}
                  >
                    {normal(d)}
                  </div>
                )
              })}
            </div>
            <div className="small legend">
              <span>주황 · 선택</span>
              <span>파랑 · 역방향</span>
              <span>빗금 · 잘못 켜지거나 꺼질 수 있음</span>
            </div>
            <Range label="선택한 행" value={row + 1} min={1} max={8} onChange={(n) => changeRow(n - 1)} />
            <small>
              한 행씩 켜는 과정을 느리게 보여 줍니다. 점이 없는 행은 전압 차를 모두 0으로 둡니다.
            </small>
          </div>
          <div className="pad">
            <Choices label="비선택 전압 나누기" items={bias} value={tab} onChange={change} />
            <Range label="선택 전압" value={v} onChange={setV} min={90} max={270} display={v + " V"} />
            <Range
              label="가장 높은 점화 문턱"
              value={on}
              onChange={ignite}
              min={120}
              max={210}
              display={on + " V"}
            />
            <Range
              label="가장 낮은 소등 문턱"
              value={off}
              onChange={extinguish}
              min={50}
              max={115}
              display={off + " V"}
            />
            <Range
              label="직전 칸에 남은 전압"
              value={memory}
              onChange={trace}
              min={0}
              max={60}
              display={memory + " V"}
            />
            <Range
              label="행 사이에 쉬는 시간"
              value={delay}
              onChange={blank}
              min={0}
              max={400}
              step={5}
              display={delay + " µs"}
            />
            <Figures
              items={[
                ["남은 영향", number(residual) + " V"],
                ["한 점의 켜짐 비율", number((100 * (1 - delay / slot)) / 8, 2) + "%"],
              ]}
            />
            <p aria-live="polite">
              {bounds.breadth === 0 ? (
                "이 조건에서는 모든 패턴을 보장할 전압이 없습니다."
              ) : (
                <>
                  모든 패턴을 고려한 범위는{" "}
                  <b>
                    {number(bounds.low)} V 이상, {number(bounds.high)} V 미만
                  </b>
                  입니다. 지금 전압은 범위 {v >= bounds.low && v < bounds.high ? "안" : "밖"}입니다.
                </>
              )}
            </p>
          </div>
        </div>
        <div className="pair space">
          <div>
            <h3>두 가지 문턱</h3>
            <p>
              꺼진 칸이 방전을 시작하는 점화 전압이 있습니다. 이미 빛나는 칸은 전압을 조금 내려도 계속
              빛납니다. 꺼지는 전압까지 낮추지 못하면 직전 줄이 남습니다. 그래서 가장 켜기 어려운 점과 가장
              끄기 어려운 점을 동시에 봅니다.
            </p>
            <p>
              현재 설정은 설명용 가정입니다. 한 화면을 120번/초 그리면 한 행에 약 {number(slot, 0)} µs가
              주어집니다. 쉬는 동안 직전 방전의 영향이 45 µs마다 약 37%로 줄어든다고 놓았습니다. 이때
              점화에는 불리하게, 소등에도 불리하게 부호를 골라 최대 오차를 계산합니다.
            </p>
          </div>
          <div>
            <h3>3등분이 성립하는 이유</h3>
            <p>
              목표 행을 0, 켤 열을 V로 둡니다. 나머지 행과 열을 모두 V/2에 놓으면 목표 행이나 열을 공유하는
              칸에 V/2가 걸립니다. 남은 행을 2V/3, 남은 열을 V/3으로 나누면 이웃 두 종류에는 +V/3, 둘 다
              공유하지 않는 칸에는 −V/3이 걸립니다.
            </p>
            <p>
              2 × 2에서 한 점만 켜 보세요. 그 점의 두 선 사이를 나머지 세 칸을 거쳐 가도 부호를 고려한
              전압의 합은 V입니다. 따라서 세 전압의 절댓값 중 하나는 적어도 V/3입니다. 세 절댓값이 모두
              같아야 이 하한에 닿습니다.
            </p>
          </div>
        </div>
        <div className="space">
          <Notes title="어떤 경우에 3등분이 더 불리한가요?">
            <p>
              나머지 칸에도 역방향 전압이 걸립니다. 양극과 음극의 재질이 다르면 반대로 걸었을 때 방전하는
              문턱도 다를 수 있습니다. 또 더 많은 선을 서로 다른 전위로 바꿔야 하므로 배선에 저장했다 버리는
              에너지가 늘 수 있습니다. 전압 여유와 소비전력은 따로 재야 합니다.
            </p>
            <p>
              표시한 범위는 양방향에서 보수적으로 같은 문턱을 적용한 이상적인 선의 한계입니다. 실제로는 가장
              긴 선의 전압 강하, 동시에 여러 칸이 전류를 끌어갈 때의 전압 저하, 격벽 너머의 빛과 이온
              전달까지 2 × 2로 확인해야 합니다.
            </p>
          </Notes>
        </div>
      </Part>
      <Part
        id="code"
        tag="03　/　5 V로 그림 확인"
        title="방금 그린 그림을 모듈에 보냅니다"
        intro="5 V Arduino Uno R3와 MAX7219 LED 모듈 한 개용입니다. 추가 라이브러리가 필요 없습니다."
      >
        <div className="split">
          <div className="stage pad sketchOut">
            <div className="tinyDots">
              {bits(rows).map((b, i) => (
                <span key={i} className={b ? "lit" : ""} />
              ))}
            </div>
            <code>{hex(rows).match(/../g)?.join(" ")}</code>
            <button type="button" className="btn" onClick={() => save(rows)}>
              NeoPixels.ino 저장 ↓
            </button>
          </div>
          <div className="stack">
            <p>
              전원을 끄고 모듈의 입력 쪽 <b>DIN → D11, CLK → D13, CS 또는 LOAD → D10</b>을 연결합니다.
              전원은 모듈의 5 V 및 전류 정격과 보드의 공급 한도를 확인하고, GND를 공통으로 둡니다. 다른
              모듈의 출력 쪽에 연결하지 않도록 방향을 봅니다.
            </p>
            <p>
              ‘세 모서리’로 시작합니다. 스케치를 저장해 Arduino IDE에서 열고 보드와 포트를 고른 뒤
              업로드합니다. 빈 모서리가 오른쪽 아래인지 확인하세요. 모듈 배선 순서가 다르면 좌우 반전을 먼저
              적용하고 시계 방향으로 돌려 다시 저장합니다.
            </p>
            <Choices
              label="모듈 회전"
              value={turn}
              items={[0, 1, 2, 3]}
              onChange={orient}
              format={(k) => rotate[k]}
            />
            <div>
              <button type="button" className="btn" aria-pressed={flip} onClick={() => reflect(!flip)}>
                {flip ? "좌우 반전 해제" : "좌우 반전"}
              </button>
            </div>
            <p className="note">
              이 코드로 시험하는 것은 글자와 점의 주소입니다. 5 V 드라이버를 종이 모형이나 기체 방전판에
              연결하지 마세요.
            </p>
          </div>
        </div>
      </Part>
    </>
  )
}
