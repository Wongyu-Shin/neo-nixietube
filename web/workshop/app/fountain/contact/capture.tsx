"use client"
import { useMemo, useRef, useState } from "react"
import { signed, plan, number as fmt } from "../../paths"
import { Choices, Figures, Notes, Plan, Plans } from "../../ui"
import { analyze, parse, maxBytes, nominal, type Trace, type Settings } from "./recover"

const tags: Record<string, string> = {
  "top+": "위 +",
  "top-": "위 −",
  "bottom+": "아래 +",
  "bottom-": "아래 −",
}
const name = (id: string) => tags[id] ?? id.replace("blank", "비접촉 ").replace("sample", "시료 ")
type Runs = ReturnType<typeof analyze>
function Graph({ trace }: { trace: Trace }) {
  const t0 = trace[0][0],
    t1 = trace[trace.length - 1][0]
  let m = 0.01
  for (const [, a, b] of trace) m = Math.max(m, Math.abs(a), Math.abs(b))
  const X = (t: number) => 59 + (491 * (t - t0)) / (t1 - t0),
    Y = (v: number) => 125 - (88 * v) / m
  // Keep narrow pulses when reducing long traces to screen resolution.
  const path = (channel: number) => {
    let line = ""
    const step = Math.max(1, Math.ceil(trace.length / 850))
    for (let j = 0; j < trace.length; j += step) {
      let a = j,
        b = j
      for (let i = j + 1; i < j + step && i < trace.length; i++) {
        if (trace[i][channel] < trace[a][channel]) a = i
        if (trace[i][channel] > trace[b][channel]) b = i
      }
      for (const i of a === b ? [a] : [Math.min(a, b), Math.max(a, b)])
        line += (line ? "L" : "M") + X(trace[i][0]).toFixed(2) + "," + Y(trace[i][channel]).toFixed(2)
    }
    return line
  }
  return (
    <svg
      className="ctDrawing"
      viewBox="0 0 580 256"
      aria-label="시간에 따른 두 채널의 전압. 위 전극은 주황색 실선, 아래 전극은 푸른색 점선"
      role="img"
    >
      <path d={"M59 125H550 M" + X(0) + " 25V220 M59 37H550 M59 213H550"} stroke="#52585a" fill="none" />
      <g fill="#efe8de" fontSize="14">
        <text x="8" y="19">
          mV
        </text>
        {[m, 0, -m].map((v) => (
          <text key={v} x="51" y={Y(v) + 5} textAnchor="end">
            {fmt(v, 1)}
          </text>
        ))}
        <text x={X(0)} y="240" textAnchor="middle">
          0
        </text>
        <text x={X(t1 / 2)} y="240" textAnchor="middle">
          {fmt(t1 / 2, 1)}
        </text>
        <text x="550" y="240" textAnchor="end">
          {fmt(t1, 1)} ms
        </text>
      </g>
      <path d={path(1)} stroke="#ffa067" strokeWidth="2.4" fill="none" />
      <path d={path(2)} stroke="#79d5e5" strokeWidth="2.4" fill="none" strokeDasharray="7 3" />
    </svg>
  )
}
function Report({ run, eligible }: { run: Runs; eligible: boolean }) {
  const [selected, set] = useState("sample1")
  const line = run.trials.find((x) => x.name === selected) ?? run.trials[0]
  const r = run.result
  const issue = !run.valid
    ? "교정 불통과 · 부호와 단위, 용량과 저항을 확인하세요."
    : !r
      ? "두 채널의 교정 신호를 복원했습니다. 시료 기록은 없습니다."
      : !eligible && !run.demo
        ? "시료 조건을 확인할 때까지 유리의 전하량 판정을 보류합니다."
        : !r.clear
          ? "독립 시료 수나 신호 크기, 부호가 기준에 미달합니다."
          : !r.matched
            ? "합금과 유리의 전하 합이 허용 폭을 벗어났습니다. 다른 표면과 누설 경로를 확인하세요."
            : "세 시료 이상에서 같은 부호의 신호를 구별했습니다. 다음은 독립적인 힘 측정입니다."
  return (
    <div className="space">
      <div className="board">
        <div className="stage pad">
          <div className="ctChartRow">
            <span className="tag">
              {run.demo ? "합성 예제" : "사용자 파일"}　/　{name(line.name)}
            </span>
            <span className="small">{line.trace.length.toLocaleString("ko-KR")}점</span>
          </div>
          <Graph trace={line.trace} />
          <div className="ctChartRow">
            <b style={{ color: "#ffa067" }}>위 전극 ━</b>
            <b style={{ color: "#79d5e5" }}>아래 전극 ┄</b>
          </div>
          <Figures
            items={[
              ["위 신호", signed(line.top.total, 2) + " pC"],
              ["아래 신호", signed(line.bottom.total, 2) + " pC"],
            ]}
          />
          <p className="small">
            위 채널은 끝 전압의 변화로 {signed(line.top.stored, 2)} pC, 저항을 거친 양으로{" "}
            {signed(line.top.leak, 2)} pC를 읽었습니다. 비접촉 평균을 빼기 전의 신호입니다.
          </p>
        </div>
        <div className="pad">
          <h3>기록별 파형</h3>
          <label className="ctSelect">
            기록 선택
            <select value={line.name} onChange={(e) => set(e.target.value)}>
              {run.trials.map((t) => (
                <option key={t.name} value={t.name}>
                  {name(t.name)}
                </option>
              ))}
            </select>
          </label>
          {run.trials.length < 21 && (
            <Choices
              label="계측 기록"
              items={run.trials.map((t) => t.name)}
              value={line.name}
              onChange={set}
              format={name}
            />
          )}
          <div className="ctTable">
            <table>
              <caption>교정　·　차례로 한쪽에만 주입한 전하량 (pC)</caption>
              <thead>
                <tr>
                  <th>입력</th>
                  <th>목표</th>
                  <th>복원</th>
                  <th>다른 쪽</th>
                  <th>확인</th>
                </tr>
              </thead>
              <tbody>
                {run.checks.map((x) => (
                  <tr key={x.name}>
                    <th>{name(x.name)}</th>
                    <td>{signed(x.target, 1)}</td>
                    <td>{signed(x.primary, 1)}</td>
                    <td>{signed(x.cross, 1)}</td>
                    <td>{x.ok ? "통과" : "점검"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      <div className="ctOutcome" role="status">
        <div>
          <b>{run.demo ? "합성 데이터 해석" : "파일 해석"}</b>
          <p>{issue}</p>
        </div>
        {r && run.valid && (run.demo || eligible) && (
          <div>
            <Figures
              items={[
                ["구별 기준", fmt(r.noise, 2) + " µC/m²"],
                ["유리 평균", signed(r.density, 2) + " µC/m²"],
              ]}
            />
            <p className="small">
              {run.demo
                ? "파형을 만들 때 넣은 값은 +5.7, +6.0, +6.3 µC/m²입니다."
                : "평균은 시료별 추정값의 산술평균입니다."}{" "}
              기준에 못 미치면 평균을 다음 계산에 쓰지 않습니다.
            </p>
          </div>
        )}
      </div>
      {r && run.valid && (run.demo || eligible) && (
        <Notes title="비접촉 신호와 두 물체의 전하 수지">
          <p>
            비접촉 평균은 위 {signed(r.top, 2)} pC, 아래 {signed(r.lower, 2)} pC입니다. 두 전하량 합의 허용
            폭은 ±{fmt(r.balance, 2)} pC입니다.
          </p>
          <div className="ctTable">
            <table>
              <thead>
                <tr>
                  <th>시료</th>
                  <th>유리 pC</th>
                  <th>합금 pC</th>
                  <th>합계 pC</th>
                  <th>µC/m²</th>
                </tr>
              </thead>
              <tbody>
                {r.measured.map((x) => (
                  <tr key={x.name}>
                    <th>{name(x.name)}</th>
                    <td>{signed(x.glass, 2)}</td>
                    <td>{signed(x.metal, 2)}</td>
                    <td>{signed(x.sum, 2)}</td>
                    <td>{signed(x.density, 2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Notes>
      )}
    </div>
  )
}

export function Capture() {
  const [settings, set] = useState<Settings>(nominal)
  const [file, setFile] = useState<ReturnType<typeof parse> | null>(null),
    [error, bad] = useState(""),
    [busy, loading] = useState(false)
  const [eligible, ok] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const calculation = useMemo(() => {
    if (!file) return null
    try {
      return analyze(file, settings)
    } catch (e) {
      return (e as Error).message
    }
  }, [file, settings])
  function clear() {
    setFile(null)
    ok(false)
    bad("")
    if (input.current) input.current.value = ""
  }
  async function read(local?: File) {
    clear()
    loading(true)
    try {
      if (local && local.size > maxBytes) throw new Error("12 MB 이하의 CSV를 선택하세요.")
      const text = local
        ? await local.text()
        : await fetch(plan("contact-demo.csv")).then((r) => {
            if (!r.ok) throw new Error("예제를 읽지 못했습니다.")
            return r.text()
          })
      if (!local) set(nominal)
      setFile(parse(text))
    } catch (e) {
      bad((e as Error).message)
    } finally {
      loading(false)
    }
  }
  function parameter(key: keyof Settings, caption: string, side?: 0 | 1) {
    const value = settings[key]
    const num = typeof value === "number" ? value : value[side!]
    return (
      <label key={caption}>
        {caption}
        <input
          type="number"
          min="0"
          step="any"
          inputMode="decimal"
          value={num || ""}
          onChange={(e) => {
            const x = +e.target.value
            set({
              ...settings,
              [key]: typeof value === "number" ? x : value.map((y, i) => (i === side ? x : y)),
            })
          }}
        />
      </label>
    )
  }
  return (
    <>
      <div className="ctInput">
        <div className="stack">
          <div className="tag">브라우저 안에서 계산</div>
          <h3>먼저 합성 예제를 읽어 보세요</h3>
          <p>
            교정 기록 4개와 비접촉 기록 6개, 시료 기록 3개가 있습니다. 접촉 없이도 큰 전압이 보이도록 왕복
            신호를 더했습니다. 실제 합금 측정값은 들어 있지 않습니다.
          </p>
          <div className="actions">
            <button className="btn" type="button" disabled={busy} onClick={() => void read()}>
              합성 파형 분석
            </button>
            <button
              className="btn quiet"
              type="button"
              disabled={busy}
              onClick={() => input.current?.click()}
            >
              내 CSV 열기
            </button>
            {file && (
              <button className="btn quiet" type="button" disabled={busy} onClick={clear}>
                기록 지우기
              </button>
            )}
            <input
              type="file"
              ref={input}
              hidden
              accept=".csv,text/csv"
              aria-label="측정 파일"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void read(f)
              }}
            />
          </div>
          <Plans>
            <Plan file="contact-demo.csv">연습용 전압 파형</Plan>
            <Plan file="contact-meter.pdf">교정 회로와 확인표</Plan>
          </Plans>
        </div>
        <div className="stack">
          <h3>실제 기록을 열기 전</h3>
          <p>
            일정한 입력을 가했을 때 시간이 지나며 얼마나 줄어드는지 재서 회로의 총용량과 저항을 확인합니다.
            프로브 배율을 반영한 전극 쪽 mV를 넣으세요. 파일은 이 창 안에서만 처리합니다.
          </p>
          <Notes title="계측기와 입력 설정">
            <div className="ctParams">
              {parameter("c", "위 전체 용량 (nF)", 0)}
              {parameter("c", "아래 전체 용량 (nF)", 1)}
              {parameter("r", "위 저항 (MΩ)", 0)}
              {parameter("r", "아래 저항 (MΩ)", 1)}
              {parameter("cal", "위 교정 용량 (nF)", 0)}
              {parameter("cal", "아래 교정 용량 (nF)", 1)}
              {parameter("step", "교정 전압 변화량 (mV)")}
              {parameter("clip", "측정 한계 ± (mV)")}
              {parameter("lsb", "기록 한 눈금 (mV)")}
            </div>
            <button type="button" className="btn quiet" onClick={() => set(nominal)}>
              예제 설정으로
            </button>
          </Notes>
          {calculation && typeof calculation !== "string" && !calculation.demo && calculation.result && (
            <label className="ctCheck">
              <input type="checkbox" checked={eligible} onChange={(e) => ok(e.target.checked)} />
              <span>
                시료마다 새 유리와 양면 고리 전극을 썼습니다. 1 g, 아래 정지각 142°, 지름 5 mm의 깨끗한
                분리와 시작·종료 틈 2 mm를 대조했습니다. 접촉하는 동안에도 아래 유리의 접촉선이 움직이지
                않았음을 영상에서 확인했습니다.
              </span>
            </label>
          )}
        </div>
      </div>
      {(error || typeof calculation === "string") && (
        <p role="alert" className="note space">
          {error || String(calculation)}
        </p>
      )}
      {busy && <p role="status">기록을 읽는 중입니다.</p>}
      {calculation && typeof calculation !== "string" && <Report run={calculation} eligible={eligible} />}
    </>
  )
}
