"use client"

import { useState } from "react"
import { Choices, Range, Figures, Notes, Out, Plan, Plans } from "../../ui"
import { number as n, signed } from "../../paths"
import {
  analyze,
  arrangements,
  bounds,
  captions,
  cases,
  readings,
  decode,
  example,
  ratioRange,
} from "./readout"

const palette = ["#a93d11", "#217f7b", "#805095", "#80621b"]
const names = [
  ["동", "북", "서", "남"],
  ["동 아래", "서 아래", "동 위", "서 위"],
]
function Chart({ index, c }: { index: number; c: number }) {
  const table = readings[index].measurements[c]
  const [point, set] = useState(0)
  const avg = palette.map((_, k) => table.reduce((a, row) => a + row[k] / table.length, 0))
  const values = table.map((row) => row.map((v, k) => v - avg[k]))
  const max = Math.max(...values.flat().map(Math.abs)) * 1.04
  const x = (i: number) => 35 + (320 * i) / 48,
    y = (v: number) => 124 - (v / max) * 90
  return (
    <div className="orChart">
      <svg
        className="orPlot"
        viewBox="0 0 372 256"
        role="img"
        aria-label="한 바퀴 동안 각 측정 전극에 유도된 전하의 평균 대비 변화"
      >
        <text x="10" y="15">
          평균에서 벗어난 양 · pC
        </text>
        {[-1, 0, 1].map((v) => (
          <g key={v}>
            <path d={"M35 " + y(max * v) + "H355"} stroke="currentColor" opacity={0.22} />
            <text x="31" y={y(max * v) + 5} fontSize="12" textAnchor="end">
              {n(max * v, max < 0.1 ? 2 : 1)}
            </text>
          </g>
        ))}
        {[0, 12, 24, 36, 48].map((i) => (
          <text key={i} x={x(i)} y="237" textAnchor="middle">
            {n((i / 48 / 6.2) * 1000, 0)}
          </text>
        ))}
        <text x="338" y="254">
          ms
        </text>
        {palette.map((col, k) => (
          <polyline
            key={k}
            stroke={col}
            strokeWidth={2.1}
            fill="none"
            points={[...values, values[0]].map((row, j) => x(j) + "," + y(row[k])).join(" ")}
          />
        ))}
        <path d={"M" + x(point) + " 32V215"} stroke="#272a28" strokeDasharray="2 3" />
        {palette.map((col, k) => (
          <circle key={k} r="4" fill={col} stroke="white" cx={x(point)} cy={y(values[point][k])} />
        ))}
      </svg>
      <Range
        label="전극을 읽는 시각"
        min={0}
        max={47}
        value={point}
        onChange={set}
        display={n((point / 48 / 6.2) * 1000, 2) + " ms"}
      />
      <div className="orCh">
        {palette.map((col, k) => (
          <span key={k} style={{ color: col }}>
            {names[index][k]} {signed(values[point][k], 3)} pC
          </span>
        ))}
      </div>
      <p className="small">
        각 선에서 그 전극의 한 바퀴 평균을 뺐습니다. pC는 1조분의 1쿨롬입니다. 세로축은 사례마다 바뀝니다.
      </p>
    </div>
  )
}

function Band({ lo, hi, name }: { lo: number; hi: number; name: string }) {
  return (
    <span className="orBand">
      {name}{" "}
      <b>
        {n(lo, 3)}~{n(hi, 3)}
      </b>
    </span>
  )
}

