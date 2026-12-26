"use client"

import { useState } from "react"
import { Choices, Figures, Plans, Plan } from "../../ui"
import { number as n, signed, plan } from "../../paths"
import { analyse, judge, matched, type Reading, type Result } from "./estimate"
import { files, labels } from "./bench"

type Mode = "도안 예제" | "내 기록"
type Entry = { error: string; result?: Result }
const clear: Entry[] = [{ error: "" }, { error: "" }, { error: "" }, { error: "" }]
const empty = ["", "", "", ""]
const steps = [0, 1, 2, 3]
const asPercent = (s: number) => n(Math.abs(100 * s), 2) + "%"
const locations = ["오른쪽 +10", "가운데 0", "왼쪽 −10", "오른쪽 +10"]

function entry(data: string): Entry {
  try {
    return { error: "", result: analyse(data) }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "형식을 확인하세요." }
  }
}

export function Trace({ results }: { results: Reading[] }) {
  const names = results.map((q) => q.key)
  const [key, change] = useState<string>(names[0])
  const { raw, corr, pair } = results.find((q) => q.key === key) ?? results[0]
  const toY = (value: number) => 112 - (86 * (value - corr.base)) / limit
  const limit = Math.max(
    10,
    Math.ceil(Math.max(...raw.concat(corr.fitted).map((v) => Math.abs(v - corr.base))) / 5) * 5,
  )
  const toX = (j: number) => 54 + (516 * j) / 191
  const points = (v: number[]) => v.map((z, i) => toX(i) + "," + toY(z)).join(" ")
  return (
    <div className="stack">
      <Choices label="볼 파형" items={names} value={key} onChange={change} />
      <svg
        role="img"
        aria-label={key + " 신호의 네 번 평균을 점으로, 진동 계산을 선으로 그렸습니다."}
        viewBox="0 0 594 256"
        className="pulseTrace"
      >
        {[0, 48, 96, 144, 191].map((v) => (
          <g key={v}>
            <path d={"M" + toX(v) + " 26V198"} stroke="currentColor" opacity=".15" />
            <text x={toX(v)} y="224" textAnchor="middle">
              {v}
            </text>
          </g>
        ))}
        {[-limit, 0, limit].map((v) => (
          <g key={v}>
            <path
              d={"M54 " + toY(corr.base + v) + "h516"}
              stroke="currentColor"
              opacity={v === 0 ? 0.45 : 0.15}
            />
            <text x={45} y={toY(corr.base + v) + 5} textAnchor="end">
              {signed(v, 0)}
            </text>
          </g>
        ))}
        <text x="310" y="250" textAnchor="middle">
          첫 표본부터 지난 시간 (µs)
        </text>
        <polyline fill="none" stroke="#da5825" points={points(corr.fitted)} strokeWidth="2.3" />
        {raw.map((r, j) => (
          <circle key={j} cx={toX(j)} cy={toY(r)} r="1.95" fill="currentColor" />
        ))}
      </svg>
      <p className="small">
        전압을 읽은 숫자에서 기준값 {n(corr.base, 1)}을 뺀 값입니다. 점은 네 번의 평균, 주황 선은 크기가
        점점 줄어드는 진동을 맞춘 결과입니다.
      </p>
      <Figures
        items={[
          ["첫 두 번", n(pair[0].f, 3) + " kHz"],
          ["뒤 두 번", n(pair[1].f, 3) + " kHz"],
          ["평균 파형의 주파수", n(corr.f, 3) + " kHz"],
          ["추정한 L", n(corr.microH, 2) + " µH"],
          ["감쇠율", n(corr.a * 1e6, 0) + " /s"],
          ["선에서 벗어난 크기", n(corr.noise, 2) + " 칸"],
        ]}
      />
    </div>
  )
}

