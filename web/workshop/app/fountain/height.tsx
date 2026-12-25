"use client"
import { useState, useId } from "react"
import data from "../data/transport.json"
import { Choices, Range, Figures } from "../ui"
import { number as n } from "../paths"
import "./height.css"

const rules = ["직접 회전력", "회전 관성", "발열"] as const
const which = [0, 2, 1]
const green = "#8ad6c9",
  blue = "#80c8ee",
  orange = "#ff965b"
const px = (y: number) => 334 - y * 13
const tube = "M 54 61 H 288 V217 A117 117 0 0 1 54 217 Z"
const options = ["평평한 면", "낮은 속도", "최고 속도"] as const
const zh = (i: number, x: number) => {
  const line = data.shapes[i].surface
  const k = x * (line.length - 1)
  return 21 + (line[Math.floor(k)] + (line[Math.ceil(k)] - line[Math.floor(k)]) * (k - Math.floor(k)))
}
function path(i: number) {
  const pts = Array.from({ length: 193 }, (_, j) =>
    [54 + (j * 234) / 192, px(zh(i, Math.abs(j - 96) / 96))].join(","),
  )
  return "M" + pts.join(" L") + " V217 A117 117 0 0 1 54 217 Z"
}

export function TorqueMap() {
  const [i, set] = useState(0)
  const [metric, change] = useState<(typeof rules)[number]>(rules[0])
  const q = data.shapes[i]
  const [cut, slide] = useState(16)
  const cols = rules.indexOf(metric)
  const values = q.bands.map((row) => row[which[cols]])
  const total = values.reduce((a, b) => a + b, 0)
  const above = (values.slice(cut).reduce((a, b) => a + b, 0) / total) * 100
  const units = ["µN·m", "g·mm²", "mW"]
  const id = useId()
  const z = px(cut)
  return (
    <div className="board heightLab">
      <div className="stage pad">
        <svg
          viewBox="0 0 544 389"
          aria-label={
            "세로 단면에서 " + cut + " mm 이상이 받는 " + metric + "은 전체의 " + n(above, 2) + "%"
          }
          role="img"
        >
          <defs>
            <clipPath id={id}>
              <path d={path(i)} />
            </clipPath>
            <linearGradient id={id + "Ag"}>
              <stop stopColor="#515e64" />
              <stop offset=".18" stopColor="#e3eeed" />
              <stop offset=".4" stopColor="#86959e" />
              <stop offset=".67" stopColor="#3e4a52" />
              <stop offset=".88" stopColor="#adbdc4" />
              <stop offset="1" stopColor="#78888c" />
            </linearGradient>
          </defs>
          <path d={path(i)} fill={"url(#" + id + "Ag)"} stroke="#d9e6ed" strokeWidth="1.5" />
          <path
            d="M28 20V217a143 143 0 0 0 286 0V20M54 20V217a117 117 0 0 0 234 0V20"
            stroke="#aecbda"
            fill="none"
            strokeWidth="1.6"
          />
          <g clipPath={"url(#" + id + ")"}>
            <rect x="54" width="234" y="0" height={z} fill="#1b8784c0" />
            <path d={"M54 " + z + "h234"} stroke="white" strokeWidth="2.4" />
          </g>
          <g fill="#d47747">
            {[0, 1].map((k) => (
              <g key={k}>
                {Array.from({ length: 22 }, (_, j) => (
                  <rect key={j} x={k ? 319 : 0} y={px(16) + j * 10.2} rx="2" width="23" height="8" />
                ))}
              </g>
            ))}
          </g>
          <path d="M379 20V334" stroke="#fff5" />
          {values.map((v, k) => (
            <rect
              key={k}
              x={379 + Math.min(0, (132 * v) / Math.max(...values))}
              y={px(k + 1) + 1}
              width={(132 * Math.abs(v)) / Math.max(...values)}
              height="10.8"
              fill={v < 0 ? blue : k >= cut ? green : orange}
              opacity={k >= cut ? 1 : 0.8}
              rx="1.6"
            />
          ))}
          <path d={"M24 " + z + "H520"} stroke="white" opacity=".82" strokeDasharray="5 4" />
          <rect x="124" y={z - 13} width="94" height="25" fill="#082a29" rx="6" />
          <text x="171" y={z + 5.8} textAnchor="middle" fill="#e0f9ef">
            {cut} mm
          </text>
          <text x="171" y="19" fill={green} textAnchor="middle">
            유리관 안쪽
          </text>
          <text x="444" y="19" fill="#e3e2de" textAnchor="middle">
            1 mm당 {metric}
          </text>
          <text x="171" y="383" fill="#cad2d6" textAnchor="middle">
            바닥 안쪽 = 0 mm
          </text>
          <text x="444" y="361" fill="#cad2d6" textAnchor="middle">
            가장 큰 값
          </text>
          <text x="444" y="383" fill="#ffb380" textAnchor="middle">
            {n(Math.max(...values), 2)} {units[cols]}
          </text>
        </svg>
        <small>
          주황색 코일은 윗선이 16 mm에 오도록 높이만 맞춰 그렸습니다. 오른쪽 막대의 길이는 각 항목의 가장 큰
          값에 비례합니다. 파랑은 반대 방향입니다.
        </small>
      </div>
      <div className="pad">
        <h3>경계선 위쪽을 모두 더하면</h3>
        <Choices label="높이별 비교 항목" value={metric} items={rules} onChange={change} />
        <Choices
          label="계산에 넣은 표면"
          value={i}
          items={[0, 1, 2]}
          onChange={set}
          format={(i) => options[i]}
        />
        <Range
          label="바닥에서 잰 경계 높이"
          min={0}
          max={20}
          value={cut}
          onChange={slide}
          display={cut + " mm"}
        />
        <Figures
          items={[
            ["위쪽의 " + metric, n(above, 2) + "%"],
            ["전체 " + metric, n(total, 2) + " " + units[cols]],
          ]}
        />
        <div className="choices">
          <button type="button" onClick={() => slide(16)}>
            코일 윗선
          </button>
          <button type="button" onClick={() => slide(18)}>
            바닥 기준 18 mm
          </button>
        </div>
        <p>
          {cols === 0
            ? above < 0
              ? "여기서는 반대로 미는 힘의 합이 약간 더 큽니다. 아래쪽에서 회전이 전달되면 위쪽 금속도 앞으로 돌 수 있습니다."
              : "유리가 가려도 자기장은 통과합니다. 실제 힘은 합금 속 전류가 어느 방향으로 흐르며 어떻게 돌아오는지에 따라서도 달라집니다."
            : cols === 1
              ? "회전 관성은 속도를 바꾸기 어려운 정도입니다. 같은 질량도 축에서 멀수록 더 큰 회전력이 필요합니다."
              : "금속 안에서 나는 열입니다. 같은 방향의 힘과 반대 방향의 힘은 서로 줄어들어도 전류가 만드는 열은 더해집니다."}
        </p>
        <small>
          표면이 평평할 때는 정지, 두 곡면은 9초 영상의 0초와 3초 상태입니다. 위쪽과 아래쪽은 같은 합금으로
          이어져 있습니다.
        </small>
      </div>
    </div>
  )
}

