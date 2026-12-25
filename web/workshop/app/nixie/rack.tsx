"use client"
import { useState } from "react"
import { Model } from "../model"
import { Choices, Digits, Figures, Range } from "../ui"
import { number, view } from "../paths"
import bank from "../data/bank.json"
import wire from "../data/wire.json"
const sets = {
  pair: {
    title: "두 장",
    order: [9, 6],
    gap: 1.1,
    still: "pair-wide",
    desc: "위쪽 유리 사이에는 6, 아래쪽에는 9를 넣습니다. 같은 선이 숫자와 손잡이, 두 유리의 간격을 정하는 받침 역할을 합니다.",
  },
  three: {
    title: "세 장",
    order: [8, 9, 6],
    gap: 1.1,
    still: "three-glass",
    desc: "아래쪽 유리 위에 8을 올리고 다시 한 장으로 덮습니다. 8을 양극으로 쓸 때 6과 9의 각 구간에 돌아오는 전하를 비교할 수 있습니다.",
  },
  bank: {
    title: "열 장",
    order: bank.order,
    gap: 1.1,
    still: "bank-glass",
    desc: "윗줄에는 6만 남깁니다. 아랫줄에 놓은 아홉 가닥의 끝이 서로 다른 곳으로 나오기 때문에 자리에 맞는 선을 찾기 쉽습니다.",
  },
  cards: {
    title: "종이 모형",
    order: wire.order,
    gap: 1.6,
    still: "cards-tilt",
    desc: "철선을 아끼며 시야를 먼저 시험하는 모형입니다. 선 끝과 층 순서가 유리판용과 다릅니다. 종이와 테이프는 상온에서 눈으로 확인할 때만 씁니다.",
  },
}
type Key = keyof typeof sets
export function Rack() {
  const [key, choose] = useState<Key>("pair")
  const [digit, setDigit] = useState(6),
    [amount, spread] = useState(33),
    [mode, show] = useState("전체")
  const [still, toggle] = useState(false)
  const current = sets[key],
    items = current.order
  const selected = items.includes(digit) ? digit : 6
  return (
    <div className="board">
      <div className="stage">
        {still ? (
          <img src={view(current.still)} alt={current.title + "을 조립한 모습"} />
        ) : (
          <Model kind={key} digit={selected} amount={amount} mode={mode} />
        )}
      </div>
      <div className="pad">
        <Choices
          label="조립 단계"
          value={key}
          items={Object.keys(sets) as Key[]}
          format={(s) => sets[s].title}
          onChange={(s) => {
            choose(s)
            setDigit(6)
            show("전체")
          }}
        />
        <p>{current.desc}</p>
        <Choices
          label="보는 방법"
          value={still ? "외관" : "3D"}
          items={["3D", "외관"]}
          onChange={(s) => toggle(s === "외관")}
        />
        {!still && (
          <>
            <div>
              <div className="small">앞에서 뒤로 · 주황색은 선택한 선입니다</div>
              <div style={{ marginTop: 9 }}>
                <Digits label="앞에서 뒤로" items={items} value={selected} onChange={setDigit} />
              </div>
            </div>
            <Choices label="부품 표시" value={mode} items={["전체", "선만", "한 층"]} onChange={show} />
            {mode !== "한 층" && (
              <Range
                label="층 벌리기"
                min={0}
                max={100}
                value={amount}
                onChange={spread}
                display={amount === 0 ? "조립 상태" : amount + "%"}
              />
            )}
          </>
        )}
        <Figures
          items={[
            [
              still ? "선 길이 합계" : "숫자 " + selected + "의 선",
              number(
                still
                  ? items.reduce((sum, i) => sum + (key === "cards" ? wire : bank).rows[i].length, 0)
                  : (key === "cards" ? wire : bank).rows[selected].length,
              ) + " mm",
            ],
            ["조립 시 최소 틈", number(current.gap, 2) + " mm"],
          ]}
        />
      </div>
    </div>
  )
}
