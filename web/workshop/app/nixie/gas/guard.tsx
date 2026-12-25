"use client"
import { useState } from "react"
import { Choices, Range, Figures, Digits } from "../../ui"
import { Model } from "../../model"
import { number, signed } from "../../paths"
import { order, low, test, scan, choices, thresholds, designs } from "./rim"

const show = (x: number) => number(x, 2)
const pressure = (x: number) => x + " Torr"
export function Guard() {
  const [p, change] = useState(6)
  const [digit, select] = useState(3)
  const [mode, choose] = useState<(typeof designs)[number]>("앞뒤")
  const [amount, move] = useState(12)
  const rows = test(p)
  const picked = rows[order.indexOf(digit)]
  const id = designs.indexOf(mode)
  const r = picked[id]
  const diff = 100 * (low(r) / low(picked[0]) - 1)
  const bottom = designs.map((_, i) => Math.min(...rows.map((a) => low(a[i]))))
  return (
    <>
      <div className="board">
        <Model kind="rim" mode={mode} amount={amount} digit={digit} />
        <div className="pad">
          <Choices label="테두리 배치" items={designs} value={mode} onChange={choose} />
          <Digits value={digit} label="테두리 안의 숫자" onChange={select} />
          <Range
            value={amount}
            min={0}
            max={100}
            label="조립체 벌리기"
            onChange={move}
            display={amount + "%"}
          />
          <Choices label="테두리 비교 압력" items={[6, 12]} value={p} onChange={change} format={pressure} />
          <Figures
            items={[
              ["숫자 " + digit + "의 최소 귀환", show(low(r))],
              ["필요한 γ", number(1 / r.rho, 3)],
            ]}
          />
          <p>
            주황색 {digit}의 열두 구간 중 가장 적게 받은 곳은 {r.back.indexOf(low(r)) + 1}번입니다.{" "}
            {id === 0
              ? "파란 테두리가 없는 기준 배치입니다."
              : "테두리가 없을 때보다 최솟값이 " +
                number(Math.abs(diff)) +
                "% " +
                (diff >= 0 ? "늘었습니다." : "줄었습니다.")}
          </p>
          <small>
            전극 사이 190 V. 테두리와 선택하지 않은 숫자는 모두 같은 전위입니다. 색은 전극 구분용입니다.
          </small>
        </div>
      </div>
      <div className="split space">
        <div className="gridtable">
          <table className="narrow">
            <thead>
              <tr>
                <th>앞 → 뒤</th>
                {designs.map((d) => (
                  <th key={d}>{d}</th>
                ))}
                <th>앞뒤 효과</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a, i) => (
                <tr key={i} className={order[i] === digit ? "selected" : ""}>
                  <th>
                    <button
                      type="button"
                      aria-pressed={order[i] === digit}
                      className="link"
                      onClick={() => select(order[i])}
                    >
                      {order[i]}
                    </button>
                  </th>
                  {a.map((d) => (
                    <td key={d.tag}>{show(low(d))}</td>
                  ))}
                  <td>{signed(100 * (low(a[2]) / low(a[0]) - 1))}%</td>
                </tr>
              ))}
              <tr>
                <th>전체 최소</th>
                {bottom.map((x, i) => (
                  <td key={i}>
                    <b>{show(x)}</b>
                  </td>
                ))}
                <td>
                  <b>{signed(100 * (bottom[2] / bottom[0] - 1))}%</b>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="stack">
          <h3>{p} Torr에서 가장 약한 곳</h3>
          <p>
            각 숫자의 열두 구간 중 가장 작은 값을 모았습니다. 기본 열 장에서는 맨 앞의 3이 가장 낮습니다.
            앞에만 선을 추가하면{" "}
            {p === 6
              ? "맨 뒤의 6이 가장 낮아집니다. 뒤집은 복제본을 6 뒤에 추가하면 6이 4.50에서 5.53으로 올라갑니다."
              : "3이 1.87에서 3.00으로 올라갑니다. 뒤에 한 장 더 넣으면 6은 좋아지지만 3은 2.90으로 내려갑니다."}
          </p>
          <p>
            숫자 열 개가 각각 다음 세대를 유지하려면 가장 불리한 숫자까지 기준을 넘어야 합니다. 같은 γ를
            가정할 때 아래 값이 작을수록 유리합니다.
          </p>
          <Figures
            items={designs.map((label, i) => [
              label + " · γ",
              number(Math.max(...rows.map((a) => 1 / a[i].rho)), 3),
            ])}
          />
          <small>
            압력을 바꾸면 결과도 바뀝니다. 각 선에서 따로 출발시킨 전자는 12,288개입니다. 1% 안팎의 작은
            차이는 표본의 흔들림만으로도 생깁니다.
          </small>
        </div>
      </div>
    </>
  )
}

