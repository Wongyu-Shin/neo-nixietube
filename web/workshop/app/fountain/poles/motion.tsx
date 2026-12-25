"use client"
import { useState } from "react"
import { number as n, signed } from "../../paths"
import { Choices, Figures, Range, Notes } from "../../ui"
import { Model } from "../../model"
import { requiredRadius } from "../physics"
import parts from "../../data/rodParts.json"
import { options, selected, analyze, motion } from "./coast"
const copper = "#ff985f",
  cyan = "#73d6cc"
const turns = ["시작", "0.20초", "전류 차단", "첫 정지"] as const
const expected = ["페라이트", "수지"] as const
const hardware = ["시험대", "한 코일", "바닥"] as const
export function Workbench() {
  const [body, choose] = useState<(typeof hardware)[number]>("시험대")
  const [d, gap] = useState(12),
    [a, explode] = useState(100),
    [core, set] = useState<(typeof expected)[number]>("페라이트"),
    [theta, angle] = useState(0)
  const index = options.gaps.indexOf(d)
  return (
    <div className="pair center">
      <Model kind="rod" mode={body} digit={core === "수지" ? 0 : 1} amount={a} lift={d - 3} turn={theta} />
      <div className="stack">
        <Choices label="시험대 보기" items={hardware} value={body} onChange={choose} />
        {body === "시험대" ? (
          <>
            <Choices
              label="고리 높이"
              items={options.gaps}
              value={d}
              onChange={gap}
              format={(x) => x + " mm"}
            />
            <Range
              label="손으로 돌려 보기"
              min={-180}
              max={180}
              value={theta}
              onChange={angle}
              display={signed(theta, 0) + "°"}
            />
            <Figures
              items={[
                ["받친 높이판", ["없음", "2 mm", "2 + 3 mm", "2 + 3 + 4 mm"][index]],
                ["설계상 회전 여유", n(parts.check[index][4]) + " mm"],
              ]}
            />
            <p>
              높이는 심 끝과 고리 맨 아래 선의 중심 사이입니다. 실패의 윗부분과 선의 두께, 감기 오차를 위해
              1.3 mm를 빼서 여유를 계산했습니다. 매듭이나 기울기에 따라 더 작아질 수 있습니다.
            </p>
          </>
        ) : (
          <>
            <Choices label="시험할 심" items={expected} value={core} onChange={set} />
            {body === "한 코일" && (
              <Range
                label="실패 들어 올리기"
                min={0}
                max={100}
                value={a}
                onChange={explode}
                display={a + "%"}
              />
            )}
            <p>
              {core === "수지"
                ? "황토색은 같은 부피의 수지 막대입니다. 가공과 맞춤을 먼저 시험하고 자성이 없는 대조군으로 다시 씁니다."
                : "검은 막대는 지름 9.5 mm, 길이 25.4 mm 페라이트입니다. 네 군데 모두 같은 종류를 끼웁니다."}
            </p>
            <p>
              홈이 있는 아래판을 감은 선 쪽으로 올리면 두 끝이 받침 바깥을 향합니다. 분해 시에는 꺾이지
              않도록 먼저 선을 풉니다.
            </p>
          </>
        )}
      </div>
    </div>
  )
}
type Series = ReturnType<typeof motion>
function Curves({ a, b, stage }: { a: Series; b: Series; stage: number }) {
  const ymax = Math.max(0.01, Math.abs(a.peak), Math.abs(b.peak)) * 1.08
  const time = Math.max(a.track.at(-1)![0], b.track.at(-1)![0])
  const x = (t: number) => 45 + (386 * t) / time,
    y = (v: number) => 159 - (117 * v) / ymax
  return (
    <svg
      viewBox="0 0 464 333"
      className="rodChart"
      role="img"
      aria-label="버튼을 누른 뒤 회전한 각도. 전류를 끄고도 관성으로 더 돕니다."
    >
      <rect x="45" y="32" width={x(options.pulse) - 45} height="253" fill="#403026" />
      {[0, 1, -1].map((k) => (
        <g key={k}>
          <path d={"M45 " + y(k * ymax) + "H431"} stroke="#5f5f5b" />
          <text x="38" y={y(k * ymax) + 5} fill="#e6e6df" textAnchor="end">
            {n(k * ymax, ymax < 3 ? 2 : 1)}
          </text>
        </g>
      ))}
      <g fill="#ecebe7" textAnchor="middle">
        {[0, 1, 2, 3].map((i) => (
          <text key={i} x={x((i * time) / 3)} y="309">
            {n((time * i) / 3, 2)}
          </text>
        ))}
        <text x="46" y="18">
          각도 (°)
        </text>
        <text x="432" y="328">
          시간 (초)
        </text>
      </g>
      {[a, b].map((s, j) => {
        const color = j ? cyan : copper,
          at = [0, options.mark, options.pulse, s.time][stage],
          v = [0, s.mark, s.stop, s.peak][stage]
        return (
          <g key={j}>
            <polyline
              points={s.track.map(([t, h]) => [x(t), y(h)].join(",")).join(" ")}
              stroke={color}
              strokeWidth={j ? 2 : 3}
              fill="none"
            />
            <path d={"M" + x(at) + " 28V287"} stroke={color} strokeDasharray="2.6 4" opacity=".6" />
            <circle cx={x(at)} cy={y(v)} r="5" fill={color} />
          </g>
        )
      })}
    </svg>
  )
}

