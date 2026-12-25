"use client"
import { useState } from "react"
import { number as n, signed } from "../../paths"
import { Choices, Figures, Range, Notes } from "../../ui"
import { detailedLimit } from "../photo"
import { Model } from "../../model"
import {
  suspension,
  reading,
  checkTravel,
  ringMass,
  standard,
  orders,
  camera,
  type Command,
  pulseLength,
} from "./travel"

const views = ["고리", "표식", "전체 길이"] as const
const hints = { f: "f 순방향", r: "r 역방향", a: "a 동서만", b: "b 남북만", s: "s 동시에" }
const mm = (x: number) => n(x, 3) + " mm"

export function Deflection() {
  const [view, change] = useState<(typeof views)[number]>("고리")
  const [gap, place] = useState(5)
  const [joint, close] = useState(0.01)
  const [level, send] = useState(2)
  const [mode, choose] = useState<Command>("f")
  const [ms, tick] = useState(500)
  const [length, suspend] = useState(standard.length)
  const [weight, weigh] = useState(standard.weight)
  const [keep, damp] = useState(standard.keep)
  const [span, setSpan] = useState(960)
  const [px, limit] = useState(0.5)
  const [margin, extra] = useState(0.025)
  const [noise, measure] = useState(0.01)
  const row = reading(gap, level, joint, mode)
  const response = suspension(row, { length, weight, keep })
  const at = (time: number) => response.at(time / 1000).mm
  const pos = at(ms),
    target = at(500)
  const ref = suspension(reading(5, 2, 0.01, mode)).at(ms / 1000).mm
  const x = (t: number) => 58 + 0.382 * t
  const y = (dx: number) => 106 - dx * 278
  const metrology = camera(span, px, margin, noise)
  const minimum = metrology.minimum(target)
  return (
    <>
      <div className="pair">
        <div className="stack">
          <Choices items={views} label="고리와 눈금 보기" value={view} onChange={change} />
          <Model kind="lateral" mode={view} turn={ref} />
          <p className="small">
            3D는 간격 5 mm, 2단계, 이음부 10 mΩ, 실 600 mm의 기준 배치입니다. 전류 순서와 시각을 바꾸면
            표식이 움직입니다. 실제 비율이라 멀리서는 거의 보이지 않습니다. 전체 길이에서는 실의 중심을 한
            화소로 표시합니다. 고리의 기울기는 그래프 아래 숫자로만 표시합니다.
          </p>
        </div>
        <div className="stack">
          <Choices
            label="좌우 시험 전류 순서"
            items={orders}
            value={mode}
            onChange={choose}
            format={(k) => hints[k]}
          />
          <div>
            <h3>심과 고리 아래 가로선의 거리</h3>
            <Choices
              items={[3, 5, 8, 12]}
              label="수평 힘 시험의 간격"
              value={gap}
              format={(v) => v + " mm"}
              onChange={place}
            />
          </div>
          <Choices
            items={[1, 2]}
            label="수평 힘 시험 단계"
            value={level}
            format={(v) => v + "단계"}
            onChange={send}
          />
          <div>
            <h3>이음부에서 더해진 저항</h3>
            <Choices
              items={[0.005, 0.01, 0.05]}
              value={joint}
              label="수평 힘 시험 접점"
              format={(v) => v * 1000 + " mΩ"}
              onChange={close}
            />
          </div>
          <Figures
            items={[
              ["평균 수평 힘", signed(row.force, 3) + " µN"],
              ["0.50초 뒤", signed(target, 3) + " mm"],
              ["A 전류 실효값", n(row.amp[0], 3) + " A"],
              ["B 전류 실효값", n(row.amp[1], 3) + " A"],
            ]}
          />
          <p className="small">
            남쪽에서 볼 때 오른쪽이 양수입니다.{" "}
            {mode === "s"
              ? "두 전류를 동시에 보내도 작은 힘이 생길 수 있어 영점 확인에 쓰지 않습니다."
              : mode === "a" || mode === "b"
                ? "한 쌍만 가동하면 중심에 정확히 맞춘 고리의 수평 힘이 사라집니다."
                : "f와 r에서 방향이 뒤집히는지 확인합니다. 1 µN은 100만분의 1 뉴턴입니다."}
          </p>
        </div>
      </div>
      <div className="pair space">
        <div className="stack">
          <h3>전류가 끊긴 뒤에도 조금 더 갑니다</h3>
          <svg
            role="img"
            aria-label="처음 1초 동안 고리 중심의 이동량"
            viewBox="0 0 460 219"
            className="swTrack"
          >
            <rect
              x="58"
              y="20"
              width={0.382 * 1000 * pulseLength}
              height="165"
              fill="currentColor"
              opacity=".08"
            />
            {[0.2, 0, -0.2].map((v) => (
              <g key={v}>
                <path d={"M58 " + y(v) + "H440"} stroke="currentColor" opacity=".3" />
                <text x="44" y={y(v) + 5} textAnchor="end">
                  {signed(v, 1)}
                </text>
              </g>
            ))}
            <text x="14" y="15">
              mm
            </text>
            <text x="70" y="37">
              통전
            </text>
            {[0, 250, 500, 750, 1000].map((t) => (
              <text key={t} x={x(t)} y="211" textAnchor="middle">
                {t === 1000 ? "1초" : n(t / 1000, 2)}
              </text>
            ))}
            <polyline
              points={Array.from({ length: 201 }, (_, j) => x(5 * j) + "," + y(at(5 * j))).join(" ")}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.7"
            />
            <path d={"M" + x(ms) + " 19V183"} stroke="currentColor" strokeDasharray="4 5" />
            <circle cx={x(ms)} cy={y(pos)} r="5" fill="var(--accent)" />
          </svg>
          <Range
            label="점등 시작부터 경과"
            value={ms}
            min={0}
            max={1000}
            step={1}
            onChange={tick}
            display={n(ms / 1000, 3) + "초"}
          />
          <Figures
            items={[
              ["고리 중심", signed(pos, 3) + " mm"],
              ["고리 기울기", signed(response.at(ms / 1000).mrad, 3) + " mrad"],
            ]}
          />
        </div>
        <div className="stack">
          <h3>매다는 조건을 바꿔 보기</h3>
          <Range
            label="실의 자유 길이"
            value={length}
            min={300}
            max={1000}
            step={10}
            onChange={suspend}
            display={length + " mm"}
          />
          <Range
            label="구리선 무게에 더한 비율"
            min={1}
            max={1.5}
            step={0.01}
            value={weight}
            onChange={weigh}
            display={n(100 * (weight - 1), 0) + "% · " + n(weight * ringMass, 3) + " g"}
          />
          <Range
            label="한 주기 뒤 남는 진폭"
            min={0.3}
            max={1}
            step={0.01}
            value={keep}
            onChange={damp}
            display={n(keep * 100, 0) + "%"}
          />
          <Figures
            items={[
              ["좌우 운동의 긴 주기", n(response.periods[0], 3) + "초"],
              ["기울기의 짧은 주기", n(response.periods[1], 3) + "초"],
            ]}
          />
          <p>
            고리 아래쪽을 밀면 실과 함께 움직이면서 기울기도 합니다. 1 mrad는 약 0.057°입니다. 무게를 재고,
            전류를 끈 상태에서 좌우로 조금만 흔들어 한 주기가 얼마나 걸리는지와 다음 진폭을 먼저 확인하세요.
          </p>
          <div>
            <button
              className="btn quiet"
              onClick={() => {
                place(5)
                close(0.01)
                send(2)
                choose("f")
                tick(500)
                suspend(600)
                weigh(1.08)
                damp(0.7)
              }}
            >
              5 mm 기준 조건으로
            </button>
          </div>
        </div>
      </div>
      <div className="space">
        <Notes title="지금 가진 카메라로 구별할 수 있을까요?" open>
          <div className="pair">
            <div className="stack">
              <Range
                label="고정선 사이의 화소 수"
                min={300}
                max={Math.floor((detailedLimit * 0.84) / 10) * 10}
                step={10}
                value={span}
                onChange={setSpan}
                display={span + " px"}
              />
              <Range
                label="각 선의 중심 오차"
                min={0.25}
                max={2}
                step={0.25}
                value={px}
                onChange={limit}
                display={n(px, 2) + " px"}
              />
              <Range
                label="한 쌍에서 그 밖의 위치 오차"
                min={0}
                max={0.08}
                step={0.001}
                value={margin}
                onChange={extra}
                display={mm(margin)}
              />
              <Range
                label="대조군의 가장 큰 흔들림"
                min={0}
                max={0.1}
                step={0.001}
                value={noise}
                onChange={measure}
                display={mm(noise)}
              />
            </div>
            <div className="stack">
              <Figures
                items={[
                  ["예상 이동 · 0.50초", signed(target, 3) + " mm"],
                  ["한 쌍의 오차", "±" + mm(metrology.single)],
                  ["넘어야 할 이동량", mm(metrology.threshold)],
                  ["필요한 고정선 간격", minimum === null ? "화소만으로 불가" : n(minimum, 0) + " px"],
                ]}
              />
              <p className="note">
                {mode !== "f" && mode !== "r"
                  ? "방향 판정에는 f와 r을 씁니다."
                  : Math.abs(target) > metrology.threshold
                    ? "가정한 오차에서는 예상 이동을 구별할 수 있습니다. 실제 대조군을 찍어서 다시 판정하세요."
                    : minimum === null
                      ? "고정선을 아무리 크게 찍어도 배율 외의 오차나 흔들림이 큽니다. 지지대와 촬영 시점부터 확인하세요."
                      : minimum > detailedLimit * 0.84
                        ? "이 판독기로는 더 크게 찍어도 부족합니다. 흔들림을 줄이거나 오차를 다시 재야 합니다."
                        : "이 조건에서는 방향을 판정하기 어렵습니다. 표식이 더 크게 찍히는지 무전원 상태에서 확인하세요."}
              </p>
            </div>
          </div>
          <p>
            선 중심 오차를 e px, 고정선 간격을 S px라 두면 한 장의 위치 오차를 10 × 2.12 e ÷ (S − 2e) mm
            이내로 잡았습니다. 가운데 선이 중심에서 0.6 mm 이내일 때 양 끝의 위치와 간격이 함께 흔들리는
            경우를 포함합니다. 두 장의 오차와 시차·시각·눈금·선명도에 따른 여유를 더합니다. 구하는 간격은
            원본 사진에서 확보해야 합니다. 사진 파일을 확대한 값은 쓸 수 없습니다.
          </p>
          <p>
            판독기는 긴 변을 최대 {n(detailedLimit, 0)} px로 줄이고 두 고정선이 폭의 55~84%를 차지할 때만
            읽습니다. 압축으로 선이 뭉개지면 화소 수가 충분해도 다시 촬영합니다. 기본 오차는 시험
            가정입니다. 판정을 통과하도록 오차를 줄여 입력하지 마세요.
          </p>
        </Notes>
      </div>
    </>
  )
}

