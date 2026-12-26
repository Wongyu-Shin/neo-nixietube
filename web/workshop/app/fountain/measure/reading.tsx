"use client"
import { useState } from "react"
import { Model } from "../../model"
import { number as n, view } from "../../paths"
import { Choices, Figures, Range, Plate } from "../../ui"
import { levels, presets, preset, read, type Reading } from "./method"
import geometry from "../../data/gauge.json"

const shots = ["물높이 읽기", "원통 전체", "눈금 확대", "바닥 깊이"] as const
export function Inspect() {
  const [level, index] = useState(1),
    [mark, draw] = useState(true),
    [mode, choose] = useState<(typeof shots)[number]>(shots[0])
  const [x, shift] = useState(0)
  const label = (id: number) => "ABC"[id] + " · " + levels[id] + " mm"
  const ref = geometry.water[1]
  return (
    <div className="pair center">
      <div className="stack">
        <Choices label="치수 검사 보기" items={shots} value={mode} onChange={choose} />
        {mode === shots[0] ? (
          <div className="ggEye">
            <img
              src={view("gauge-front-" + level)}
              alt={label(level) + " 눈금에 렌즈와 수면 가운데의 높이를 맞춘 옆모습"}
            />
            {mark && <span />}
          </div>
        ) : (
          <Model kind="gauge" digit={level} mode={mode} lift={x} />
        )}
        {mode === shots[3] ? (
          <Range
            label="가운데에서 막대를 옮긴 거리"
            min={-4}
            max={4}
            step={1}
            value={x}
            onChange={shift}
            display={n(x, 0) + " mm"}
          />
        ) : (
          <Choices
            label="수면 아래쪽과 맞출 선"
            items={[0, 1, 2]}
            value={level}
            onChange={index}
            format={label}
          />
        )}
      </div>
      <div className="stack">
        {mode === shots[3] ? (
          <>
            <h3>같은 입구에서 안쪽 바닥까지</h3>
            <Plate name="gauge-mark" alt="주황 띠의 아래가 입구의 윗면과 일치하는 깊이 표시용 막대" />
            <p>
              물기를 말리고 끝이 둥근 플라스틱 막대를 곧게 세웁니다. 힘을 주지 않고 바닥에 닿으면 입구
              높이에 표시한 뒤 꺼내 재세요. 중심과 그 좌우 약 4 mm에서 반복합니다. 입구에 걸리면 억지로 밀지
              마세요.
            </p>
            <p className="small">
              주황 띠의 아랫변은 입구와 같은 높이입니다. 막대 지름은 3.64 mm, 입구 안지름은 15 mm로
              그렸습니다. 막대 중심을 4 mm 옮기면 입구에서 가까운 쪽의 여유는 1.68 mm입니다.
            </p>
          </>
        ) : (
          <>
            <h3>벽에 붙은 물은 더 높습니다</h3>
            <p>
              컵을 수평으로 두고 두 눈금 사이를 봅니다. 오목한 물 표면에서 가장 낮은 곳이 눈금과 나란하도록
              눈높이를 바꾸세요. 벽을 타고 올라간 가장자리는 기준선보다 높습니다.
            </p>
            <Figures
              items={[
                ["수면 가운데", n(levels[level], 0) + " mm"],
                ["벽에 닿은 수면", n(levels[level] + ref.lip, 2) + " mm"],
                ["계산 예시 · 물 무게", n(ref.masses[level], 2) + " g"],
              ]}
            />
            {mode === shots[0] ? (
              <div>
                <button type="button" className="btn quiet" aria-pressed={mark} onClick={() => draw(!mark)}>
                  {mark ? "수평선 숨기기" : "수평선 표시"}
                </button>
              </div>
            ) : null}
            <p className="small">
              바닥 2 mm, 몸통 안지름 23 mm, 물 20 °C, 물과 유리의 접촉각 30°를 가정한 모형입니다. 3D에서는
              세 위치와 막대를 바꿉니다. 저장하는 GLB에는 B 높이의 물과 옆에 세워 둔 막대가 들어 있습니다.
            </p>
          </>
        )}
      </div>
    </div>
  )
}