export function Coast() {
  const [d, gap] = useState(3),
    [level, pwm] = useState(2),
    [mode, flip] = useState("f")
  const [period, tune] = useState(3),
    [retained, decay] = useState(0.7),
    [inertia, load] = useState(1),
    [join, wire] = useState(0.01)
  const [first, place] = useState(0),
    [stage, show] = useState<(typeof turns)[number]>("첫 정지"),
    [error, uncertainty] = useState(2)
  const q = (g: number, core: boolean) => selected(g, core, join, level, mode)
  const measure = (g: number, core: boolean) => motion(q(g, core), period, retained, inertia, first)
  const a = measure(d, true),
    b = measure(d, false),
    k = turns.indexOf(stage)
  const data = q(d, true)
  const current = [0, a.mark, a.stop, a.peak][k]
  const radius = requiredRadius(a.peak, error)
  return (
    <>
      <div className="board">
        <div className="stage pad">
          <div className="row">
            <b style={{ color: copper }}>페라이트</b>
            <b style={{ color: cyan }}>수지</b>
          </div>
          <Curves a={a} b={b} stage={k} />
          <Choices label="회전을 읽는 시점" items={turns} value={stage} onChange={show} />
          <Figures
            items={[
              ["페라이트의 각도", signed(current, 3) + "°"],
              ["수지의 각도", signed([0, b.mark, b.stop, b.peak][k], 3) + "°"],
            ]}
          />
          <small>
            갈색 구간에서만 전류가 흐릅니다. 점선은 각 곡선에서 선택한 장면입니다. 첫 정지는 전류가 끊긴 뒤
            고리가 처음으로 방향을 바꾸는 순간입니다.
          </small>
        </div>
        <div className="pad">
          <h3>크게 보이는 경우부터 비교</h3>
          <Choices
            label="회전 계산 간격"
            items={options.gaps}
            value={d}
            onChange={gap}
            format={(v) => v + " mm"}
          />
          <div className="row">
            <Choices
              label="고리 시험 단계"
              items={[1, 2]}
              value={level}
              onChange={pwm}
              format={(v) => v + "단계"}
            />
            <Choices
              label="회전 명령"
              items={["f", "r"]}
              value={mode}
              onChange={flip}
              format={(v) => (v === "f" ? "f 정방향" : "r 역방향")}
            />
          </div>
          <p className="small">
            실물 시작 조건은 <b>12 mm, 1단계</b>입니다. 계산기에서는 3 mm, 2단계를 먼저 보여 줍니다.
          </p>
          <Range
            label="자유 진동 한 주기"
            min={1}
            max={6}
            step={0.1}
            value={period}
            onChange={tune}
            display={n(period) + "초"}
          />
          <Range
            label="다음 주기의 진폭"
            min={0.2}
            max={1}
            step={0.01}
            value={retained}
            onChange={decay}
            display={n(retained * 100, 0) + "%"}
          />
          <Range
            label="고리의 관성"
            min={1}
            max={3}
            value={inertia}
            step={0.05}
            onChange={load}
            display={n(inertia, 2) + "배"}
          />
          <Range
            label="시작할 때 각도"
            min={-90}
            max={90}
            step={5}
            value={first}
            onChange={place}
            display={signed(first, 0) + "°"}
          />
          <Choices
            label="고리 연결부의 저항"
            items={[0.01, 0.05, 0.1]}
            value={join}
            onChange={wire}
            format={(v) => n(v * 1000, 0) + " mΩ"}
          />
        </div>
      </div>
      <div className="pair space center">
        <Model kind="rod" mode="시험대" turn={first + current} lift={d - 3} />
        <div className="stack">
          <h3>선택한 장면에서 고리를 봅니다</h3>
          <p>
            위에서 보면 공중에 매달린 고리의 검은 점이 움직입니다. 현재 그림은 페라이트입니다. 계산 중인 {d}{" "}
            mm의 높이와 {stage} 시점이 적용됩니다.
          </p>
          <Figures
            items={[
              ["0.20초의 각도", signed(a.mark, 2) + "°"],
              ["첫 정지 시간", n(a.time, 3) + "초"],
              ["첫 정지 각도", signed(a.peak, 2) + "°"],
              ["수지와의 차이", signed(a.peak - b.peak, 2) + "°"],
            ]}
          />
          <Range
            label="표식 선택 오차"
            value={error}
            min={1}
            max={6}
            onChange={uncertainty}
            display={error + " px"}
          />
          <p className="note">
            {radius
              ? "선택한 오차로 첫 정지 각도를 읽으려면 중심에서 표식까지 " +
                n(radius, 0) +
                " px 이상이 필요합니다."
              : "각도 차이를 구별하기 어렵습니다."}{" "}
            같은 표식을 찍은 두 사진에서 각도 변화가 판독 오차의 세 배를 넘게 하는 기준입니다.
          </p>
        </div>
      </div>
      <div className="space gridtable">
        <table className="narrow">
          <thead>
            <tr>
              <th>간격</th>
              <th>페라이트 0.20초</th>
              <th>페라이트 첫 정지</th>
              <th>수지 첫 정지</th>
              <th>차이</th>
            </tr>
          </thead>
          <tbody>
            {options.gaps.map((g) => {
              const z = measure(g, true),
                u = measure(g, false)
              return (
                <tr key={g} className={g === d ? "selected" : ""}>
                  <th>{g} mm</th>
                  <td>{signed(z.mark, 3)}°</td>
                  <td>{signed(z.peak, 3)}°</td>
                  <td>{signed(u.peak, 3)}°</td>
                  <td>{signed(z.peak - u.peak, 3)}°</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="space">
        <Notes title="페라이트를 끼우면 전류도 달라집니다" open>
          <Figures
            items={[
              ["코일 한 쌍의 인덕턴스", n(data.inductance) + " µH"],
              ["한 쌍과 고리의 상호 인덕턴스", n(data.mutual, 3) + " µH"],
              ["동서 쌍 전류", n(data.amplitude[0], 3) + " A"],
              ["수지일 때 동서 쌍", n(q(d, false).amplitude[0], 3) + " A"],
            ]}
          />
          <p>
            북쪽을 향한 고리를 고정했을 때의 교류 실효값입니다. 두 도선 중 한쪽에 흐르는 전류가 다른 쪽에
            전압을 유도하는 정도가 상호 인덕턴스입니다. 심을 끼워도 구동 명령은 같지만 회로의 전류는
            달라집니다. 이 시험은 같은 전원과 명령에서 두 장치의 차이를 봅니다.
          </p>
        </Notes>
      </div>
    </>
  )
}

const demo = [
  "0.49,-0.51,0.01,-0.02,0.02",
  "6.51,-6.47,0.03,0,-0.01",
  "6.45,-6.39,-0.02,0.02,0.01",
  "0.54,-0.49,0.02,-0.01,-0.02",
  "0.47,-0.49,0,-0.01,0",
  "6.55,-6.51,0,0.03,0.03",
  "6.40,-6.42,-0.01,0.02,0.01",
  "0.48,-0.51,0.02,0.03,-0.01",
].join("\n")
export function Contrast() {
  const [text, edit] = useState(""),
    [error, set] = useState(1),
    [training, practice] = useState(false)
  const result = analyze(text, error)
  return (
    <div className="board rodContrast">
      <div className="pad">
        <h3>네 줄을 한 묶음으로 입력</h3>
        <p>
          종이 기록지의 각도 다섯 칸을 쉼표나 탭으로 구분합니다. 수지, 페라이트, 페라이트, 수지 순서를
          지킵니다.
        </p>
        <label className="stack">
          <span>f 닫음, r 닫음, f 열림, r 열림, 전원 끔 (°)</span>
          <textarea
            rows={9}
            spellCheck={false}
            value={text}
            onChange={(e) => {
              edit(e.target.value)
              practice(false)
            }}
            placeholder="한 줄에 다섯 값"
          />
        </label>
        <div className="row">
          <button
            type="button"
            className="btn quiet"
            onClick={() => {
              edit(demo)
              practice(true)
            }}
            disabled={!!text}
          >
            계산 예시 넣기
          </button>
          <button
            type="button"
            className="btn quiet"
            onClick={() => {
              edit("")
              practice(false)
            }}
            disabled={!text}
          >
            내용 지우기
          </button>
        </div>
        {training && <p>연습용으로 만든 숫자입니다. 측정 전에는 지우세요.</p>}
      </div>
      <div className="stage pad">
        <h3>두 심을 구분할 수 있을까요?</h3>
        <Range
          label="한 각도의 최대 판독 오차"
          min={0.05}
          max={8}
          value={error}
          step={0.05}
          onChange={set}
          display={"±" + n(error, 2) + "°"}
        />
        {!result ? (
          <p>
            {text
              ? "네 줄 단위로 확인하세요. 한 줄마다 −180°부터 180°까지 숫자 다섯 개가 필요합니다."
              : "동일한 간격과 명령 단계에서 두 묶음 이상을 비교합니다."}
          </p>
        ) : (
          <>
            <div className="gridtable">
              <table>
                <thead>
                  <tr>
                    <th>묶음</th>
                    <th>수지</th>
                    <th>페라이트</th>
                    <th>차이</th>
                  </tr>
                </thead>
                <tbody>
                  {result.blocks.map((q, i) => (
                    <tr key={i}>
                      <td>{i + 1}</td>
                      <td>{signed(q.blank, 2)}°</td>
                      <td>{signed(q.rod, 2)}°</td>
                      <td>{signed(q.extra, 2)}°</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Figures
              items={[
                ["전원 끔 최대", n(result.drift, 2) + "°"],
                ["차이 판정 문턱", n(result.margin * 4, 2) + "°"],
              ]}
            />
            <p aria-live="polite">
              {!result.clean
                ? "열린 고리에서도 오차 범위보다 큰 회전이 보입니다."
                : !result.sign
                  ? "닫은 고리에서 두 명령이 반대 방향으로 도는지 확인되지 않았습니다."
                  : !result.gain
                    ? "페라이트에 따른 증가가 모든 묶음에서 오차 범위를 넘지 못했습니다."
                    : !result.pass
                      ? "한 묶음이 더 필요합니다."
                      : training
                        ? "이 예시에서는 문턱을 넘습니다. 실측 결과가 아닙니다."
                        : "입력한 범위에서 방향 반전과 페라이트에 따른 증가가 반복됐습니다."}
            </p>
            {result.sign < 0 && (
              <p>
                f의 회전 방향이 계산과 반대입니다. 전원을 분리하고 두 쌍의 극성과 카메라 좌우를 확인하세요.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
