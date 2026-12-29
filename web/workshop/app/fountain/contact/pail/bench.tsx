"use client"
import { useState } from "react"
import { Choices, Figures, Range } from "../../../ui"
import { Model } from "../../../model"
import { number as fmt, signed } from "../../../paths"
import capture from "../../../data/pail.json"
import trials from "../../../data/pailCircuit.json"
import { blank, example, labels, record, reduce, samples, times } from "./measure"

const poses = ["앞면 열기", "조립", "펼치기"]
export function Depth() {
  const [pose, select] = useState(poses[0]),
    [eps, set] = useState(7),
    [depth, move] = useState(40)
  const data = capture.filter((x) => x.eps === eps)
  const miss = data.find((x) => x.depth === depth)!.miss
  return (
    <div className="board ctObject">
      <div className="stage">
        <Model kind="pail" mode={pose} lift={depth} />
        <p className="small">
          주황색 원은 전하가 남을 것으로 가정한 위치입니다. 유리에는 표시하지 않습니다. 실제 상자는 앞면까지
          닫고 위쪽만 엽니다.
        </p>
      </div>
      <div className="pad">
        <Choices label="전하 상자 보기" items={poses} value={pose} onChange={select} />
        <h4>안쪽 상자 입구에서 원 중심까지</h4>
        <Choices
          label="들어간 깊이"
          items={data.map((x) => x.depth)}
          value={depth}
          onChange={move}
          format={(v) => v + " mm"}
        />
        <h4>슬라이드의 상대유전율 가정</h4>
        <Choices
          label="슬라이드 상대유전율"
          items={[1, 4.6, 7, 10]}
          value={eps}
          onChange={set}
          format={(v) => (v === 1 ? "빈 공간" : String(v))}
        />
        <Figures
          items={[
            ["입구 손실 상한 추정", fmt(100 * miss, 2) + "%"],
            ["바닥까지", 60 - depth + " mm"],
          ]}
        />
        <p className="small">
          지름 5 mm 안에서 부호가 한 가지이고 상자 밖에서는 신호가 0일 때의 계산입니다. 상대유전율은 같은
          전기장에 대한 분극의 크기와 관련됩니다. 빈 공간은 유리를 뺀 검산 조건입니다.
        </p>
      </div>
    </div>
  )
}

export function Loss() {
  const [power, P] = useState(1),
    [delay, D] = useState(2),
    [charge, Q] = useState(100)
  const tau = 10 ** power,
    ratio = Math.exp(-delay / tau)
  const line = Array.from({ length: 201 }, (_, i) => [49 + i * 1.92, 199 - 158 * Math.exp(-i / 20 / tau)])
  const x = 49 + delay * 38.4,
    y = 199 - 158 * ratio
  return (
    <div className="board">
      <div className="stage">
        <svg
          role="img"
          aria-label="전하가 지수적으로 줄어들 때 꺼내서 읽기까지 남는 비율"
          viewBox="0 0 460 244"
          className="ctDrawing"
        >
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <path d={"M49 " + (199 - v * 1.58) + "H433"} stroke="#55585a" strokeDasharray="3 4" />
              <text x={37} y={204 - v * 1.58} fill="#bbb" fontSize={14} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <text x="49" y="19" fill="#ddd" fontSize={15}>
            남은 전하 (%)
          </text>
          {[0, 2, 4, 6, 8, 10].map((t) => (
            <text x={49 + 38.4 * t} y="222" fill="#ddd" fontSize={14} textAnchor="middle" key={t}>
              {t} s
            </text>
          ))}
          <path
            d={"M" + line.map((p) => p.join(" ")).join("L")}
            fill="none"
            stroke="#f89958"
            strokeWidth={3}
          />
          <path d={"M" + x + " 199V" + y + "H49"} stroke="#96d5ca" strokeWidth={1.6} fill="none" />
          <circle cx={x} cy={y} r={6} fill="#96d5ca" />
        </svg>
        <p className="small">
          처음 전하량의 약 37%가 남기까지 걸리는 시간을 τ라고 둡니다. 유리에서 재지 않은 가정값입니다.
          실제로는 부호가 섞이거나 불연속적인 방전도 일어날 수 있습니다.
        </p>
      </div>
      <div className="pad">
        <Range
          label="처음 전하량"
          min={10}
          max={200}
          step={5}
          value={charge}
          onChange={Q}
          display={charge + " pC"}
        />
        <Range
          label="감쇠 시간 τ"
          min={-1}
          max={2}
          step={0.05}
          value={power}
          onChange={P}
          display={fmt(tau, 2) + " s"}
        />
        <Range
          label="떨어진 뒤 지연"
          min={0}
          max={10}
          step={0.1}
          value={delay}
          onChange={D}
          display={fmt(delay) + " s"}
        />
        <Figures
          items={[
            ["남은 비율", fmt(ratio * 100, 2) + "%"],
            ["상자에 넣을 때", fmt(ratio * charge, 2) + " pC"],
          ]}
        />
        <p className="small">
          Q(t) = Q(0) × exp(−t/τ). 회로에 도달한 뒤의 손실은 별도입니다. τ를 모르는 실제 기록을 거꾸로
          부풀리지 않습니다.
        </p>
      </div>
    </div>
  )
}