function Report({ rows, demo }: { rows: Entry[]; demo: boolean }) {
  const results = rows.flatMap((r) => (r.result ? [r.result] : []))
  const ready = results.length === 4
  const feedback = ready ? judge(results) : "네 위치 중 " + results.length + "곳을 읽었습니다."
  return (
    <div className="stack">
      <h3>{demo ? "예제 판독" : "붙여 넣은 기록"}</h3>
      <div className="gridtable">
        <table>
          <thead>
            <tr>
              <th>아래 코일</th>
              <th>오른쪽</th>
              <th>왼쪽</th>
              <th>차이</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ result: r, error }, i) => (
              <tr key={i}>
                <th>{i === 3 ? "높임" : labels[i]}</th>
                {r && !r.issues.length ? (
                  <>
                    <td>{asPercent(r.right)}</td>
                    <td>{asPercent(r.left)}</td>
                    <td>{signed(100 * r.diff, 2)}%p</td>
                  </>
                ) : (
                  <td colSpan={3}>{error ? "입력 확인" : r ? "파형 확인" : "대기"}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div aria-live="polite" className="probeVerdict">
        <p>
          <strong>
            {demo ? "합성 신호 · " : ""}
            {feedback}
          </strong>
        </p>
        {feedback === matched && (
          <p>
            위판을 올렸을 때도 두 자리 모두 1.2% 이하였습니다. 배선 자체의 영향이 높이와 함께 줄어드는
            경우도 있으므로, 선을 고정하고 다른 순서로 한 번 더 확인하세요.
          </p>
        )}
      </div>
      <p>
        오른쪽은 A와 B, 왼쪽은 C와 D에서 구한 비율의 절댓값입니다. 오른쪽에서 왼쪽을 뺀 값이 가운데에서
        작아지고 반대편에서 부호가 바뀌는지 봅니다.
      </p>
    </div>
  )
}

export function Reader() {
  const [mode, select] = useState<Mode>("도안 예제")
  const [texts, setText] = useState(empty),
    [rows, setRows] = useState(clear)
  const [slot, pick] = useState(0)
  const [examples, setExamples] = useState<Entry[]>(clear)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(false)
  const demo = mode === "도안 예제"
  const display = demo ? examples : rows
  const { result, error } = display[slot]
  async function load() {
    setBusy(true)
    setFailure(false)
    try {
      const entries = await Promise.all(
        files.map(async (name) => {
          const r = await fetch(plan(name))
          if (!r.ok) throw Error()
          return entry(await r.text())
        }),
      )
      setExamples(entries)
    } catch {
      setFailure(true)
    } finally {
      setBusy(false)
    }
  }
  function patch(v: Entry) {
    setRows(rows.map((r, i) => (i === slot ? v : r)))
  }
  return (
    <>
      <div className="pair">
        <div className="stack">
          <Choices
            label="기록 출처"
            items={["도안 예제", "내 기록"] as const}
            value={mode}
            onChange={select}
          />
          {demo ? (
            <>
              <p>
                회로의 시간 응답에 잡음을 더한 모의 기록입니다. 버튼을 누르면 A~D가 모두 든 파일 네 개를
                읽습니다. 내 기록과는 따로 보관합니다.
              </p>
              <button className="btn" type="button" disabled={busy} onClick={load}>
                {busy ? "읽는 중" : "예제 네 곳 읽기"}
              </button>
              {failure && <p role="alert">예제 파일을 열지 못했습니다. 연결 후 다시 시도하세요.</p>}
            </>
          ) : (
            <p>
              한 위치에서 받은 A, B, C, D를 한 칸에 모읍니다. 다른 칸으로 옮겨도 입력이 유지됩니다. 이
              페이지를 벗어나기 전에 원본을 직접 보관하세요. 기록은 이 브라우저에서만 계산합니다.
            </p>
          )}
          <Choices
            label="기록 위치"
            items={steps}
            value={slot}
            onChange={pick}
            format={(i) => (i === 3 ? "30 mm 높임" : labels[i])}
          />
          <h3>
            W1 {locations[slot]} · 중심 간 높이 {slot === 3 ? "46.2" : "16.2"} mm
          </h3>
          {!demo && (
            <>
              <label className="probeInput">
                이 위치의 A~D 네 묶음
                <textarea
                  rows={7}
                  wrap="off"
                  spellCheck={false}
                  autoComplete="off"
                  placeholder={"RING1,A,512\n0,1016,1017\n…\nEND,D"}
                  value={texts[slot]}
                  onChange={(e) => {
                    setText(texts.map((v, i) => (slot === i ? e.target.value : v)))
                    patch({ error: "" })
                  }}
                />
              </label>
              <button className="btn" type="button" onClick={() => patch(entry(texts[slot]))}>
                이 위치 판독
              </button>
            </>
          )}
          {error && (
            <p role="alert" className="probeVerdict">
              {error}
            </p>
          )}
          {result?.issues.map((z) => (
            <p key={z} role="alert" className="probeVerdict">
              {z}
            </p>
          ))}
        </div>
        <Report rows={display} demo={demo} />
      </div>
      {result && (
        <div className="pair space">
          <Trace results={result.results} />
          <div className="stack">
            <h3>
              {demo ? "예제" : "입력"} · {labels[slot]}
            </h3>
            <div className="gridtable">
              <table>
                <thead>
                  <tr>
                    <th>묶음</th>
                    <th>주파수</th>
                    <th>추정 L</th>
                    <th>반복 차이</th>
                  </tr>
                </thead>
                <tbody>
                  {result.results.map(({ key, corr, pair }) => (
                    <tr key={key}>
                      <th>{key}</th>
                      <td>{n(corr.f, 3)} kHz</td>
                      <td>{n(corr.microH, 2)} µH</td>
                      <td>{n((100 * Math.abs(pair[0].f - pair[1].f)) / corr.f, 2)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>
              먼저 진동이 보이는지 살핍니다. 나중에 크기가 작아져 점이 가지런하지 않아도 초반의 선을 잘
              따르고 두 번씩 묶어 얻은 주파수가 비슷해야 합니다.
            </p>
            <p>
              반복 차이가 0.6%보다 크면 기록을 보류합니다. USB를 뽑고 고정되지 않은 단자나 다른 자리에 닿은
              선을 찾으세요. 전원이나 전류를 올려 해결하지 않습니다.
            </p>
          </div>
        </div>
      )}
      <Plans>
        {files.map((file, i) => (
          <Plan file={file} key={file}>
            예제 · {labels[i]}
          </Plan>
        ))}
      </Plans>
    </>
  )
}