const fmt = (x: number) => n(x, 2)
const text = (x: number) => fmt(x) + " mm"
const field = (v: number) => (Number.isFinite(v) ? String(v) : "")
const csv = (entries: (number | string)[][]) => entries.map((r) => r.join(",")).join("\r\n") + "\r\n"
export function Ledger() {
  const [values, setValues] = useState<Reading>(() => preset(0))
  const [which, pick] = useState(0)
  const [typed, edit] = useState(false)
  const v = values
  const { error, result: q } = read(v)
  const update = (modify: (z: Reading) => void) => {
    const z = structuredClone(v)
    modify(z)
    edit(true)
    setValues(z)
  }
  function input(title: string, value: number, write: (z: Reading, x: number) => void) {
    return (
      <label>
        {title}
        <input
          type="number"
          inputMode="decimal"
          step="any"
          value={field(value)}
          onChange={(e) => {
            const x = e.currentTarget.valueAsNumber
            update((z) => write(z, x))
          }}
        />
      </label>
    )
  }
  function useSample(k: number) {
    setValues(preset(k))
    pick(k)
    edit(false)
  }
  function clear() {
    const blank = Number.NaN
    setValues({
      weights: [[blank, blank, blank]],
      h: blank,
      d: [blank, blank, blank],
      od: blank,
      base: blank,
      temperature: blank,
      mark: blank,
      mm: blank,
      grams: blank,
      tool: blank,
    })
    edit(true)
  }
  function save() {
    if (!q) return
    const rows = [
      ["repeat", "A_g", "B_g", "C_g"],
      ...v.weights.map((row, i) => [i + 1, ...row]),
      [
        "temp_C",
        "height_mm",
        "left_mm",
        "center_mm",
        "right_mm",
        "base_mm",
        "OD_mm",
        "line50_mm",
        "error_level_mm",
        "error_mass_g",
        "error_length_mm",
      ],
      [v.temperature, v.h, ...v.d, v.base, v.od, v.mark, v.mm, v.grams, v.tool],
      [
        "input",
        "bore_low_mm",
        "bore_high_mm",
        "center_floor_mm",
        "gap_low_mm",
        "gap_high_mm",
        "check",
        "nominal_bore_in_range",
        "nominal_gap_in_range",
      ],
      [
        typed ? "edited" : "example",
        q.bore?.min ?? "",
        q.bore?.max ?? "",
        q.floor,
        q.low,
        q.high,
        q.issues.length ? "review" : "within_input_bounds",
        Number(q.diameterOK),
        Number(q.gapOK),
      ],
      ["note", "ambient dimensions only"],
    ]
    const u = URL.createObjectURL(new Blob([csv(rows)], { type: "text/csv;charset=utf-8" }))
    const a = document.createElement("a")
    a.href = u
    a.download = "vial-" + (typed ? "input" : "example") + ".csv"
    a.click()
    setTimeout(() => URL.revokeObjectURL(u), 1000)
  }
  return (
    <div className="ggBook">
      <div className="stack">
        <h3>예시를 바꾸거나 기록지에서 옮기세요</h3>
        <Choices
          label="치수 예시"
          items={[0, 1, 2, 3]}
          value={typed ? -1 : which}
          onChange={useSample}
          format={(k) => presets[k]}
        />
        <div className="row">
          <button type="button" className="btn quiet" onClick={clear}>
            빈 기록 시작
          </button>
          <span className="small">
            {typed ? "편집 중 · 예시를 누르면 다시 채웁니다." : "계산 예시 · 실측값은 직접 입력하세요."}
          </span>
        </div>
        <div className="ggBody">
          <h4>저울의 누적 표시값 · g</h4>
          {v.weights.map((row, i) => (
            <div className="ggFields" key={i}>
              {row.map((value, j) => (
                <div key={j}>
                  {input(i + 1 + "회 " + "ABC"[j], value, (z, x) => {
                    z.weights[i][j] = x
                  })}
                </div>
              ))}
            </div>
          ))}
          <div className="row">
            {v.weights.length < 3 && (
              <button
                type="button"
                className="btn quiet"
                onClick={() =>
                  update((z) => {
                    z.weights.push([NaN, NaN, NaN])
                  })
                }
              >
                한 회 추가
              </button>
            )}
            {v.weights.length > 1 && (
              <button
                type="button"
                className="btn quiet"
                onClick={() =>
                  update((z) => {
                    z.weights.pop()
                  })
                }
              >
                마지막 회 빼기
              </button>
            )}
          </div>
          <h4>바닥과 받침 · mm</h4>
          <div className="ggFields">
            {input("바깥 높이", v.h, (z, x) => {
              z.h = x
            })}
            {input("바깥지름", v.od, (z, x) => {
              z.od = x
            })}
            {input("받침 간격", v.base, (z, x) => {
              z.base = x
            })}
            {v.d.map((x, i) => (
              <div key={i}>
                {input(["왼쪽", "가운데", "오른쪽"][i] + " 깊이", x, (z, k) => {
                  z.d[i] = k
                })}
              </div>
            ))}
          </div>
          <h4>물과 눈금, 한 번 읽을 때의 오차</h4>
          <div className="ggFields ggTwo">
            {input("수온 °C", v.temperature, (z, x) => {
              z.temperature = x
            })}
            {input("세로 검사선 mm", v.mark, (z, x) => {
              z.mark = x
            })}
            {input("무게 오차 ±g", v.grams, (z, x) => {
              z.grams = x
            })}
            {input("수위 오차 ±mm", v.mm, (z, x) => {
              z.mm = x
            })}
            {input("길이 오차 ±mm", v.tool, (z, x) => {
              z.tool = x
            })}
          </div>
          <p className="small">
            수온이 같은 회차만 묶어 입력하세요. 눈금 한 칸보다 반복해서 읽은 값의 차이가 크다면 그 차이도
            고려하세요. 자와 깊이 측정 도구가 다르면 더 큰 길이 오차를 씁니다. 수위 오차에는 수면을 읽는
            위치 차이와 인쇄된 눈금의 오차도 넣습니다.
          </p>
        </div>
      </div>
      <div className="stack ggRead dark" aria-live="polite" data-gauge="results">
        <div className="tag">{typed ? "입력한 치수" : "계산 예시"}　/　상압에서만</div>
        {q ? (
          <>
            <h3>
              {q.issues.length
                ? "치수 판정 보류"
                : q.diameterOK && q.gapOK
                  ? "기준 치수와 양립합니다"
                  : "기준 치수와 다릅니다"}
            </h3>
            <Figures
              items={[
                ["안지름 공통 범위", q.bore ? fmt(q.bore.min) + "~" + text(q.bore.max) : "겹치지 않음"],
                ["한 겹의 중앙 간격", fmt(q.low) + "~" + text(q.high)],
                ["바닥 가운데 높이", text(q.floor)],
                ["세 깊이의 차이", text(q.spread)],
              ]}
            />
            <div className="ggTable">
              <table>
                <thead>
                  <tr>
                    <th>두 수위</th>
                    <th>늘어난 물</th>
                    <th>안지름 추정</th>
                  </tr>
                </thead>
                <tbody>
                  {q.parts.map((r, i) => (
                    <tr key={i}>
                      <td>{["A → B", "B → C", "A → C"][i]}</td>
                      <td>{n(r.delta, 3)} g</td>
                      <td>{text(r.approx)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {q.issues.map((issue) => (
              <p key={issue}>{issue}</p>
            ))}
            {q.issues.length === 0 && (
              <p>
                이 범위에 몸통 안지름 23 mm가 {q.diameterOK ? "들어갑니다." : "들어가지 않습니다."} 받침에서
                금속까지 4 mm는 {q.gapOK ? "들어갑니다." : "들어가지 않습니다."}{" "}
                {q.diameterOK && q.gapOK
                  ? "실제 값이 두 기준과 같다고 확정하지는 못합니다."
                  : "실제 치수를 적용해 물결을 다시 계산해야 합니다."}
              </p>
            )}
            <p className="small">
              같은 컵의 모든 수위에 적용한 물 밀도 {n(q.rho, 6)} g/mL입니다. 수위는 바닥에서{" "}
              {q.marks.map((h) => fmt(h)).join(" · ")} mm입니다. 단면이 타원이라면 같은 면적의 원 지름이
              나옵니다.
            </p>
            <div>
              <button type="button" onClick={save} className="btn">
                기록과 계산값 저장 · CSV
              </button>
            </div>
          </>
        ) : (
          <p>{error}</p>
        )}
        <p className="small">
          이 수치는 컵의 형태를 판단하는 데만 쓰입니다. 기밀이나 압력 정격은 알 수 없습니다. 입력은 이
          창에서만 계산하며 새로고침하면 사라집니다.
        </p>
      </div>
    </div>
  )
}