export function Sensor() {
  const [index, change] = useState(0)
  const [c, set] = useState(0)
  const a = analyze(readings[index].measurements[c], index === 1)
  const [u, v] = bounds(index, 0, 4),
    [r, t] = bounds(index, 4, 8)
  return (
    <>
      <div className="pair">
        <div className="stack">
          <h3>전극 네 개를 놓는 방식</h3>
          <Choices
            label="전극을 나누는 방식"
            items={[0, 1]}
            value={index}
            onChange={change}
            format={(i) => arrangements[i]}
          />
          <p>
            {index === 0
              ? "안쪽 바닥을 기준으로 높이 2~7 mm에 놓습니다. 동·북·서·남 네 곳에서 각각 60°를 덮고 사이를 30°씩 비웁니다."
              : "동쪽과 서쪽 두 곳에서 각각 60°를 덮습니다. 높이 1~4 mm의 아래층과 6~10 mm의 위층을 동시에 읽습니다."}
          </p>
          <h3>벽에 전하가 생기는 방식</h3>
          <Choices
            label="모의 시료"
            items={cases.map((_, i) => i)}
            value={c}
            onChange={set}
            format={(i) => cases[i]}
          />
          <p className="note">
            {captions[c]} {c >= 4 && c < 9 ? "여기서는 새 전하가 전혀 생기지 않습니다." : ""}
          </p>
        </div>
        <Chart index={index} c={c} />
      </div>
      <div className="pair space">
        <div className="stack">
          <h3>{index === 0 ? "한 번 출렁일 때와 두 번 출렁일 때" : "높이가 서로 다른 두 쌍"}</h3>
          <Figures
            items={[
              [index === 0 ? "6.2 Hz 성분" : "아래쪽 성분", n(a.den, 4) + " pC"],
              [index === 0 ? "12.4 Hz 성분" : "위쪽 성분", n(a.num, 4) + " pC"],
              [index === 0 ? "두 번 / 한 번" : "위 / 아래", a.ratio === null ? "판정 보류" : n(a.ratio, 3)],
              ["바꾼 부착 높이", index === 0 ? "±1 mm" : "±0.25 mm"],
            ]}
          />
          <p>
            {index === 0
              ? "파도와 같은 속도로 흔들리는 부분과, 두 배 속도로 흔들리는 부분의 크기를 비교합니다. 전하의 부호를 바꾸어도 두 크기의 비율은 같습니다."
              : "위와 아래 각각 동쪽에서 서쪽을 뺍니다. 한 바퀴에 한 번 흔들리는 성분의 크기를 두 높이에서 비교합니다."}
          </p>
        </div>
        <div className="stack">
          <h3>한 가지 원인만 넣은 계산의 범위</h3>
          <Band name="새로 대전 · 네 가지 누설 시간" lo={u} hi={v} />
          <Band name="기존 전하 · 네 가지 위치" lo={r} hi={t} />
          <p>
            {index === 0
              ? "한 종류씩 넣은 이 여덟 가지 사례는 두 범위가 떨어집니다. 같은 부호가 섞인 예를 선택하면 새 전하가 생겨도 기존 전하 범위로 들어갑니다."
              : "전극 위치가 조금 바뀌자 범위가 겹칩니다. 병의 높이를 재지 않고 이 비율에 한 가지 기준을 정하면 분류가 바뀔 수 있습니다."}
          </p>
          <p className="small">
            유전율 4·4.6·6과 표시한 범위 안의 부착 오차를 따로 조합했습니다. 표는 고정된 띠 세 곳과 한쪽만
            대전된 경우를 기존 전하에 포함합니다. 부호가 바뀌는 띠와 혼합 사례는 범위 밖에서 시험합니다. 이
            숫자는 측정 합격선이 아닙니다.
          </p>
        </div>
      </div>
      <Notes title="이 계산을 거꾸로 확인하는 방법">
        <p>
          전하의 기준은 각 성분에 1 µC/m²입니다. 기존 전하만 쓰는 경우에도 전체 전하가 0이 되도록 합금에
          같은 양의 반대 전하를 줍니다. 전극은 유리 바깥쪽에서 전위를 0 V로 유지한다고 가정했습니다.
          움직이는 금속이 가리는 정도가 달라지면 전극에 흘러드는 양도 달라집니다.
        </p>
        <p>
          첫 번째 검산은 장치 전체의 전하 합과 전기장 에너지를 비교합니다. 두 번째는 전극 하나에만 가상의 1
          V를 가하고, 외부와 전하를 주고받지 않는 합금의 전위를 구하는 방법입니다. 이때 벽과 금속 사이의
          전위차는 그곳에서 전하 한 쌍이 떨어졌을 때 측정 전극이 읽는 비율을 결정합니다. 직접 계산한 전극
          전하와 이 비율을 적분한 결과를 비교했습니다.
        </p>
        <p>
          실제 측정에는{" "}
          <Out href="https://www.tek.com/ko/documents/product-article/keithley-low-level-measurements-handbook---eighth-edition">
            미소 전하 계측 지침
          </Out>
          에 따라 차폐와 누설 점검이 필요합니다. 위 계산은 감지 전극에 생기는 정전 유도만 다룹니다. 코일이
          만드는 잡음, 배선의 움직임과 증폭기의 포화를 빈 용기·고정 도체로 대조합니다. 한 바퀴를 잇는 금속
          고리는 교류 자기장 속에서 전류가 돌 수 있어 사용하지 않습니다.
        </p>
        <Plans>
          <Plan file="orbit-gauge.pdf">열린 병용 A4 종이띠</Plan>
          <Plan file="orbit-sense.csv">위치별 전하와 전위</Plan>
          <Plan file="orbit-electric-grid.csv">에너지와 전극 검산</Plan>
          <Plan file="orbit-around.csv">한 줄의 네 전극</Plan>
          <Plan file="orbit-twin.csv">두 층의 네 전극</Plan>
          <Plan file="orbit-around-grid.csv">한 줄의 오차 비교</Plan>
          <Plan file="orbit-twin-grid.csv">두 층의 오차 비교</Plan>
        </Plans>
      </Notes>
      <Notes title="직접 얻은 네 채널을 브라우저에서 비교하기">
        <Compare />
      </Notes>
    </>
  )
}

