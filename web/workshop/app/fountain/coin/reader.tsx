"use client"
import { useState } from "react"
import { Choices, Figures, Notes, Plans, Plan } from "../../ui"
import { plan, number as n, signed } from "../../paths"
import { Trace } from "../probe/reader"
import { titles, type Report } from "./check"
import { samples, readCoin } from "./survey"

const labels = samples.map(([id]) => id)
const lesson = {
  two: "계산한 동전 두 장입니다. 가까이 있을 때 주파수가 오르고 진동이 더 빨리 줄어듭니다.",
  empty: "다섯 번 모두 비운 상태입니다. 미세한 잡음이 있어도 R만 뚜렷이 오르지는 않습니다.",
  fixed: "S에서도 R의 높이를 유지했습니다. 위판을 올렸을 때의 차이가 사라지지 않습니다.",
  capacity:
    "비어 있는 상태에서 R을 읽을 때만 용량을 2.5% 작게 가정했습니다. 주파수만 보면 동전과 비슷합니다.",
  both: "동전이 없습니다. R에서만 용량을 2.5% 줄이고 저항을 0.20 Ω 더하자 두 기준을 모두 통과했습니다. 같은 결과의 원인이 여럿입니다.",
}
function Verdict({ data }: { data: Report }) {
  const { issues, rows, rise, delta, change, far, drift, empty } = data
  return (
    <div className="stack">
      <h3>
        {data.signal
          ? "가까운 도체의 응답과 일치합니다"
          : data.separated
            ? "주파수만 일치합니다"
            : "조건을 확인하세요"}
      </h3>
      <div className="gridtable">
        <table>
          <thead>
            <tr>
              <th>위치</th>
              <th>주파수 (kHz)</th>
              <th>감쇠율 (/s)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, corr }, j) => (
              <tr key={key}>
                <th>
                  {key}　{titles[j]}
                </th>
                <td>{n(corr.f, 3)}</td>
                <td>{n(corr.a * 1e6, 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Figures
        items={[
          ["가까이 놓은 변화", signed(delta, 1) + " Hz"],
          ["기준 대비", signed(rise, 2) + "%"],
          ["멀리 놓은 변화", signed(far, 2) + "%"],
          ["감쇠율 변화", signed(change, 0) + " /s"],
        ]}
      />
      <p>
        끝에서 처음을 뺀 차이는 {signed(drift, 2)}%입니다. 높여서 비웠을 때는 처음과 끝의 평균보다{" "}
        {signed(empty, 2)}% 달라졌습니다.
      </p>
      {issues.map((x) => (
        <p key={x} className="probeVerdict">
          {x}
        </p>
      ))}
      {data.separated && (
        <p className="probeVerdict">
          {data.signal
            ? "다른 원인도 이 두 조건을 통과할 수 있습니다. 전선을 그대로 두고 비금속 원판만 넣은 대조 시험을 한 번 더 하세요."
            : "감쇠율 증가가 500 /s에 못 미칩니다. 축전기와 단자가 움직이지 않는지 점검하고 처음부터 다시 기록하세요."}
        </p>
      )}
    </div>
  )
}

export function Reader() {
  const [source, select] = useState("계산 예제")
  const [choice, choose] = useState<(typeof labels)[number]>("two")
  const [busy, setBusy] = useState(false)
  const [mine, edit] = useState("")
  const [report, show] = useState<Report | null>(null)
  const [error, fail] = useState("")
  const example = source === "계산 예제"
  const clear = () => {
    fail("")
    show(null)
  }
  const file = "coin-" + choice + ".txt"
  const read = async () => {
    clear()
    setBusy(true)
    try {
      let data = mine
      if (example) {
        const r = await fetch(plan(file))
        if (!r.ok) throw Error("예제 파일을 열 수 없습니다. 연결을 확인하세요.")
        data = await r.text()
      }
      show(readCoin(data))
    } catch (e) {
      fail(e instanceof Error ? e.message : "기록을 읽을 수 없습니다.")
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="pair">
      <div className="stack">
        <fieldset className="coinSource stack" disabled={busy}>
          <Choices
            label="읽을 기록"
            items={["계산 예제", "내 기록"]}
            value={source}
            onChange={(v) => {
              select(v)
              clear()
            }}
          />
          {example ? (
            <>
              <Choices
                label="동전 예제"
                items={labels}
                format={(id) => samples.find(([i]) => id === i)![1]}
                value={choice}
                onChange={(v) => {
                  clear()
                  choose(v)
                }}
              />
              <p>{lesson[choice]}</p>
            </>
          ) : (
            <>
              <label className="probeInput">
                COIN1,Q부터 END,U까지
                <textarea
                  value={mine}
                  rows={6}
                  spellCheck={false}
                  placeholder={"COIN1,Q,512\n0,1027,1028\n…\nEND,U"}
                  onChange={(e) => {
                    edit(e.target.value)
                    clear()
                  }}
                />
              </label>
              <p className="small">
                이 창 안에서만 계산합니다. 시각 표시, 설명과 이전 시험은 빼고 붙여 넣으세요. Q~U를 모두
                읽어야 비교합니다.
              </p>
            </>
          )}
          <button type="button" className="btn" onClick={read}>
            {busy ? "읽는 중" : example ? "선택한 예제 판독" : "내 기록 판독"}
          </button>
        </fieldset>
        {error && (
          <p role="alert" className="probeVerdict">
            {error}
          </p>
        )}
        {report && <Trace results={report.rows} />}
        <Notes title="예제 다섯 개의 합성 기록 받기">
          <Plans>
            {samples.map(([id, what]) => (
              <Plan key={id} file={"coin-" + id + ".txt"}>
                {what}
              </Plan>
            ))}
          </Plans>
        </Notes>
      </div>
      <div aria-live="polite">
        {report ? (
          <Verdict data={report} />
        ) : (
          <div className="stack">
            <h3>동전 두 장과 마지막 예제를 비교하세요</h3>
            <p>
              둘 다 가까이 댔을 때처럼 주파수가 오르고 진동이 빨리 사라집니다. 같은 결과라도 마지막 예제에는
              동전이 전혀 없습니다.
            </p>
            <p>
              기록을 바꾸면 이전 결과가 사라집니다. 판독을 누르면 다섯 위치의 수치와 각 신호에서 잰 192점을
              볼 수 있습니다.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