// Cell-volume means within the axisymmetric model. The two halves
// have identical speeds and opposite in/out of plane directions.
const seconds = [0.25, 1, 3, 4, 9]
const palette = (speed: number) => {
  const a = Math.min(1, Math.abs(speed) / 500)
  return speed < 0
    ? "hsl(205 62% " + (18 + Math.min(0.75, a) * 72) + "%)"
    : "hsl(" +
        (184 - 156 * Math.pow(a, 1.25)) +
        " " +
        (46 + 40 * a) +
        "% " +
        (12 + 56 * Math.pow(a, 0.65)) +
        "%)"
}
function chart(rows: number[][], t: number) {
  const ax = (a: number) => 48 + a * 51
  const ay = (value: number) => 162 - 2.39 * value
  return (
    <svg role="img" aria-label="9초 동안 위와 아래의 환산 회전 속도" viewBox="0 0 540 195">
      <rect x="48" y="18" width={51 * 3} height="144" fill="#ed935211" />
      {[0, 20, 40, 60].map((a) => (
        <g key={a}>
          <path d={"M48 " + ay(a) + " h459"} stroke="#fff3" />
          <text x="37" y={ay(a) + 6} fill="#ccc" textAnchor="end">
            {a}
          </text>
        </g>
      ))}
      {[0, 3, 6, 9].map((a) => (
        <text key={a} x={ax(a)} y="188" textAnchor="middle" fill="#ccc">
          {a}초
        </text>
      ))}
      <path d={"M" + ax(t) + " 18v144"} stroke="#fff" strokeDasharray="4 4" />
      {[1, 2].map((index) => (
        <g key={index}>
          <polyline
            stroke={index === 1 ? orange : green}
            strokeWidth="3"
            fill="none"
            points={rows.map((row) => [ax(row[0]), ay(row[index])].join(",")).join(" ")}
          />
          <circle
            cx={ax(t)}
            cy={ay(rows[t * 4][index])}
            r={index === 1 ? 6 : 4}
            fill={index === 1 ? orange : green}
          />
        </g>
      ))}
    </svg>
  )
}