const scenarios: Record<string, string> = {
  nominal: "기준 회로",
  low_battery: "건전지 합계 3.5 V",
  high_battery: "건전지 합계 4.8 V",
  large_foil: "배선 용량 500 pF",
  small_foil: "배선 용량 20 pF",
  high_bias: "입력 오차 +20 pA",
  low_bias: "입력 오차 −20 pA",
  small_cf: "피드백 0.95 nF",
  large_cf: "피드백 1.05 nF",
  small_ck: "교정 0.95 nF를 1로 입력",
  large_ck: "교정 1.05 nF를 1로 입력",
  both_100G: "두 축전기 모두 100 GΩ",
  cf_10G: "피드백만 10 GΩ",
  ck_10G: "교정만 10 GΩ",
  both_10G: "두 축전기 모두 10 GΩ",
  board_1G: "기판 누설 1 GΩ",
}
const exercise = ["회로 예제", "내 측정값"]
const polar = ["+100 pC", "−100 pC"]

export function Readout() {
  const [mode, setMode] = useState(exercise[0]),
    [name, pick] = useState("nominal"),
    [pol, flip] = useState(polar[0])
  const [draft, setDraft] = useState(blank)
  const demo = mode === exercise[0]
  const entry = demo ? example(trials.find((v) => v.key === name)!, pol === polar[1]) : draft
  let val, issue
  try {
    val = reduce(entry)
  } catch (e) {
    issue = String((e as Error).message)
  }
  function cell(title: string, col: number, row?: number) {
    return (
      <input
        key={col}
        aria-label={title}
        type="text"
        maxLength={16}
        autoComplete="off"
        readOnly={demo}
        value={row === undefined ? entry.settings[col] : entry.rows[row][col]}
        onChange={(e) => {
          const next = structuredClone(draft)
          const f = row === undefined ? next.settings : next.rows[row]
          f[col] = e.target.value.replaceAll("−", "-")
          setDraft(next)
        }}
      />
    )
  }
  function download() {
    const el = document.createElement("a")
    el.href =
      "data:text/csv;charset=utf-8," +
      encodeURIComponent(record(entry, demo ? "SPICE " + name + " " + pol : "manual"))
    el.download = demo ? "pail-simulation.csv" : "pail-observations.csv"
    el.click()
  }
  return (
    <div className="plReader">
      <div className="plTools">
        <Choices items={exercise} label="데이터 출처" value={mode} onChange={setMode} />
        {demo ? (
          <>
            <label className="ctSelect">
              모의실험 조건
              <select value={name} onChange={(e) => pick(e.target.value)}>
                {trials.map((t) => (
                  <option key={t.key} value={t.key}>
                    {scenarios[t.key]}
                  </option>
                ))}
              </select>
            </label>
            <Choices label="예제 전하" items={polar} value={pol} onChange={flip} />
          </>
        ) : (
          <button type="button" className="btn quiet" onClick={() => setDraft(blank())}>
            입력 비우기
          </button>
        )}
      </div>
      <p className="small">
        {demo
          ? "ngspice 회로 계산입니다. 상자에 유도된 양을 미리 정했고 대조 두 번과 시료 전은 같은 무입력 계산을 씁니다."
          : "종이에 적은 전압을 mV로 입력하세요. 칸을 바꿔도 서버로 전송하지 않습니다. 창을 닫기 전에 CSV로 저장하세요."}
      </p>
      <div className="ctParams plSettings">
        {labels.map((v, i) => (
          <label key={i}>
            {v}
            {cell(v, i)}
          </label>
        ))}
      </div>
      <div className="plForm">
        <div className="plHead">
          <b>기록</b>
          {times.map((t) => (
            <b key={t}>{t}</b>
          ))}
        </div>
        {samples.map((title, i) => (
          <div key={i} className="plRow">
            <b>{title}</b>
            {times.map((t, j) => (
              <label key={j}>
                <span>{t}</span>
                {cell(title + " " + t, j, i)}
              </label>
            ))}
          </div>
        ))}
      </div>
      {val ? (
        <div className="plResult" aria-live="polite">
          <div>
            <div className="tag">
              {demo ? "계산 예제" : "입력한 한 쌍"}　/　
              {val.warnings.length ? "판독 보류" : "대조를 뺀 차이"}
            </div>
            <h3>{signed(val.charge, 2)} pC</h3>
            {val.warnings.length ? (
              <ul>
                {val.warnings.map((v) => (
                  <li key={v}>{v}</li>
                ))}
              </ul>
            ) : (
              <p>
                한 쌍에서 관찰한 순전하의 차이입니다. 반복 측정과 무접촉 대조가 더 필요합니다. 전하 밀도나
                발광 여부를 이 값만으로 정할 수 없습니다.
              </p>
            )}
            <button type="button" className="btn quiet" onClick={download}>
              {demo ? "예제" : "입력값"} CSV 저장
            </button>
          </div>
          <div>
            <Figures
              items={[
                ["평균 감도", fmt(val.k, 3) + " mV/pC"],
                ["최대 복귀 차이", fmt(val.drift, 2) + " mV"],
                ["대조 변화", signed(val.control, 2) + " pC"],
                ["구별 기준", fmt(val.limit, 2) + " pC"],
              ]}
            />
            <p className="small">
              머무는 동안의 변화량은 시료 후 {signed(val.views[5].shift, 2)} mV, 양의 교정{" "}
              {signed(val.views[0].shift, 2)} mV입니다. 직선으로 변하는 영점은 뺐습니다.
            </p>
          </div>
        </div>
      ) : (
        <p role="status" className="note">
          {issue}
        </p>
      )}
    </div>
  )
}
