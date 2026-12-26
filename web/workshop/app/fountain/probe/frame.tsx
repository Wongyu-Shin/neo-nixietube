"use client"

import { useState } from "react"
import { Model } from "../../model"
import { Choices, Figures, Range } from "../../ui"
import { number as n, signed } from "../../paths"
import { readPair, adjust, regular, gaps, type Size } from "./bench"

const measures: Record<keyof Size, string> = {
  lower: "아래 코일의 선 뭉치 두께",
  upper: "위 코일의 선 뭉치 두께",
  base: "아래판부터 첫 선 밑면",
  top: "위판부터 첫 선 밑면",
  board: "종이 포함 위판 두께",
  cap: "아래 코일 맨 위 선부터 최고점",
}
const mm = (q: number, d = 1) => n(q, d) + " mm"
const sides = [10, -10]
const modes = ["두 판", "아래판만", "층 벌리기"] as const

export function Pair() {
  const [x, setX] = useState(10),
    [probe, move] = useState(10),
    [gap, setGap] = useState(9.6)
  const [mode, show] = useState<(typeof modes)[number]>("두 판")
  const { left, right, rise } = readPair(x, gap)
  const pick = probe === 10 ? right : left
  const choose = (value: number) => {
    setGap(value)
    show("두 판")
  }
  return (
    <div className="pair center">
      <div className="stack">
        <Model kind="probe" mode={mode} amount={x} digit={probe} lift={rise} />
        <Choices items={modes} label="조립 순서" value={mode} onChange={show} />
        <p className="small">
          {mode === "두 판"
            ? "3D는 도면과 같은 좌표로 그린 코일과 종이판입니다. 두 코일의 단자 연결은 아래 회로도에서 확인하세요."
            : mode === "아래판만"
              ? "아래 선은 앞쪽, 위 선은 뒤쪽으로 나갑니다. 위에서 보기를 누르면 판 위의 위치를 읽을 수 있습니다."
              : "나선 한 쌍씩 위로 띄운 그림입니다. 계산은 항상 조립된 상태를 기준으로 합니다."}
        </p>
      </div>
      <div className="stack">
        <Range
          label="아래 코일 W1 중심"
          min={-10}
          max={10}
          value={x}
          onChange={setX}
          display={signed(x, 0) + " mm"}
        />
        <Choices
          label="아래 코일 위치"
          items={[-10, 0, 10]}
          value={x}
          onChange={setX}
          format={(p) => (p === 0 ? "가운데" : p < 0 ? "왼쪽" : "오른쪽")}
        />
        <h3>위에서 읽을 자리</h3>
        <Choices
          label="위 코일 W2 위치"
          items={sides}
          value={probe}
          onChange={(p) => {
            move(p)
            show("두 판")
          }}
          format={(p) => (p > 0 ? "오른쪽 +10" : "왼쪽 −10")}
        />
        <div className="probePlot">
          {[right, left].map(({ ratio }, i) => (
            <div key={i} data-on={probe === sides[i]}>
              <span>{i ? "왼쪽" : "오른쪽"}</span>
              <i>
                <b style={{ width: numericWidth(ratio) }} />
              </i>
              <strong>{n(100 * ratio, 2)}%</strong>
            </div>
          ))}
        </div>
        <p className="small">
          같은 쪽에서 두 선을 바꾸기 전후의 차이를 두 값의 합으로 나눴습니다. 눈금의 끝은 9%입니다.
        </p>
        <Figures
          items={[
            ["두 코일이 공유하는 값 M", n(pick.M, 3) + " µH"],
            ["좌우 차이", signed((right.ratio - left.ratio) * 100, 2) + "%p"],
            [probe === 10 ? "A · 처음 방향" : "C · 처음 방향", n(pick.plus, 2) + " µH"],
            [probe === 10 ? "B · 뒤집은 방향" : "D · 뒤집은 방향", n(pick.minus, 2) + " µH"],
          ]}
        />
        <h3>선 뭉치 사이의 빈 높이</h3>
        <Choices
          items={gaps}
          label="마주 보는 선 사이"
          value={gap}
          onChange={choose}
          format={(q) => mm(q)}
        />
        <p aria-live="polite">
          {gap === 39.6
            ? "위판을 30 mm 더 띄우면 좌우 모두 작은 값이 나와야 합니다."
            : x === 0
              ? "아래 코일이 가운데면 두 자리에서 같은 값이 예상됩니다."
              : (x > 0 ? "오른쪽" : "왼쪽") +
                "이 더 가깝습니다. 아래 코일을 옮기면 큰 값도 따라가야 합니다."}{" "}
          중심 사이 높이 차는 {mm(gap + 6.6)}입니다.
        </p>
      </div>
    </div>
  )
}
const numericWidth = (ratio: number) => Math.max(0, Math.min(100, (100 * ratio) / 0.09)) + "%"