export function Axial() {
  const [mode, choose] = useState(0)
  const [t, seek] = useState(0.25)
  const r = data.cases[mode]
  const id = useId()
  const j = t * 4
  const [, bottom, upper] = r.trace[j]
  const wall = mode === 0
  return (
    <div className="board heightLab">
      <div className="stage pad">
        <svg
          viewBox="0 0 540 350"
          role="img"
          aria-label={n(t, 2) + "초의 유리 내부 회전 속도. 위아래 경계는 16 mm"}
        >
          <defs>
            <clipPath id={id}>
              <path d={tube} />
            </clipPath>
          </defs>
          <text x="171" y="31" textAnchor="middle" fill="white">
            원주 방향 속력
          </text>
          <g clipPath={"url(#" + id + ")"}>
            {r.grid[j].map((val, k) => (
              <g key={k}>
                {[-1, 1].map((sign) => (
                  <rect
                    key={sign}
                    x={171 + (k % 6) * 19.5 * sign + (sign === 1 ? 0 : -19.5)}
                    y={px(1 + Math.floor(k / 6))}
                    width="19.6"
                    height="13.1"
                    fill={palette(val)}
                  />
                ))}
              </g>
            ))}
          </g>
          <path d={tube} stroke="#bdd4dd" strokeWidth="2" fill="none" />
          <path d="M171 60V334" stroke="#fff6" strokeDasharray="5 4" />
          <path d={"M36 " + px(16) + "H511"} stroke="#fff" strokeWidth="1.2" strokeDasharray="4 4" />
          <text x="317" y={px(16) - 40} fill={green}>
            위쪽 5 mm
          </text>
          <text x="317" y={px(16) - 14} fill={green}>
            {n(upper, 1)} rad/s
          </text>
          <text x="317" y={px(16) + 34} fill={orange}>
            아래쪽 16 mm
          </text>
          <text x="317" y={px(16) + 61} fill={orange}>
            {n(bottom, 1)} rad/s
          </text>
          {Array.from({ length: 36 }, (_, k) => (
            <rect key={k} x={317 + 5 * k} y="243" width="5.3" height="12" fill={palette((k * 500) / 35)} />
          ))}
          <text fill="#ccc" x="317" y="279">
            0
          </text>
          <text fill="#ccc" x="498" y="279" textAnchor="end">
            500 mm/s
          </text>
          <text fill="#ccc" x="317" y="315">
            파랑　역회전
          </text>
        </svg>
        {chart(r.trace, t)}
        <small>
          색은 반지름 1.5 mm, 높이 1 mm마다 평균한 속도입니다. 주황 선은 아래쪽, 민트 선은 위쪽입니다. 1초에
          한 바퀴가 약 6.28 rad/s입니다.
        </small>
      </div>
      <div className="pad">
        <h3>아래쪽 회전을 얼마나 따라갈까요?</h3>
        <Range
          label="두 번째 주기"
          min={0}
          max={9}
          value={t}
          onChange={seek}
          step={0.25}
          display={n(t, 2) + "초 · " + (t < 3 ? "구동" : "감속")}
        />
        <Choices label="회전 시점" items={seconds} value={t} onChange={seek} format={(k) => k + "초"} />
        <Figures
          items={[
            ["위쪽 ÷ 아래쪽", n((upper / bottom) * 100, 0) + "%"],
            ["두 구간의 차이", n(Math.abs(upper - bottom), 1) + " rad/s"],
          ]}
        />
        <p>
          각 부분이 가진 회전 운동량을 그 부분의 회전 관성으로 나눴습니다. 느릴 때는 작은 속도 차이로도
          비율이 크게 변합니다.
        </p>
        <Choices
          label="유동 저항 비교"
          value={mode}
          items={[0, 1, 2]}
          onChange={choose}
          format={(k) => ["벽 보정", "점성 2배", "점성 4배"][k]}
        />
        <p>
          {wall
            ? "실제 점도에 가까운 값을 넣고, 벽 바로 근처에서 속도가 급하게 달라지는 효과를 보정했습니다."
            : "벽 보정을 끄고 계산 속 점도를 전체에서 " +
              r.viscosity +
              "배로 올렸습니다. 측정하지 못한 흐름의 영향에 결과가 얼마나 민감한지 비교하는 가정입니다."}
        </p>
        <small>
          그릇을 축을 따라 자른 계산입니다. 윗면을 수평으로 묶어 두고 그 위에서 미끄러지게 했습니다. 이
          그림으로 벽을 적시는 높이나 방울 생성을 판정할 수 없습니다.
        </small>
      </div>
    </div>
  )
}

