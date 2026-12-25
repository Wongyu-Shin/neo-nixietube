"use client"
import { useMemo, useState } from "react"
import { project } from "../rays"
import { Choices, Digits, Figures, Range } from "../ui"
import bank from "../data/bank.json"
import spec from "../data/wire.json"
import { number, signed } from "../paths"

const orders = [bank.order, spec.order, [8, 9, 6], [9, 6], [0, 9, 6]]
const names = ["유리 열 장", "종이 열 장", "8·9·6", "9·6", "0·9·6"]
const pct = (x: number) => number(x * 100) + "%"
export function Occlusion() {
  const [key, select] = useState(0),
    [order, arrange] = useState(orders[0])
  const [digit, choose] = useState(6)
  const [yaw, setYaw] = useState(0),
    [tilt, setTilt] = useState(0),
    [pitch, setPitch] = useState(1.5)
  const [show, flip] = useState(true)
  const rank = order.indexOf(digit)
  const data = useMemo(
    () => project(spec.rows, order, digit, pitch, yaw, tilt),
    [order, digit, pitch, yaw, tilt],
  )
  function swap(n: number) {
    const next = order.slice()
    ;[next[rank], next[rank + n]] = [next[rank + n], next[rank]]
    arrange(next)
  }
  function reset(k: number) {
    select(k)
    arrange(orders[k])
    setPitch(k === 1 ? 2 : 1.5)
    if (!orders[k].includes(digit)) choose(6)
  }
  const top = data.blocks[0]
  const visible = data.samples.map(
    ([x, y], j) =>
      (j === 0 || data.hit[j] !== data.hit[j - 1] ? "M" : "L") + x.toFixed(2) + " " + y.toFixed(2),
  )
  const cut = (state: boolean) => visible.filter((_, j) => (data.hit[j] === -1) === state).join("")
  return (
    <div className="board">
      <div className="stage" style={{ padding: 20, gap: 14, alignItems: "center" }}>
        <svg
          width="100%"
          style={{ maxHeight: 475 }}
          viewBox="-18 -22 36 44"
          role="img"
          aria-label={"선 가림을 계산한 숫자 " + digit}
        >
          <g transform="scale(1 -1)" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <rect x="-15" y="-20" width="30" height="40" stroke="#62676a" strokeWidth=".09" />
            <path d="M-15 0H15M0 -20V20" stroke="#343639" strokeWidth=".08" strokeDasharray=".32 .5" />
            {show &&
              data.layers.map(
                (path, j) =>
                  j < rank && (
                    <polyline
                      key={order[j]}
                      fill="none"
                      points={path.map((a) => a.join(",")).join(" ")}
                      stroke="#787e84"
                      strokeWidth=".4"
                    />
                  ),
              )}
            <path d={cut(true)} stroke="#ff853d" strokeWidth=".48" />
            <path d={cut(false)} stroke="#83d7ff" strokeWidth=".35" strokeDasharray=".32 .25" />
          </g>
        </svg>
        <div className="small">
          <b style={{ color: "#ff9357" }}>주황 실선</b> 보임　<b style={{ color: "#83d7ff" }}>파란 점선</b>{" "}
          가림
        </div>
        <button className="btn quiet" onClick={() => flip(!show)}>
          앞선 {show ? "숨기기" : "표시"}
        </button>
      </div>
      <div className="pad">
        <Choices
          label="가림 비교 구조"
          items={[0, 1, 2, 3, 4]}
          value={key}
          format={(s) => names[s]}
          onChange={reset}
        />
        <Figures
          items={[
            ["보이는 길이", pct(data.clear)],
            ["가장 많이 가린 선", top.count ? "숫자 " + top.id : "없음"],
          ]}
        />
        <div>
          <div className="small" style={{ marginBottom: 8 }}>
            앞 → 뒤 · 숫자를 고르고 순서를 바꿔 보세요.
          </div>
          <Digits value={digit} items={order} label="가림을 확인할 숫자" onChange={choose} />
        </div>
        <div className="row">
          <button className="btn quiet" disabled={!rank} onClick={() => swap(-1)}>
            앞으로
          </button>
          <button className="btn quiet" disabled={rank === order.length - 1} onClick={() => swap(1)}>
            뒤로
          </button>
          <button
            className="link"
            onClick={() => {
              reset(key)
              setYaw(0)
              setTilt(0)
            }}
          >
            초기화
          </button>
        </div>
        <Range
          label="좌우"
          min={-12}
          max={12}
          step={0.5}
          value={yaw}
          onChange={setYaw}
          display={signed(yaw) + "°"}
        />
        <Range
          label="상하"
          min={-6}
          max={6}
          step={0.5}
          value={tilt}
          onChange={setTilt}
          display={signed(tilt) + "°"}
        />
        <Range
          label="층 중심 간격"
          min={1.4}
          max={2.2}
          step={0.05}
          value={pitch}
          onChange={setPitch}
          display={number(pitch, 2) + " mm"}
        />
        <small>
          순서를 바꾸면 시야만 다시 계산합니다. 단자와 받침의 실제 자리도 바뀌므로 조립은 도안의 순서를
          따르세요.
        </small>
      </div>
    </div>
  )
}
