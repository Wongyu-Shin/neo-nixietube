"use client"
import { useState } from "react"
import { Model } from "../../model"
import { Choices, Figures, Range } from "../../ui"
import { number as n } from "../../paths"
import data from "../../data/coin.json"
import { regular, compare, height, steps, type Size } from "./survey"
import { positions } from "./check"

const modes = ["덮개 열기", "덮개 닫기", "동전 확대"] as const
const sizes: Record<keyof Size, string> = {
  base: "아래판부터 첫 선 밑면",
  bundle: "감은 선 뭉치의 두께",
  cap: "윗고리와 테이프 높이",
  board: "종이 포함 위판 두께",
}
const defaults = { base: "1", bundle: "6.6", cap: "1", board: "1" }
const mm = (v: number) => n(v, 2) + " mm"
export function Procedure() {
  const [stage, select] = useState("R")
  const [mode, show] = useState<(typeof modes)[number]>("덮개 열기")
  const high = stage === "S" || stage === "T"
  const full = stage === "S" || stage === "R"
  const change = full ? compare(2, high ? 39.6 : 9.6).shift : 0
  const action = [
    "빈 받침에서 회로 고유의 진동을 읽습니다. 이 값이 모든 비교의 출발점입니다.",
    "동전 두 장을 넣습니다. 가까운 도체에서 유도된 전류가 자속 변화를 방해해 주기가 짧아지는지 봅니다.",
    "동전은 그대로 두고 위판만 30 mm 높입니다. 동전의 영향이 작아져야 합니다.",
    "위판은 그대로 두고 동전만 뺍니다. 높이 자체가 신호를 바꿨는지 확인합니다.",
    "빈 위판을 처음 높이로 돌립니다. Q와 달라졌다면 온도나 접속이 달라졌을 수 있습니다.",
  ]
  return (
    <div className="pair center">
      <div className="stack">
        <Model kind="coin" digit={full ? 2 : 0} mode={mode} lift={high ? 30 : 0} />
        <Choices items={modes} value={mode} onChange={show} label="동전 받침 보기" />
        <p className="small">
          {mode === "동전 확대"
            ? full
              ? "두 장을 위로 띄워 두께와 턱을 보여 줍니다. 측정할 때는 두 장을 포개고 덮개를 고정하세요."
              : "동전이 없는 지름 25.4 mm의 구멍입니다. 턱을 위판에 고정합니다."
            : mode === "덮개 닫기"
              ? "높이를 바꾸기 전에 절연 덮개와 기둥이 단단히 고정됐는지 확인합니다."
              : "두 장이 들어가면 지름 24 mm, 두께 3.2 mm로 그립니다. 그림에서는 덮개를 뺐습니다."}
        </p>
      </div>
      <div className="stack">
        <Choices label="다섯 위치" items={positions} value={stage} onChange={select} />
        <h3>
          {stage}　{steps[positions.indexOf(stage)]}
        </h3>
        <p>{action[positions.indexOf(stage)]}</p>
        <Figures
          items={[
            ["아래판 윗면부터 위판 윗면", high ? "47.2 mm" : "17.2 mm"],
            ["권선 윗면에서 위판 윗면", high ? "39.6 mm" : "9.6 mm"],
            ["예상 주파수", n((data.hz + change) / 1000, 3) + " kHz"],
            ["Q에서 달라지는 양", n(change, 1) + " Hz"],
          ]}
        />
        <p className="small">
          보드에 들어가는 명령은 선택한 영문 한 글자입니다. 수치는 잡음을 넣기 전의 계산값입니다. 매번 USB를
          뽑은 상태에서 위치를 바꾸세요.
        </p>
        <div>
          <button
            className="btn quiet"
            type="button"
            onClick={() => select(positions[(positions.indexOf(stage) + 1) % 5])}
          >
            {stage === "U" ? "처음 위치로" : "다음 위치로"}
          </button>
        </div>
      </div>
    </div>
  )
}