export function LateralLog() {
  const [value, write] = useState("")
  const [error, limit] = useState(0.05)
  const result = checkTravel(value, error)
  return (
    <div className="pair">
      <div className="stack">
        <h3>한 줄에 기록지 한 회분</h3>
        <p>
          f 닫음, f 열림, r 닫음, r 열림, 전원 끔, a 단독, b 단독 순입니다. 각 이동량을 mm로 넣습니다.
          오른쪽은 양수, 왼쪽은 음수입니다. 공백이나 쉼표로 구분합니다.
        </p>
        <textarea
          className="swEntries"
          aria-label="수평 시험 한 줄에 일곱 값"
          placeholder="f닫음 f열림 r닫음 r열림 끔 a b"
          rows={5}
          value={value}
          onChange={(e) => write(e.currentTarget.value)}
        />
        <Range
          label="사진 한 쌍당 가장 큰 오차"
          value={error}
          min={0.001}
          max={0.3}
          step={0.001}
          display={mm(error)}
          onChange={limit}
        />
      </div>
      <div className="stack" aria-live="polite">
        <h3>
          {!value.trim()
            ? "세 회 이상 비교합니다"
            : !result
              ? "일곱 값을 확인하세요"
              : result.pass
                ? "모든 회차에서 방향이 바뀌었습니다"
                : "판정을 보류합니다"}
        </h3>
        <p>
          닫은 고리에서 열린 고리의 이동량을 뺍니다. 두 번의 판독 오차에 열림·전원 끔·단독 구동 중 가장 큰
          절댓값을 더합니다. 이 값보다 양쪽 차이가 모두 크고 f는 음수, r은 양수여야 합니다.
        </p>
        {value.trim() && !result && (
          <p>각 값은 −1.2에서 1.2 사이의 숫자여야 합니다. 소수점은 마침표를 쓰세요.</p>
        )}
        {result && (
          <div className="gridtable">
            <table>
              <thead>
                <tr>
                  {["회", "f 차이", "r 차이", "기준 mm", "방향"].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {result.trials.map((r, k) => (
                  <tr key={k}>
                    <td>{k + 1}</td>
                    <td>{signed(r.left, 3)}</td>
                    <td>{signed(r.right, 3)}</td>
                    <td>{n(r.threshold, 3)}</td>
                    <td>{r.pass ? "일치" : "보류"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="small">
          반복 횟수는 탐색용 기준입니다. 한 회라도 틀리면 접촉, 누락된 전류, 영상 반전, 지지대 떨림을 먼저
          확인합니다. 판정은 힘의 방향에만 적용합니다. 입력은 새로고침하면 사라집니다.
        </p>
      </div>
    </div>
  )
}