export function CheckPressure() {
  const [selected, choose] = useState(data.checks.length - 1)
  const test = data.checks[selected]
  const scale = Math.max(...test.mean, ...data.measured)
  return (
    <div className="pressureTrial">
      <Choices
        label="압력 비교 격자"
        items={data.checks.map((_, i) => i)}
        value={selected}
        onChange={choose}
        format={(i) => (data.checks[i].ratio === 1 ? "벽 보정 " : "점성 2배 ") + data.checks[i].n + "칸"}
      />
      <div role="table" aria-label="반지름별 폐쇄 용기 압력">
        <div className="pRow" role="row">
          {["반지름", "논문", "계산", "차이"].map((q) => (
            <b key={q} role="columnheader">
              {q}
            </b>
          ))}
        </div>
        {data.radii.map((r, j) => {
          const obs = data.measured[j],
            calc = test.mean[j],
            diff = calc - obs
          return (
            <div className="pRow" key={j} role="row">
              <b role="rowheader">{r} mm</b>
              <span role="cell">
                {n(obs, 0)}
                <i style={{ width: (obs / scale) * 100 + "%" }} />
              </span>
              <span role="cell">
                {n(calc, 0)}
                <i style={{ width: (calc / scale) * 100 + "%" }} />
              </span>
              <span role="cell">
                {diff > 0 ? "+" : ""}
                {n((diff / obs) * 100, 0)}%
              </span>
            </div>
          )
        })}
      </div>
      <p className="small">
        압력 단위는 Pa입니다. 덮개 중심에 대한 압력 차입니다. 마지막 12초 동안 계산값의 시간 표준편차는{" "}
        {n(Math.min(...test.sd), 0)}~{n(Math.max(...test.sd), 0)} Pa입니다. 옆벽 구멍을 1 mm 내리면 마지막
        값은 {n(test.low, 0)} Pa입니다.
      </p>
    </div>
  )
}
