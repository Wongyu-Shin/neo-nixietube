"use client"
import { useState } from "react"
import { Model } from "../../model"
import { Range, Choices, Figures } from "../../ui"
import { number as n, signed } from "../../paths"
import { type Action, compareBlocks, parseBlocks, actions, torque } from "../physics"
import rig from "../../data/rig.json"
import "./bench.css"

const views = ["조립", "코일만", "고리만"] as const
export function Holder() {
  const [mode, set] = useState<(typeof views)[number]>("조립")
  const [apart, move] = useState(0),
    [a, turn] = useState(22)
  return (
    <div className="board">
      <div className="stage">
        <Model kind="rig" mode={mode} amount={apart} turn={a} />
      </div>
      <div className="pad">
        <Choices label="구리 시험대" items={views} value={mode} onChange={set} />
        {mode !== "고리만" && (
          <Range
            label="코일 벌리기"
            min={0}
            max={100}
            value={apart}
            onChange={move}
            display={apart ? n(apart * 0.16) + " mm" : "조립"}
          />
        )}
        {mode !== "코일만" && (
          <Range
            label="고리의 방향"
            min={-180}
            max={180}
            value={a}
            onChange={turn}
            display={signed(a, 0) + "°"}
          />
        )}
        <p>
          {mode === "고리만"
            ? "전선 여섯 바퀴를 한 줄로 나란히 감습니다. 주황색 표식이 어느 쪽을 향하는지 위에서 봅니다."
            : mode === "코일만"
              ? "한 코일의 안쪽 얼굴과 반대편 코일의 안쪽 얼굴은 조립했을 때 24 mm 떨어져 있습니다."
              : "실 한 가닥에 구리 고리를 매달아 중심을 맞춥니다. 버튼을 누르기 전 고리가 한 바퀴 돌아도 걸릴 데가 없는지 확인하세요."}
        </p>
        <Figures
          items={[
            ["회전 고리 최소 여유", n(rig.sweep, 2) + " mm"],
            ["전체 구리선", n(rig.copper, 2) + " m"],
          ]}
        />
        <p className="small">
          STEP의 18개 부품을 두 개씩 짝지은 153쌍에서 부피가 겹치지 않았습니다. 고리의 회전 범위를 원통으로
          감싸고 가장 가까운 고정부까지 잰 거리입니다. 뚜껑과 권선 틀 사이의 설계 틈은 0.15 mm여서 인쇄 후
          맞춰 봐야 합니다. 실과 지지대는 예시입니다. 흔들림, 연결선, 테이프와 매듭은 실제 틈을 줄입니다.
        </p>
      </div>
    </div>
  )
}
const labels = ["f · 정방향", "r · 역방향", "s · 같은 위상", "a · A만", "b · B만", "열린 고리"]
export function Scale() {
  const [mode, set] = useState<Action>("f"),
    [amps, power] = useState(0.32)
  const [theta, place] = useState(0),
    [extra, join] = useState(0.01),
    [period, time] = useState(0)
  const r = torque(theta, mode, amps, extra, period)
  const target = theta + r.deg
  const ab = mode === "열린 고리"
  function wave(k: number) {
    const phase = k === 0 ? 0 : mode === "s" ? 0 : mode === "r" ? 1 : -1
    const active = k === 0 ? mode !== "b" : mode !== "a"
    return Array.from(
      { length: 161 },
      (_, i) =>
        36 +
        i * 2.8 +
        "," +
        (292 - ((40 * (active ? 1 : 0) * amps) / 0.32) * Math.sin((i / 80 + phase * 0.5) * Math.PI)),
    ).join(" ")
  }
  return (
    <div className="board">
      <div className="stage pad">
        <div className="row">
          <span className="index">위에서 본 고리</span>
          <span className="small">흐린 선이 출발점입니다.</span>
        </div>
        <svg
          className="vesselPlot"
          viewBox="0 0 520 371"
          role="img"
          aria-label={"고리의 예상 변화 " + signed(r.deg, 2) + "도와 두 코일의 전류"}
        >
          <circle cx="260" cy="119" r="88" fill="#ffffff05" stroke="#ffffff38" />
          {Array.from({ length: 36 }, (_, i) => (
            <path d="M260 32v6" stroke="#fff7" key={i} transform={"rotate(" + 10 * i + " 260 119)"} />
          ))}
          {["동 A", "북 B", "서 A", "남 B"].map((v, i) => (
            <g key={i}>
              <rect
                x={260 + 117 * Math.cos((Math.PI * i) / 2) - (i % 2 ? 48 : 15)}
                y={119 - 106 * Math.sin((Math.PI * i) / 2) - (i % 2 ? 11 : 42)}
                width={i % 2 ? 96 : 30}
                height={i % 2 ? 22 : 84}
                rx="5"
                fill={i % 2 ? "#89d6f6" : "#ff9557"}
              />
              <text
                x={260 + 160 * Math.cos((Math.PI * i) / 2)}
                y={125 - 106 * Math.sin((Math.PI * i) / 2)}
                fill={i % 2 ? "#111" : "white"}
                textAnchor="middle"
              >
                {v}
              </text>
            </g>
          ))}
          {[theta, target].map((q, i) => (
            <g key={i} transform={"rotate(" + -q + " 260 119)"} opacity={i ? 1 : 0.28}>
              <rect x="246" y="50" width="28" height="138" fill={i ? "#ceb499" : "#fff"} rx="6" />
              <circle cx="260" cy="119" r="5" fill="#151617" />
              <path d="M245 170H275" stroke="#ff6738" strokeWidth="12" />
              {ab && <path d="M245 75H275" stroke="#1a1d20" strokeWidth="8" />}
            </g>
          ))}
          <path d="M36 251H484M36 292H484M36 333H484" stroke="#ffffff30" />
          {[0, 1].map((k) => (
            <polyline
              key={k}
              points={wave(k)}
              stroke={k ? "#89d6f6" : "#ff9557"}
              fill="none"
              strokeWidth="3"
            />
          ))}
          <text x="36" y="364" fill="#ff9557">
            A 전류
          </text>
          <text x="121" y="364" fill="#89d6f6">
            B 전류
          </text>
          <text x="484" y="364" textAnchor="end">
            한 주기 1.02 ms
          </text>
        </svg>
        <Figures
          items={[
            ["처음 0.20초 추정", signed(r.deg, 2) + "°"],
            ["시작 토크", signed(r.nm, 3) + " µN·m"],
            ["고리의 유도 전류", n(r.induced * 1000, 1) + " mA"],
            ["고리의 발열", n(r.loss * 1000, 3) + " mW"],
          ]}
        />
      </div>
      <div className="pad">
        <Choices
          label="구동 명령"
          items={actions}
          value={mode}
          onChange={set}
          format={(a) => labels[actions.indexOf(a)]}
        />
        <Choices
          label="한 쌍의 전류 추정"
          items={[0.08, 0.16, 0.32]}
          value={amps}
          onChange={power}
          format={(a) => n(a, 2) + " A"}
        />
        <Range
          label="출발 각도"
          min={-90}
          max={90}
          step={1}
          value={theta}
          onChange={place}
          display={signed(theta, 0) + "°"}
        />
        <Range
          label="이음부 추가 저항"
          min={0}
          max={0.15}
          step={0.005}
          value={extra}
          onChange={join}
          display={n(extra * 1000, 0) + " mΩ"}
        />
        <Range
          label="실의 비틀림 진동 주기"
          min={0}
          max={4}
          step={0.1}
          value={period}
          onChange={time}
          display={period ? n(period) + " s" : "복원력 제외"}
        />
        <p>
          {ab
            ? "고리 한 곳을 끊고 f를 보내는 대조군입니다. 코일은 켜져 있어도 고리를 한 바퀴 흐르는 전류는 없습니다."
            : mode === "s" || mode === "a" || mode === "b"
              ? "회전하지 않는 자기장도 기울어진 도체를 정렬할 수 있습니다. 출발 각도를 바꿔 보세요."
              : "전류 두 개가 한 주기의 ¼만큼 어긋납니다. f와 r의 순서를 바꿨을 때 회전 방향이 따라 바뀌어야 합니다."}
        </p>
        <p className="small">
          고리를 조금 비틀었다가 놓아 같은 방향으로 돌아오는 시간을 재면 실의 주기를 넣을 수 있습니다.
          각도는 초기 토크가 유지되고 공기 저항과 접합 무게가 없을 때의 추산입니다.
        </p>
      </div>
    </div>
  )
}