type Strings = Record<keyof Size, string>
const initial = Object.fromEntries(Object.entries(regular).map(([k, v]) => [k, String(v)])) as Strings
export function Thickness() {
  const [vals, set] = useState(initial)
  const t = adjust(Object.fromEntries(Object.entries(vals).map(([k, v]) => [k, Number(v)])) as Size)
  return (
    <div className="pair">
      <div className="stack">
        <h3>자를 대고 잰 값으로 바꿔 보세요</h3>
        <p>
          선이 놓인 부분만 여섯 층을 함께 잽니다. 판부터 첫 선까지는 종이 윗면에서 선의 맨 아래까지입니다.
          최고점은 아래 코일의 윗고리, 고정 테이프, 튀어나온 선과 틀 중 가장 높은 곳입니다.
        </p>
        <div className="probeDims">
          {(Object.keys(measures) as (keyof Size)[]).map((k) => (
            <label key={k}>
              <span>{measures[k]}</span>
              <span>
                <input
                  aria-label={measures[k]}
                  value={vals[k]}
                  type="number"
                  min="0"
                  step="any"
                  inputMode="decimal"
                  onChange={(ev) => set({ ...vals, [k]: ev.currentTarget.value })}
                />{" "}
                mm
              </span>
            </label>
          ))}
        </div>
        <button type="button" className="btn quiet" onClick={() => set(initial)}>
          도면 값으로
        </button>
      </div>
      <div className="stack">
        <h3>중심 높이 차를 16.2 mm로 맞추려면</h3>
        <div aria-live="polite">
          {!t ? (
            <p>여섯 치수를 모두 양수로 입력하세요.</p>
          ) : t.blocked ? (
            <p>아래 코일 또는 고정물이 위판과 겹칩니다. 억지로 눌러 맞추지 마세요.</p>
          ) : (
            <>
              <Figures
                items={[
                  ["기둥 네 개 높이", mm(t.foot, 2)],
                  ["30 mm 추가 시험", mm(t.high, 2)],
                  ["두 판 윗면 사이", mm(t.height, 2)],
                  ["위판 밑 남는 높이", mm(t.room, 2)],
                ]}
              />
              <p>
                두 코일의 마주 보는 선 사이에 {mm(t.gap, 2)}가 남습니다. 위판 밑에 남은 높이는 모형에서 가장
                높은 점을 뺀 치수입니다. 판이 휘거나 선이 들뜬 상태까지 살피세요.
              </p>
            </>
          )}
        </div>
        <p>
          먼저 각 판에서 선 뭉치 가운데까지의 높이를 구합니다. 각 밑면 위치에 뭉치 두께의 절반을 더하면
          됩니다. 16.2 mm에 아래 중심 높이를 더하고 위 중심 높이와 위판 두께를 빼면 기둥 높이가 됩니다.
        </p>
        <p className="small">
          두께를 바꿔도 위 3D와 전기 계산은 도면 치수 그대로입니다. 간격은 네 모서리와 가운데를 직접 재고
          실제 측정값 옆에 적어 둡니다.
        </p>
      </div>
    </div>
  )
}