export function Spacer() {
  const [q, set] = useState(defaults)
  const result = height({
    base: Number(q.base),
    bundle: Number(q.bundle),
    board: Number(q.board),
    cap: Number(q.cap),
  })
  return (
    <div className="pair">
      <div className="stack">
        <h3>재료의 실제 두께를 입력하세요</h3>
        <p>
          모두 mm 단위입니다. 첫 선을 받치는 밑판과 그 아래의 접착층을 합쳐 첫 칸에 넣습니다. 맨 위 선에서
          가장 높은 부분까지가 세 번째 칸입니다.
        </p>
        <div className="probeDims">
          {(Object.keys(regular) as (keyof Size)[]).map((k) => (
            <label key={k}>
              {sizes[k]}
              <input
                type="number"
                inputMode="decimal"
                min=".01"
                step=".01"
                value={q[k]}
                onChange={(e) => set({ ...q, [k]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <button type="button" className="btn quiet" onClick={() => set(defaults)}>
          두께 초기화
        </button>
      </div>
      <div className="stack" aria-live="polite">
        <h3>아래판 위에 놓을 기둥 네 개의 높이</h3>
        {result ? (
          <>
            <Figures
              items={[
                ["기본 기둥", mm(result.post)],
                ["높인 기둥", mm(result.high)],
                ["두 판의 윗면 사이", mm(result.top)],
                ["아래쪽 부품 위 공간", mm(result.clearance)],
              ]}
            />
            <p>
              {result.blocked
                ? "기둥 또는 위판이 코일과 겹칩니다. 전원을 분리하고 더 얇고 단단한 위판을 고르세요."
                : "기둥 높이는 밑판, 감은 선 두께와 9.6 mm를 더하고 위판 두께를 뺀 값입니다. 앞뒤에서 잰 높이가 다르면 위판과 기둥을 다시 고정합니다."}
            </p>
          </>
        ) : (
          <p>빈칸 없이 양수를 넣으세요.</p>
        )}
        <p className="small">
          목표 간격 9.6 mm를 유지하기 위한 계산입니다. 위의 3D는 도안 치수로 유지됩니다.
        </p>
      </div>
    </div>
  )
}

const counts = [1, 2, 3, 4, 5, 6]
export function Sensitivity() {
  const [coins, pick] = useState(2),
    [index, set] = useState(data.gaps.indexOf(9.6))
  const gap = data.gaps[index]
  const wet = compare(0, gap),
    dry = compare(coins, gap)
  const rows = counts.map((k) => compare(k, gap))
  const pct = (x: number, y: number) => n((100 * x) / y, 1) + "%"
  return (
    <div className="stack">
      <div className="pair">
        <div className="stack">
          <h3>두 조건에서 합금에 가장 가까운 장수</h3>
          <Range
            label="선 뭉치와 시편 사이"
            min={0}
            max={data.gaps.length - 1}
            value={index}
            display={n(gap, 1) + " mm"}
            onChange={set}
          />
          <Choices
            label="계산할 장수"
            items={counts}
            value={coins}
            onChange={pick}
            format={(v) => v + "장"}
          />
          <p>
            이 계산에서만 한 장부터 여섯 장까지 비교합니다. 도안의 턱과 덮개는 두 장을 기준으로
            만들었습니다.
          </p>
          <div className="coinRuler">
            {(["shift", "force"] as const).map((key, k) => {
              const max = Math.max(...rows.map((v) => v[key]), wet[key]) * 1.21
              const near = counts.reduce((a, b) =>
                Math.abs(rows[a - 1][key] - wet[key]) < Math.abs(rows[b - 1][key] - wet[key]) ? a : b,
              )
              return (
                <div key={key}>
                  <h4>
                    {k ? "위로 미는 힘" : "주파수 변화"} · {near}장
                  </h4>
                  {["합금", ...counts.map((j) => j + "장")].map((tag, i) => (
                    <div key={tag} data-highlight={i === 0 ? "alloy" : i === coins ? "chosen" : "rest"}>
                      <span>{tag}</span>
                      <i>
                        <b style={{ width: (100 * (i ? rows[i - 1] : wet)[key]) / max + "%" }} />
                        <em style={{ left: (100 * wet[key]) / max + "%" }} />
                      </i>
                    </div>
                  ))}
                </div>
              )
            })}
          </div>
          <p className="small">
            가는 세로선은 합금 16 g의 해당 값입니다. 동전을 더 쌓아도 위에 있는 동전은 코일에서 점점
            멀어집니다.
          </p>
        </div>
        <div className="stack">
          <h3>{coins}장을 놓은 계산과 합금 16 g의 비율</h3>
          <Figures
            items={[
              ["주파수 변화의 비", pct(dry.shift, wet.shift)],
              ["힘의 비", pct(dry.force, wet.force)],
            ]}
          />
          <div className="gridtable">
            <table>
              <thead>
                <tr>
                  <th>비교 항목</th>
                  <th>합금 16 g</th>
                  <th>동전 {coins}장</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["변화량 (Hz)", "shift", 1],
                    ["감쇠 증가 (/s)", "decay", 0],
                    ["힘 (mN/A²)", "force", 5],
                    ["내부 손실 (W/A²)", "warm", 5],
                    ["35 kHz 내부 손실", "warm35", 5],
                    ["35 kHz 저항 변화", "real35", 5],
                  ] as const
                ).map(([tag, k, d]) => (
                  <tr key={k}>
                    <th>{tag}</th>
                    <td>{n(wet[k], d)}</td>
                    <td>{n(dry[k], d)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            처음 두 줄은 220 nF를 연결하고 전류 자극이 끝난 뒤의 변화입니다. 다음 두 줄은 주파수를 4.5 kHz에
            고정하고 전류 실효값의 제곱으로 나눈 수치입니다. 실제 USB 회로는 진동을 읽을 만큼의 작은 전류만
            흘립니다.
          </p>
          <p>
            마지막 두 줄은 35 kHz에서의 W/A²와 Ω입니다. 금속을 가까이 대면 코일 안의 손실도 바뀝니다. 회로
            전체에서 늘어난 저항만으로 시편이 뜨거워지는 정도를 계산할 수 없습니다.
          </p>
        </div>
      </div>
    </div>
  )
}