const example =
  "9.6, -9.8, -9.5, 9.7, 0.2, 0, 0.1, 0.3\n9.4, -9.1, -9.7, 9.6, 0.1, 0, 0, -0.1\n9.7, -9.8, -9.6, 9.7, 0.2, -0.1, 0, 0.1"
function record(
  data: number[][],
  r: ReturnType<typeof compareBlocks>,
  resolution: number,
  control: number,
  example: boolean,
) {
  const header =
    "closed_f1_deg,closed_r1_deg,closed_r2_deg,closed_f2_deg,open_f1_deg,open_r1_deg,open_r2_deg,open_f2_deg,corrected_deg,resolution_deg,max_control_deg,source"
  const csv = [
    header,
    ...data.map((x, j) =>
      [...x, r.corrected[j], resolution, control, example ? "example" : "entry"].join(","),
    ),
  ].join("\r\n")
  const a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }))
  a.download = example ? "spin-example.csv" : "spin-trials.csv"
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
export function ABBA() {
  const [value, edit] = useState(""),
    [resolution, limit] = useState(1),
    [control, bound] = useState(0)
  const rows = parseBlocks(value)
  const r = rows && compareBlocks(rows, resolution, control)
  const demo = value === example
  return (
    <div className="board">
      <div className="stage pad rawLab">
        <div className="row">
          <b>한 줄이 한 회차입니다</b>
          <span>{demo ? "연습용 가상값" : "단위 °"}</span>
        </div>
        <div className="sequence">
          {["f", "r", "r", "f"].map((v, i) => (
            <span key={i}>
              <small>0{i + 1}</small>
              {v}
            </span>
          ))}
        </div>
        <label>
          연결한 고리 네 번, 이어서 끊은 고리 네 번
          <textarea
            aria-label="회차별 회전각 여덟 개"
            rows={6}
            value={value}
            onChange={(e) => edit(e.target.value)}
            placeholder="회전각 8개를 쉼표로 구분해 적으세요."
            spellCheck={false}
          />
        </label>
        <div className="row">
          <button type="button" className="btn quiet" disabled={value !== ""} onClick={() => edit(example)}>
            가상값 넣기
          </button>
          <button type="button" className="btn quiet" onClick={() => edit("")} disabled={!value}>
            비우기
          </button>
        </div>
        <small>영상과 기록은 서버로 보내지 않습니다. 페이지를 떠나기 전에 측정값을 저장하세요.</small>
      </div>
      <div className="pad">
        <Range
          label="각도 판독 오차"
          min={0.1}
          max={12}
          step={0.1}
          value={resolution}
          display={"±" + n(resolution) + "°"}
          onChange={limit}
        />
        <Range
          label="무전류 대조의 최대 변화"
          min={0}
          max={20}
          step={0.1}
          value={control}
          display={n(control) + "°"}
          onChange={bound}
        />
        {!r || !rows ? (
          <p aria-live="polite">
            {value
              ? "한 줄마다 −180~180° 사이의 숫자 여덟 개를 입력하세요."
              : "반시계 방향은 양수, 시계 방향은 음수로 적습니다. 처음에는 가상값으로 확인할 수 있습니다."}
          </p>
        ) : (
          <>
            <Figures
              items={[
                ["보정 평균", signed(r.mean, 2) + "°"],
                ["판단 문턱", n(r.limit, 2) + "°"],
                ["회차 간 표준편차", rows.length > 1 ? n(r.sd, 2) + "°" : "한 회차"],
                ["대조군 차이 최대", n(r.drift, 2) + "°"],
              ]}
            />
            <h3 aria-live="polite">
              {demo ? "가상값 · " : ""}
              {rows.length < 3
                ? "세 회차 이상 필요합니다"
                : !r.reversal
                  ? "양방향 반전이 불분명합니다"
                  : !r.clear
                    ? "오차와 구분하기 어렵습니다"
                    : r.mean < 0
                      ? "반전은 있지만 방향이 반대입니다"
                      : "방향 반전이 문턱을 넘습니다"}
            </h3>
            <small>
              세 회차 이상, 매 회차 f와 r의 평균 방향이 반대여야 합니다. 무전류 대조와 각도 오차를 실제
              값으로 바꿔 주세요.
            </small>
            <button
              type="button"
              className="btn"
              onClick={() => record(rows, r, resolution, control, demo)}
            >
              회전각 저장 · CSV ↓
            </button>
          </>
        )}
      </div>
    </div>
  )
}
