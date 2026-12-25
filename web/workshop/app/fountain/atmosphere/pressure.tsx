"use client"
import { useState } from "react"
import { Choices, Figures, Range } from "../../ui"
import { number as n, signed } from "../../paths"
import { inventory } from "../charge"
import { wall, loadWall } from "./estimate"

const materials = wall.types.map((s) => s.tag)
const years = (i: number) => (i === 0 ? "봉입 직후" : i < 6 ? wall.time[i] + "일" : i - 5 + "년")
const colors = ["#ff9860", "#73dbd7", "#eef3fe", "#a7b4ce"]

export function Pressure() {
  const [tag, choose] = useState(materials[2])
  const [time, at] = useState(10)
  const [temp, change] = useState(25)
  const [out, weather] = useState(101.325)
  const r = loadWall(tag, time, temp, out)
  const delta = (key: string, index: number) => loadWall(key, index, temp, out).delta
  const low = Math.min(-5, Math.floor(Math.min(...materials.map((k) => delta(k, 0))) / 5) * 5)
  const high = Math.max(5, Math.ceil(Math.max(...materials.map((k) => delta(k, 15))) / 5) * 5)
  const y = (v: number) => 63 + (245 * (high - v)) / (high - low)
  const x = (j: number) => 58 + 402 * (j < 6 ? j / 16 : (j - 5) * 0.0625 + 0.375)
  const direction =
    Math.abs(r.delta) < 0.00005 ? "안팎 같음" : r.delta > 0 ? "안으로 누름" : "밖으로 밀어냄"
  return (
    <div className="board hePressure">
      <div className="stage pad">
        <h3>벽 안팎의 압력 차</h3>
        <svg
          className="hePlot"
          viewBox="0 0 484 365"
          role="img"
          aria-label={
            "초기부터 10년까지의 유리별 차압. " + tag + "의 현재 선택값 " + signed(r.delta, 3) + " kPa"
          }
        >
          <text x={58} y={24} fill="currentColor">
            외부 − 내부　kPa
          </text>
          {Array.from({ length: (high - low) / 5 + 1 }, (_, i) => low + i * 5)
            .filter((v) => high - low <= 35 || v % 10 === 0 || v === low || v === high)
            .map((v) => (
              <g key={v}>
                <path d={"M58 " + y(v) + "h402"} stroke={v === 0 ? "#a3a8aa" : "#373c41"} />
                <text x={46} y={y(v) + 5} textAnchor="end">
                  {v}
                </text>
              </g>
            ))}
          {[0, 3, 6, 10, 15].map((i) => (
            <text x={x(i)} y={340} key={i} textAnchor="middle">
              {i === 0 ? "처음" : years(i)}
            </text>
          ))}
          <path d={"M" + x(time) + " 45V309"} stroke="#c2cace" strokeDasharray="3 6" />
          {materials.map((k, j) => (
            <g key={k} opacity={tag === k ? 1 : 0.54}>
              <polyline
                stroke={colors[j]}
                strokeWidth={tag === k ? 3.5 : 2}
                fill="none"
                points={wall.time.map((_, i) => x(i) + "," + y(delta(k, i))).join(" ")}
              />
              <circle
                cx={x(time)}
                cy={y(delta(k, time))}
                r={tag === k ? 6 : 3}
                stroke="#0a0b0c"
                strokeWidth="1.5"
                fill={colors[j]}
              />
            </g>
          ))}
        </svg>
        <div className="heLegend">
          {materials.map((m, i) => (
            <span key={m} style={{ color: colors[i] }}>
              {m}
            </span>
          ))}
        </div>
        <p className="small">
          첫 1년을 확대했습니다. 0 위쪽에서는 대기가 더 강하게 누릅니다. 네온 두 곡선은 이 축척에서 거의
          겹칩니다.
        </p>
        <div className="heLoss">
          {materials.map((k) => (
            <div key={k}>
              <span>{k}</span>
              <b>{n((1 - loadWall(k, time, temp, out).gas) * 101325, 2)} Pa</b>
            </div>
          ))}
        </div>
        <p className="small">
          선택한 보관 기간 동안 25 °C에서 줄어든 내부 압력입니다. 1 kPa는 1,000 Pa입니다.
        </p>
      </div>
      <div className="pad">
        <Choices label="유리 종류와 기체" items={materials} value={tag} onChange={choose} />
        <Range
          label="25 °C 보관 기간"
          min={0}
          max={wall.time.length - 1}
          value={time}
          onChange={at}
          display={years(time)}
        />
        <Range
          label="보관 후 기체 온도"
          min={15}
          max={40}
          value={temp}
          onChange={change}
          display={temp + " °C"}
        />
        <Range
          label="현재 외부 기압"
          min={90}
          max={105}
          step={0.025}
          value={out}
          onChange={weather}
          display={n(out, 3) + " kPa"}
        />
        <div aria-live="polite">
          <Figures
            items={[
              [direction, signed(r.delta, Math.abs(r.delta) < 0.1 ? 4 : 2) + " kPa"],
              ["내부 절대압", n(r.inside, 3) + " kPa"],
              ["유리에 흡수", n(100 * r.absorbed, 4) + "%"],
              ["밖으로 투과", n(100 * r.escaped, 4) + "%"],
            ]}
          />
        </div>
        <p>
          처음에 넣은 {tag.startsWith("Ne") ? "네온" : "헬륨"}의 {n(100 * r.gas, 4)}%가 기체로 남습니다.
          눈금은 압력 차만 보여 줍니다. 이 값으로 유리의 파손 여부를 판단할 수 없습니다.
        </p>
        <button
          type="button"
          className="btn"
          onClick={() => {
            at(0)
            change(25)
            weather(101.325)
          }}
        >
          봉입 직후로 돌아가기
        </button>
      </div>
    </div>
  )
}

export function Oxygen() {
  const [ppm, choose] = useState(1)
  const a = inventory(760, ppm, 30),
    b = inventory(4, ppm, 30)
  return (
    <div className="stack">
      <h3>같은 순도에서도 산소량은 190배</h3>
      <p>
        처음 기체가 차지하는 공간을 {n(a.volume, 2)} mL로 가정합니다. ppm은 기체 분자 백만 개 중 산소 분자
        수입니다. 두 경우에 같은 비율을 넣고 최초 산소량을 비교해 보세요.
      </p>
      <Choices
        label="두 기체 속 산소 비율"
        items={[0.1, 1, 10, 100]}
        value={ppm}
        onChange={choose}
        format={(v) => v + " ppm"}
      />
      <Figures
        items={[
          ["4 Torr에서 산소", n(b.moles * 1e12, 2) + " pmol"],
          ["760 Torr에서 산소", n(a.moles * 1e12, 2) + " pmol"],
          ["4 Torr 환산막", n(b.oxide, 6) + " nm"],
          ["760 Torr 환산막", n(a.oxide, 4) + " nm"],
        ]}
      />
      <p className="small">
        pmol은 물질량 단위인 몰의 1조분의 1입니다. 환산막은 기체의 산소 전부가 지름 18 mm 원에 고르게
        산화갈륨으로 남는다고 계산한 두께입니다. 실제로 붙는 위치와 속도, 이미 있던 막, 수분과 표면에서 나온
        기체는 따로 잽니다.
      </p>
    </div>
  )
}