function Compare() {
  const [sigma, set] = useState(1)
  const [result, pick] = useState<ReturnType<typeof decode> | null>(null)
  const [error, report] = useState("")
  const [label, identify] = useState("")
  const range = result && ratioRange(result.den, result.num, sigma * 0.01)
  function readData(raw: string, title: string) {
    try {
      const v = decode(raw)
      pick(v)
      report("")
      identify(title)
    } catch (e) {
      report(e instanceof Error ? e.message : "자료를 읽지 못했습니다.")
      pick(null)
    }
  }
  const input = async (file: File) => {
    if (file.size > 4000000) {
      report("4 MB 이하의 파일만 읽습니다.")
      pick(null)
      return
    }
    try {
      readData(await file.text(), file.name)
    } catch {
      report("파일을 열지 못했습니다.")
      pick(null)
    }
  }
  return (
    <div className="stack">
      <p>
        한 줄에 동·북·서·남 순으로 배치한 전극만 씁니다. 열 이름은{" "}
        <code>time_s,east_pC,north_pC,west_pC,south_pC</code>입니다. 균일한 시간 간격으로 네 전극을 동시에
        읽습니다. 6.2 Hz 물결의 정수 주기, 주기당 8점 이상을 잘라 마지막 중복 시점을 빼세요. 아래 예제는
        48점입니다. 파일은 브라우저 안에서만 읽습니다.
      </p>
      <div className="row">
        {[0, 4, 9].map((i) => (
          <button
            type="button"
            key={i}
            className="btn quiet"
            onClick={() => readData(example(i), cases[i] + " · 계산값")}
          >
            {cases[i]}
          </button>
        ))}
      </div>
      <div className="orFile">
        <a
          className="source"
          href={"data:text/csv;charset=utf-8," + encodeURIComponent(example(0))}
          download="four-electrodes.csv"
        >
          예시 CSV 저장
        </a>
        <input
          type="file"
          accept=".csv,text/csv"
          aria-label="네 전극의 CSV"
          onChange={(e) => {
            const file = e.target.files?.[0]
            if (file) void input(file)
            e.target.value = ""
          }}
        />
      </div>
      <Range
        label="한 채널의 시점별 오차 한계"
        value={sigma}
        min={0}
        max={50}
        onChange={set}
        display={"±" + n(sigma * 0.01, 2) + " pC"}
      />
      {error && (
        <p role="alert" className="note">
          {error}
        </p>
      )}
      {result && (
        <div className="stack" aria-live="polite">
          <h3>
            {label} · {result.count}점 / {result.turns}바퀴
          </h3>
          <Figures
            items={[
              ["6.2 Hz", n(result.den, 4) + " pC"],
              ["12.4 Hz", n(result.num, 4) + " pC"],
              ["비율", result.ratio === null ? "계산 불가" : n(result.ratio, 4)],
              ["오차를 넣은 범위", range ? range.map((a) => n(a, 3)).join("~") : "판정 보류"],
            ]}
          />
        </div>
      )}
      <p>
        동서 차이의 절반을 X, 남북 중 북쪽에서 남쪽을 뺀 값의 절반을 Y로 둡니다. X와 Y의 6.2 Hz 진폭을
        제곱해 평균을 낸 뒤 제곱근을 취합니다. 동서의 합에서 남북의 합을 빼고 4로 나눈 값은 12.4 Hz 진폭을
        구합니다. 두 번째 크기를 첫 번째 크기로 나눕니다.
      </p>
      <p>
        전극 한 곳에서 매 시점의 오차가 ε 이내라면 위 두 진폭의 오차를 각각 최대 2ε로 잡을 수 있습니다.
        분모가 오차 한계 이하로 내려가면 범위를 내지 않습니다. 시계 오차, 잘못된 주기, 빠른 전류가 섞이는
        현상, 전극 사이의 감도 차이는 별도 교정해야 합니다. 예시와 같은 비율만으로 대전이나 발광을 판정할 수
        없습니다.
      </p>
    </div>
  )
}