const scopes = choices.length === 10 ? ["열 숫자", "양끝 3과 6"] : ["양끝 3과 6"]
export function Sweep() {
  const [p, change] = useState(6)
  const [gamma, set] = useState(0.2)
  const [mode, choose] = useState(scopes[0])
  const [lower, pick] = useState(0)
  const rows = scan(p, mode === "열 숫자" ? order : [3, 6], lower === 1)
  const at = thresholds(rows, gamma)
  return (
    <div className="pair">
      <div className="stack">
        <h3>표면이 전자를 더 잘 내보낸다면</h3>
        <p>
          양전하 100개가 돌아왔을 때 새로 나오는 전자 수를 {number(100 * gamma, 1)}개로 가정합니다. 표면이
          달라질 때 구조를 바꾸는 이득이 얼마나 남는지 비교하세요.
        </p>
        <div className="row">
          <Choices label="전압 비교 압력" items={[6, 12]} value={p} onChange={change} format={pressure} />
          {scopes.length > 1 && (
            <Choices label="전압 비교 대상" items={scopes} value={mode} onChange={choose} />
          )}
        </div>
        <Range
          label="양전하 하나당 전자 수 γ"
          min={0.01}
          max={0.3}
          step={0.001}
          value={gamma}
          onChange={set}
          display={number(gamma, 3)}
        />
        <Choices
          label="표본 변동 반영"
          items={[0, 1]}
          value={lower}
          onChange={pick}
          format={(n) => (n ? "재표집 하한" : "대표값")}
        />
        <Figures
          items={at.map((v, i) => [i ? "앞뒤 테두리" : "기본 열 장", v ? v + " V" : "통과점 없음"])}
        />
        <p>
          {at[0] && at[1]
            ? at[0] === at[1]
              ? "두 구조의 첫 통과점이 같습니다. 중간 전압에서의 작은 차이는 이 간격으로 가려낼 수 없습니다."
              : "처음 기준을 넘는 계산점의 차이는 " + Math.abs(at[0] - at[1]) + " V입니다."
            : "계산 범위 안에서 양쪽 모두의 통과점을 찾을 수 없습니다."}
        </p>
        <small>
          실제 점화 전압은 아직 측정 전입니다. 각 칸은 별도 표본으로 추정한 ρ × γ입니다. 하한을 고르면
          조건별로 다시 뽑은 ρ의 2.5 백분위를 씁니다. 여러 숫자를 한꺼번에 보증하는 신뢰구간은 아닙니다.
        </small>
      </div>
      <div className="stack">
        <div className="gridtable">
          <table className="narrow">
            <thead>
              <tr>
                <th>전압</th>
                <th>기본 열 장</th>
                <th>앞뒤 테두리</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.V}>
                  <th>{a.V} V</th>
                  {a.pair.map((e, i) => (
                    <td key={i} className={a.V === at[i] ? "firstPass" : ""}>
                      {a.V === at[i] && "첫 통과　"}
                      {number(e.rho * gamma, 3)} <small>({e.digit})</small>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small">
          선택한 숫자 중 가장 작은 배수가 1 이상인 첫 지점을 찾습니다. 괄호는 그때의 최저 숫자입니다.
          계산하지 않은 전압은 추정해 채우지 않았습니다.
        </p>
      </div>
    </div>
  )
}
