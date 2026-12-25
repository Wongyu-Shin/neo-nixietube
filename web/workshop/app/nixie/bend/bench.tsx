"use client"
import { useState, useEffect } from "react"
import { Choices, Digits, Range, Figures } from "../../ui"
import { number, signed, view } from "../../paths"
import { fixture, motion, pairs, pattern } from "./fold"
import wire from "../../data/wire.json"
import Link from "next/link"

function download(i: number, delta: number) {
  const uri = URL.createObjectURL(new Blob([pattern(i, delta)], { type: "image/svg+xml;charset=UTF-8" }))
  const a = document.createElement("a")
  a.href = uri
  a.download = "wire-" + i + "-" + delta.toFixed(1) + ".svg"
  a.click()
  setTimeout(() => URL.revokeObjectURL(uri), 2000)
}
export function Bench() {
  const [digit, set] = useState(6),
    [delta, adjust] = useState(0),
    [key, select] = useState("유리 받침")
  const [step, stepTo] = useState(0),
    [pct, move] = useState(62),
    [scale, change] = useState("작업대")
  const paper = key === "종이 모형",
    g = fixture(digit, delta, paper)
  const m = motion(g, step, pct),
    op = g.ops[step],
    pin = op.pin
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const t = Number(params.get("spring"))
    if (Number.isFinite(t) && t > 0 && t <= 8) adjust(Math.round(t * 2) / 2)
  }, [])
  const zoom = scale === "확대",
    all = scale === "선 전체"
  const width = all
    ? Math.max(80, ...m.path.map(([x, y]) => Math.max(Math.abs(x), Math.abs(y)))) * 2.15
    : zoom
      ? 25
      : paper
        ? 80
        : 133
  const cx = zoom ? pin[0] : 0,
    cy = zoom ? pin[1] : 0
  const stroke = all ? 1.35 : zoom ? 0.4 : 0.49
  function stepToStart(n: number) {
    stepTo(n)
    move(0)
  }
  return (
    <>
      <div className="board">
        <div className="stage" style={{ padding: 18, gap: 16 }}>
          <Choices
            label="굽힘 보기"
            items={["작업대", "확대", "선 전체"]}
            value={scale}
            onChange={change}
          />
          <svg
            viewBox={[cx - width / 2, -cy - width / 2, width, width].join(" ")}
            style={{ width: "100%", maxHeight: 525 }}
            role="img"
            aria-label={"숫자 " + digit + "의 " + (step + 1) + "번 핀과 이동하는 선"}
          >
            <defs>
              <pattern id="mmGrid" patternUnits="userSpaceOnUse" width="5" height="5">
                <path d="M0 5V0H5" stroke="#36383b" strokeWidth={zoom ? 0.056 : 0.16} fill="none" />
              </pattern>
            </defs>
            <g transform="scale(1 -1)">
              <rect x="-90" y="-90" width="180" height="180" fill="url(#mmGrid)" />
              <polyline
                points={pairs(m.finished)}
                stroke="#a1a5a7"
                opacity=".85"
                fill="none"
                strokeWidth={stroke}
                strokeDasharray=".9 1"
              />
              {g.ops.map((p, j) => (
                <g key={j} transform={"translate(" + p.pin.join(" ") + ")"}>
                  <circle
                    r="1.5"
                    stroke={j === step ? "#ffce95" : j < step ? "#a6a6a6" : "#666"}
                    strokeWidth=".12"
                    fill={j === step ? "#ffd193" : j < step ? "#b7b1a7" : "#282829"}
                  />
                  {!all && (
                    <text
                      transform="scale(1 -1)"
                      fontSize={j >= 9 ? 1.45 : 1.85}
                      y=".63"
                      textAnchor="middle"
                      fontWeight="bold"
                      fill={j <= step ? "#161616" : "#a4a4a4"}
                    >
                      {j + 1}
                    </text>
                  )}
                </g>
              ))}
              <polyline
                points={pairs(m.path)}
                stroke="#ff8241"
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
              <circle cx={g.lead[0]} cy={g.lead[1]} r="1.05" fill="#fff" />
              <circle cx={m.push[0]} cy={m.push[1]} r=".75" fill="#72dce0" />
            </g>
          </svg>
          <small>
            <b style={{ color: "#ff9357" }}>주황</b> 현재 모양　<b style={{ color: "#72dce0" }}>청록</b>{" "}
            누르는 도구　<b>점선</b> 놓은 뒤 목표　·　격자 5 mm
          </small>
        </div>
        <div className="pad">
          <Choices
            label="선 종류"
            items={["유리 받침", "종이 모형"]}
            value={key}
            onChange={(x) => {
              select(x)
              stepToStart(0)
            }}
          />
          <Digits
            value={digit}
            onChange={(x) => {
              set(x)
              stepToStart(0)
            }}
            label="굽힐 숫자"
          />
          {paper ? (
            <p className="small">
              종이 도안에서는 먼저 기울이지 않은 모양으로 굽힙니다. 카드를 붙일 때{" "}
              {signed(wire.rows[digit].tilt, 0)}°로 맞춥니다.
            </p>
          ) : (
            <Range
              label="90° 시험편이 펴진 각도"
              min={0}
              max={8}
              step={0.5}
              value={delta}
              display={number(delta) + "°"}
              onChange={adjust}
            />
          )}
          <Figures
            items={[
              ["선을 자를 길이", number(g.length) + " mm"],
              ["굽힘 순서", step + 1 + " / " + g.ops.length],
              ["단자부터 굽힘 시작까지", number(op.at, 2) + " mm"],
              ["굽힐 각도", number(Math.abs(op.travel), 1) + "°"],
            ]}
          />
          <p>
            <b>{step + 1}번 핀</b>을 놓습니다. 직진하던 선을 <b>{op.angle > 0 ? "반시계" : "시계"}</b>{" "}
            방향으로 감습니다. {digit === 8 ? "이 단계에서는 허리를 누르지 않습니다." : ""}
          </p>
          <Range
            label="선 회전"
            min={0}
            max={100}
            value={pct}
            display={number(Math.abs(m.angle)) + "°"}
            onChange={move}
          />
          <div className="row">
            <button className="btn quiet" disabled={!step} onClick={() => stepToStart(step - 1)}>
              이전 핀
            </button>
            <button className="btn quiet" onClick={() => move(pct === 100 ? 0 : 100)}>
              {pct === 100 ? "펴서 보기" : "끝까지 감기"}
            </button>
            {step === g.ops.length - 1 ? (
              digit === 8 ? (
                <Link className="btn" href="#waist">
                  허리 누르기
                </Link>
              ) : (
                <button className="btn" onClick={() => stepToStart(0)}>
                  처음으로
                </button>
              )
            ) : (
              <button className="btn" onClick={() => stepToStart(step + 1)}>
                다음 핀
              </button>
            )}
          </div>
          {!paper && (
            <button className="btn" onClick={() => download(digit, delta)}>
              숫자 {digit} 보정 도안 저장 · SVG ↓
            </button>
          )}
        </div>
      </div>
      <div className="pair space">
        <div>
          <h3>숫자 {digit}의 작업표</h3>
          <p>
            선을 곧게 뒀을 때 검은 점으로 표시한 출발점부터 거리를 잽니다. 각 줄의 시작과 끝 사이가 핀을
            감싸는 부분입니다. 점선은 힘을 뺀 뒤 맞출 선입니다.
          </p>
          <p>
            굽힘이 끝나면 탄성이 풀리도록 힘을 천천히 빼고, 다음 시작점이 본과 맞는지 확인합니다. 수치가
            벌어지면 앞의 오차를 먼저 바로잡습니다.
          </p>
          {paper ? (
            <p>
              실제 크기는{" "}
              <a href="#cards" className="link">
                종이용 본
              </a>
              에서 확인하세요.
            </p>
          ) : (
            <>
              <p>
                SVG를 브라우저에서 단독으로 열고 A4 용지에 여백 없이 실제 크기로 인쇄합니다. 자로 50 mm
                검사선을 재고, 맞지 않으면 배율을 고칩니다.
              </p>
              <p className="small">
                보정값 {number(delta)}°에서 열 숫자 전체의 꼬리 여유 하한은 {number(g.limit[1], 2)}{" "}
                mm입니다. 핀 위치나 재료가 달라지면 이 값도 변합니다.
              </p>
            </>
          )}
        </div>
        <div className="gridtable">
          <table className="narrow">
            <thead>
              <tr>
                <th>핀</th>
                <th>직선 mm</th>
                <th>시작 → 끝 mm</th>
                <th>회전</th>
              </tr>
            </thead>
            <tbody>
              {g.ops.map((o, i) => (
                <tr className={i === step ? "selected" : ""} key={i}>
                  <th>
                    <button
                      style={{ minHeight: 32, minWidth: 30 }}
                      className="link"
                      onClick={() => stepToStart(i)}
                    >
                      {i + 1}
                    </button>
                  </th>
                  <td>{number(o.span, 2)}</td>
                  <td>
                    {number(o.at, 2)} → {number(o.through, 2)}
                  </td>
                  <td>{signed(o.travel)}°</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="small">
            핀 번호를 누르면 해당 단계로 이동합니다. ＋는 반시계, −는 시계 방향입니다.
          </p>
        </div>
      </div>
    </>
  )
}

export function Waist() {
  const [n, move] = useState(20)
  const x = wire.press.steps
  const at = (n * 100) / 30,
    k = Math.floor(at),
    t = at - k
  const f = (i: number) => (1 - t) * x[k][i] + t * x[Math.min(100, k + 1)][i]
  return (
    <div className="board">
      <div className="stage">
        <img
          src={view("jig-press-" + n)}
          alt={"네 고정 핀 사이를 두 핀이 누르는 " + (n + 1) + "번째 상태"}
        />
      </div>
      <div className="pad">
        <h3>양쪽을 같은 만큼 움직이세요</h3>
        <Range
          label="허리 누르기"
          value={n}
          min={0}
          max={30}
          onChange={move}
          display={number((n / 30) * 100, 0) + "%"}
        />
        <Choices
          items={[0, 15, 30]}
          value={n}
          format={(x) => (x === 0 ? "펴짐" : x === 15 ? "중간" : "눌림")}
          label="누르는 단계"
          onChange={move}
        />
        <Figures
          items={[
            ["핀 중심 사이", number(2 * f(2), 2) + " mm"],
            ["선 표면 사이", number(f(3), 2) + " mm"],
            ["한쪽 핀 이동", number(10.5 - f(2), 2) + " mm"],
            ["한쪽 끝 이동", number(x[0][1] - f(1), 2) + " mm"],
          ]}
        />
        <p>
          허리 위아래로 핀 네 개를 고정합니다. 누르는 핀 두 개는 중심에서 각각 10.5 mm 떨어진 곳에서
          출발합니다. 위아래가 움직이도록 풀어 둡니다.
        </p>
        <small>
          가운데 각도의 진행률을 표시합니다. 최종 선 틈 1.27 mm는 하중을 받은 설계 상태의 값입니다. 놓고 난
          뒤에는 실측하세요.
        </small>
      </div>
    </div>
  )
}
