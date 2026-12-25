"use client"
import { useState } from "react"
import { view, number as n, signed } from "../../paths"
import { Choices, Range, Figures } from "../../ui"
import { Model } from "../../model"
import ripple from "../../data/ripple.json"
import trace from "../../data/waves.json"
import { areaBudget, decay } from "./frequency"

const circuit = ["위만", "같은 방향", "반대 방향"] as const
const views = ["단면", "코일과 자석", "액면"] as const
const r = ripple.rise
const drive = ripple.coils.slice(2)
const dash = (v: number) => n(v * 100, 1) + "%"
const fixed0 = [0, 0.002, 0.005, 0.01]
export function Circuit() {
  const [mode, look] = useState<(typeof views)[number]>("단면")
  const [i, select] = useState(2)
  const [deg, turn] = useState(0)
  const d = drive[i]
  const a = (deg * Math.PI) / 180
  const surface = r.rest.map((z, j) => z - 21 + r.re[j] * Math.cos(a) - r.im[j] * Math.sin(a))
  const peak = d.peaks[3],
    ref = drive[0].peaks[3]
  return (
    <div className="board">
      <div className="stage">
        <Model kind="wave" digit={i} mode={mode} surface={{ radii: r.r, line: surface }} />
      </div>
      <div className="pad">
        <Choices label="받침의 안쪽" items={views} value={mode} onChange={look} />
        {mode !== "액면" ? (
          <>
            <Choices
              label="두 권선의 연결"
              items={[0, 1, 2]}
              value={i}
              onChange={select}
              format={(j) => circuit[j]}
            />
            <h3>{["위쪽에만 전류를 흘립니다", "두 힘이 더해집니다", "두 힘이 상쇄됩니다"][i]}</h3>
            <p>
              {
                [
                  "비교의 출발점입니다. 회색은 연결하지 않은 아래쪽 코일입니다.",
                  "아래쪽 코일을 위와 같은 방향으로 연결하면 자석을 미는 힘이 거의 두 배가 됩니다.",
                  "파란색은 위와 반대 방향으로 전류가 도는 코일입니다. 자석에는 가깝고 액면에서는 멀리 있습니다.",
                ][i]
              }
            </p>
            <Figures
              items={[
                ["축 방향 힘", n(Math.abs(d.force), i === 2 ? 5 : 3) + " N/A"],
                ["중앙 진폭 비율", n((100 * peak.center) / ref.center) + "%"],
                ["두 단자 저항", n(d.R, 2) + " Ω"],
                ["사용하는 선", n(d.m) + " m"],
              ]}
            />
            <small>
              같은 전류, 각 배치의 첫 공진 부근, 추가 감쇠비 0.5%를 가정했습니다. 축 방향 힘은 정지 자석과
              권선 사이의 힘을 합한 값입니다. 기기 전체에 생기는 외력과 다릅니다.
            </small>
          </>
        ) : (
          <>
            <Range
              label="진동의 위상"
              min={0}
              max={360}
              value={deg}
              step={5}
              onChange={turn}
              display={deg + "°"}
            />
            <Figures
              items={[
                ["중앙 높이", n(21 + surface[0], 3) + " mm"],
                ["유리벽 높이", n(21 + surface.at(-1)!, 3) + " mm"],
              ]}
            />
            <p>
              반대 방향으로 연결한 경우의 작은 진동입니다. 한 바퀴가 약 51 ms입니다. 중앙의 가느다란
              반사선과 가장자리를 비교하세요.
            </p>
            <small>
              0.20 A 실효값, {n(r.base, 2)} Hz, 추가 감쇠비 0.5%입니다. 벽이 고정된 선형 해를 표시합니다.
              앞에서 선택한 연결은 이 화면에 영향을 주지 않습니다.
            </small>
          </>
        )}
      </div>
    </div>
  )
}
export function Small() {
  const [i, pick] = useState(0)
  return (
    <div className="stack">
      <img
        className="film"
        src={view("wave-macro-" + i)}
        alt={i ? "표면 중앙이 낮을 때의 반사선" : "표면 중앙이 높을 때의 반사선"}
      />
      <Choices
        items={[0, 180]}
        label="표면 극값"
        value={i}
        onChange={pick}
        format={(j) => (j ? "중앙이 낮을 때" : "중앙이 높을 때")}
      />
      <small>
        같은 시야와 조명에서 위상을 반 주기 바꾼 계산입니다. 가운데의 높이 차이는 약 0.24 mm입니다. 유리벽
        높이는 같습니다.
      </small>
    </div>
  )
}
export function Peak() {
  const [i, pick] = useState(2),
    [j, move] = useState(50)
  const c = r.curves[i]
  const x = (j: number) => 50 + 4.45 * j,
    y = (m: number) => 277 - 790 * m
  return (
    <div className="board">
      <div className="stage pad">
        <h3>주파수에 따른 중앙 진폭</h3>
        <svg
          viewBox="0 0 524 345"
          className="traceWave"
          role="img"
          aria-label={"중앙의 진폭은 " + n(c.curve[j], 3) + " mm"}
        >
          {[0, 0.1, 0.2, 0.3].map((v) => (
            <g key={v}>
              <path stroke="#484a4c" d={"M50 " + y(v) + "h445"} />
              <text x={40} textAnchor="end" y={y(v) + 5}>
                {n(v)}
              </text>
            </g>
          ))}
          <text x="9" y="20">
            mm
          </text>
          {r.curves.map((p, k) => (
            <polyline
              key={k}
              points={p.curve.map((v, l) => x(l) + "," + y(v)).join(" ")}
              fill="none"
              stroke={k === i ? "#ff9252" : "#66757d"}
              strokeWidth={i === k ? 3.8 : 1.5}
            />
          ))}
          <path d={"M" + x(j) + " 38V277"} stroke="#fef5d4" strokeDasharray="3 5" />
          <circle cx={x(j)} cy={y(c.curve[j])} r="6" fill="#fef5d4" />
          {[0, 25, 50, 75, 100].map((z) => (
            <text key={z} x={x(z)} textAnchor="middle" y={305}>
              {n(r.base + (z - 50) * 0.02)}
            </text>
          ))}
          <text x="268" y="338" textAnchor="middle">
            주파수 Hz
          </text>
        </svg>
        <small>주황색은 선택한 조건입니다. 회색 선은 다른 감쇠비입니다. 전류는 모두 0.20 A입니다.</small>
      </div>
      <div className="pad">
        <h3>떨림이 얼마나 오래 남나요?</h3>
        <p>
          진동하며 잃는 에너지가 클수록 공진이 약해집니다. 유체의 점성과 자기 제동을 먼저 넣고, 추가 손실을
          나타내는 감쇠비를 바꿉니다. 0%에서도 두 가지 손실은 남습니다.
        </p>
        <Choices
          label="작은 진동의 추가 감쇠비"
          items={r.curves.map((_, z) => z)}
          value={i}
          onChange={pick}
          format={(k) => dash(r.curves[k].loss)}
        />
        <Range
          label="가하는 주파수"
          min={0}
          max={100}
          value={j}
          onChange={move}
          display={n(r.base + (j - 50) * 0.02, 2) + " Hz"}
        />
        <Figures
          items={[
            ["중앙 진폭", n(c.curve[j], 3) + " mm"],
            ["가장 클 때와 비교", n((100 * c.curve[j]) / c.peak) + "%"],
          ]}
        />
        <button className="btn quiet" onClick={() => move(50)}>
          가운데 주파수로
        </button>
      </div>
    </div>
  )
}
export function History() {
  const [i, choose] = useState(1),
    [cycle, move] = useState(180)
  const a = trace.demos[i],
    series = a.samples
  const row = series[cycle - 1]
  const x = (v: number) => 45 + (437 * (v - 1)) / 179
  const y = (h: number) => 183 - h * 85
  const edge = (v: number) => 231 - v * 1150
  return (
    <div className="board">
      <div className="stage pad">
        <h3>180번 동안의 변화</h3>
        <svg
          className="traceWave"
          viewBox="0 0 510 410"
          role="img"
          aria-label="중앙 진동 폭과 벽의 평균 위치를 다른 축으로 표시"
        >
          <text x="46" y="22" fill="#ffa773">
            중앙에서 높은 곳과 낮은 곳의 차이　mm
          </text>
          <text x="46" y="218" fill="#9bcbd4">
            벽의 평균 위치 변화　µm
          </text>
          {[0, 1, 1.5].map((v) => (
            <g key={v}>
              <path d={"M45 " + y(v) + "H482"} stroke="#41484d" />
              <text x={37} y={y(v) + 5} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          {[0, -50, -100].map((v) => (
            <g key={v}>
              <path d={"M45 " + edge(v / 1e3) + "H482"} stroke="#41484d" />
              <text x={39} y={edge(v / 1e3) + 6} textAnchor="end">
                {v}
              </text>
            </g>
          ))}
          <polyline
            points={series.map((v) => x(v[0]) + "," + y(v[1])).join(" ")}
            fill="none"
            stroke="#ff975a"
            strokeWidth="3"
          />
          <polyline
            points={series.map((v) => x(v[0]) + "," + edge(v[3])).join(" ")}
            fill="none"
            stroke="#8cd4e0"
            strokeWidth="3"
          />
          <path d={"M" + x(cycle) + " 38V363"} stroke="#eee" strokeDasharray="3 4" />
          <circle cx={x(cycle)} cy={y(row[1])} r="5" fill="#ffdc98" />
          <circle cx={x(cycle)} cy={edge(row[3])} r="5" fill="#d8fcff" />
          {[1, 45, 90, 135, 180].map((k) => (
            <text key={k} textAnchor="middle" x={x(k)} y="388">
              {k}회
            </text>
          ))}
        </svg>
        <small>
          위는 각 주기의 왕복 폭, 아래는 각 주기의 평균 위치입니다. 아래 선이 한 번 내려간 뒤 평평해지면
          경계가 이동한 자리에 붙어 있을 수 있습니다.
        </small>
      </div>
      <div className="pad">
        <Choices
          label="반복 시험의 추가 감쇠비"
          items={fixed0}
          value={a.loss}
          onChange={(k) => choose(fixed0.indexOf(k))}
          format={dash}
        />
        <p>
          {n(a.hz, 3)} Hz의 교류를 처음부터 1.2 A 실효값으로 가정했습니다. 한 주기에서 가장 높은 곳과 가장
          낮은 곳의 차이를 잽니다.
        </p>
        <Range label="반복 횟수" min={1} max={180} value={cycle} onChange={move} display={cycle + "회"} />
        <Figures
          items={[
            ["중앙 왕복 폭", n(row[1], 3) + " mm"],
            ["벽 왕복 폭", n(1e3 * row[2], 2) + " µm"],
            ["벽의 평균 이동", signed(1e3 * row[3], 2) + " µm"],
            ["경과 시간", n(cycle / a.hz, 2) + " s"],
          ]}
        />
        <p>
          {row[2] > 0.000001
            ? "벽에 걸리는 힘이 문턱에 닿았습니다. 뒤쪽 주기에서도 반복되는지 확인하세요."
            : "이 주기에는 벽이 고정돼 있습니다. 중앙이 움직여도 새로 드러나는 유리 면적은 없습니다."}
        </p>
        <small>
          1 µm는 0.001 mm입니다. 아래쪽 세로축은 작은 변화를 보도록 위쪽과 다른 단위를 사용합니다.
        </small>
      </div>
    </div>
  )
}

export function WorkLimit() {
  const [j, set] = useState(1.2)
  const [t, move] = useState(1)
  const [loss, choose] = useState(0.005)
  const a = areaBudget(j, loss, t)
  const max = Math.max(a.energy, a.upper, 0.01)
  return (
    <div className="board">
      <div className="stage pad">
        <h3>한 주기의 일</h3>
        {["벽의 마찰에 필요한 일", "전기에서 전달 가능한 상한", "진동 모양과 감쇠까지 반영한 상한"].map(
          (s, i) => {
            const size = [a.energy, a.upper, a.projected][i]
            return (
              <div className="waveBar" key={s}>
                <div>
                  <span>{s}</span>
                  <b>{n(size, 3)} µJ</b>
                </div>
                <i
                  style={{
                    width: (100 * size) / max + "%",
                    background: ["#e4dfd4", "#ff8d51", "#93d6df"][i],
                  }}
                />
              </div>
            )
          },
        )}
        <p>
          {!a.pass
            ? "가장 유리한 상한도 필요한 일보다 적습니다. 이 가정에서는 매 주기 벽 전체를 목표만큼 오르내릴 수 없습니다."
            : a.projected < a.energy
              ? "총량으로는 부족하다고 단정할 수 없지만, 계산한 진동과 감쇠를 넣으면 전달량이 모자랍니다."
              : "에너지 항목을 통과합니다. 접촉선을 실제로 떼고 반복해서 회수하는지는 따로 검증해야 합니다."}
        </p>
      </div>
      <div className="pad">
        <Range
          label="전류 실효값 가정"
          min={0.05}
          max={1.25}
          step={0.05}
          value={j}
          onChange={set}
          display={n(j, 2) + " A"}
        />
        <Range
          label="매 주기 목표 이동 폭"
          min={0.005}
          max={1.5}
          step={0.005}
          value={t}
          onChange={move}
          display={n(t, 3) + " mm"}
        />
        <Choices
          label="일의 상한에 쓰는 추가 감쇠비"
          items={[...fixed0, 0.02]}
          value={loss}
          onChange={choose}
          format={dash}
        />
        <Figures
          items={[
            ["코일 두 개의 발열", n(a.heat, 2) + " W"],
            ["손실 전 이동 상한", n(a.span, 3) + " mm"],
            ["감쇠 포함 이동 상한", n(a.refined * 1e3, 2) + " µm"],
            ["진동 한 주기", n(1e3 / r.base, 2) + " ms"],
          ]}
        />
        <small>
          상한은 예상 이동 폭보다 클 수 있습니다. 바닥에서 힘을 전달받지 않고 약 19.5 Hz 사인파로 계속
          움직일 때의 수지입니다. 실물 구동 전류 권장값이 아닙니다.
        </small>
      </div>
    </div>
  )
}

export function Ring() {
  const [values, set] = useState(["240", "123", "10", "32", "15"])
  const [rate, frames, peaks, a, b] = values.map(Number)
  const result = decay(a, b, frames, peaks, rate)
  return (
    <div className="stack">
      <h3>자유 감쇠를 읽어 봅니다</h3>
      <div className="waveInputs">
        {["촬영 속도 fps", "경과 프레임", "주기 수", "첫 진폭 px", "마지막 진폭 px"].map((label, i) => (
          <label key={label}>
            {label}
            <input
              type="number"
              min="0"
              step={i === 3 || i === 4 ? "any" : "1"}
              value={values[i]}
              onChange={(ev) => set(values.map((v, j) => (i === j ? ev.currentTarget.value : v)))}
            />
          </label>
        ))}
      </div>
      {result ? (
        <>
          <Figures
            items={[
              ["감쇠 진동수", n(result.hz, 2) + " Hz"],
              ["총 감쇠비", n(100 * result.ratio, 2) + "%"],
              ["주기당 영상", n(result.samples, 1) + "장"],
            ]}
          />
          <small>
            {result.samples < 8 ? "한 주기에 영상이 적어 꼭짓점을 놓치기 쉽습니다. " : ""}이 값은 모든
            손실을 포함합니다. 위 계산기의 추가 감쇠비에 그대로 넣을 수 없습니다.
          </small>
        </>
      ) : (
        <p role="alert">
          양수를 입력하세요. 마지막 진폭은 더 작아야 하고, 한 주기에 최소 두 프레임이 있어야 합니다.
        </p>
      )}
    </div>
  )
}
