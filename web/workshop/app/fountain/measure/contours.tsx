"use client"
import { useState } from "react"
import data from "../../data/gauge.json"
import { Figures, Range, Choices } from "../../ui"
import { number as n } from "../../paths"

const angles = ["후퇴각 121.5°", "기준 132.8°", "전진각 146.8°"]
const mm = (v: number) => n(v, 3) + " mm"
function curve(v: number[][], ox: number, oy: number, s: number) {
  const points = [
    ...v
      .slice()
      .reverse()
      .map(([x, y]) => [-x, y]),
    ...v.slice(1),
  ]
  return points.map(([x, y], i) => (i === 0 ? "M" : "L") + (ox + x * s) + "," + (oy - y * s)).join("")
}
export function Width() {
  const [i, choose] = useState(1)
  const [j, set] = useState(20)
  const row = data.sections[i],
    d = data.checks[j][0]
  const min = data.checks[j][1],
    max = data.checks[j][3]
  const w = row.free.width
  const left = 173 - 5 * d,
    right = 173 + 5 * d
  const y = 138
  const p = curve(row.free.points, 173, y, 10)
  return (
    <div className="pair center" data-gauge="width">
      <div className="ggDiagram stack">
        <Choices
          label="바닥의 접촉각"
          value={i}
          items={[0, 1, 2]}
          onChange={choose}
          format={(k) => angles[k]}
        />
        <svg
          role="img"
          aria-label="평판에 놓인 금속과 선택한 벽의 자리. 가장 넓은 곳과 밑면의 지름을 따로 표시합니다."
          viewBox="0 0 346 205"
        >
          <defs>
            <clipPath id="wallFit">
              <path d={"M0,0 H" + left + " V139 H0Z M346,0 H" + right + " V139 H346Z"} />
            </clipPath>
          </defs>
          <path
            d={"M" + left + " 32 V138 H" + right + " V32"}
            strokeWidth="7"
            stroke="#434d50"
            fill="none"
          />
          <path d={p + " Z"} fill="#b5cdce" stroke="#e7f5f4" />
          <path d={p + " Z"} clipPath="url(#wallFit)" fill="#ff9b5c" />
          <path
            d={"M" + left + " 22 H" + right + "M" + left + " 17v10 M" + right + " 17v10"}
            stroke="#a9b3b5"
          />
          <text x="173" y="13" textAnchor="middle">
            가상 벽 사이 {n(d, 2)} mm
          </text>
          <line
            x1={173 - w * 5}
            y1={y - 10 * row.free.rise}
            x2={173 + w * 5}
            y2={y - 10 * row.free.rise}
            strokeDasharray="3 3"
            stroke="#385152"
          />
          <text x="173" y={y - 10 * row.free.rise - 4} textAnchor="middle" fill="#173137">
            가장 넓은 곳 {n(w, 2)} mm
          </text>
          <path
            d={
              "M" +
              (173 - row.free.foot * 5) +
              " 153h" +
              row.free.foot * 10 +
              "M" +
              (173 - row.free.foot * 5) +
              " 148v10 M" +
              (173 + row.free.foot * 5) +
              " 148v10"
            }
            stroke="#a9b3b5"
            fill="none"
          />
          <text x="173" y="171" textAnchor="middle">
            밑면 {n(row.free.foot, 2)} mm
          </text>
          <path d="M18 191h50m-50 -4v8m50 -8v8" stroke="currentColor" />
          <text x="76" y="195">
            5 mm
          </text>
        </svg>
        <Range
          label="가상의 몸통 안지름"
          min={0}
          max={data.checks.length - 1}
          value={j}
          step={1}
          display={n(d, 2) + " mm"}
          onChange={set}
        />
      </div>
      <div className="stack" aria-live="polite">
        <h3>{w > d ? "평판 모양 그대로는 들어가지 않습니다" : "평판의 금속과 벽 사이에 틈이 납니다"}</h3>
        <Figures
          items={[
            ["벽에 처음 닿는 질량", n(data.checks[j][i + 1], 3) + " g"],
            ["한쪽 " + (w > d ? "겹침" : "여유"), mm(Math.abs(w - d) / 2)],
          ]}
        />
        <p>
          회색은 세로 벽을 세울 자리이고, 주황은 벽이 없을 때의 윤곽 중 벽을 넘어가는 부분입니다. 주황이
          보이면 벽까지 포함해 모양을 다시 구해야 합니다.
        </p>
        <p>
          지금 지름에서 처음 닿는 질량은 세 접촉각에서 {n(min, 2)}~{n(max, 2)} g으로 계산됩니다.{" "}
          {min > 16
            ? "16 g으로는 세 조건 모두 닿지 않습니다."
            : max < 16
              ? "16 g이면 세 조건에서 모두 벽이 모양에 영향을 줍니다."
              : "16 g이 벽에 닿는지가 접촉각에 따라 달라집니다."}
        </p>
      </div>
    </div>
  )
}

const cases = ["빈틈 없이", "모서리에 기체"] as const
export function Corner() {
  const [kind, pick] = useState<(typeof cases)[number]>(cases[0])
  const [i, angle] = useState(1)
  const [fillet, move] = useState(8)
  const gas = kind === cases[1]
  const b = data.sections[gas ? 2 : i].body
  const [f, cut, delta] = gas ? [0, b.pocket, b.edge - b.plain] : data.radii[fillet]
  const wall = b.plain + delta
  const z = wall - b.edge
  const upper = curve(
    b.upper.map(([x, y]) => [x, y + z]),
    173,
    135,
    12,
  )
  const bottom = (s: number) =>
    gas ? b.lower.map(([x, y]) => "L" + (173 + s * 12 * x) + "," + (135 - 12 * y)) : []
  const path = gas
    ? upper + bottom(1).join("") + bottom(-1).reverse().join("") + " Z"
    : f > 0
      ? upper +
        " V" +
        (135 - 12 * f) +
        " a" +
        12 * f +
        " " +
        12 * f +
        " 0 0 1 " +
        -12 * f +
        " " +
        12 * f +
        " H" +
        (35 + 12 * f) +
        " a" +
        12 * f +
        " " +
        12 * f +
        " 0 0 1 " +
        -12 * f +
        " " +
        -12 * f +
        " Z"
      : upper + " V135H35Z"
  return (
    <div className="pair center" data-gauge="rim">
      <div className="ggDiagram stack">
        <Choices label="안쪽 모서리에 남은 것" items={cases} value={kind} onChange={pick} />
        <svg
          viewBox="0 0 346 210"
          role="img"
          aria-label="안지름 23 mm의 세로 단면과 계산한 벽의 접촉 높이. 둥근 바닥 또는 기체가 차지하는 부분은 녹색입니다."
        >
          <path d="M26 15V144H320V15" stroke="#485150" strokeWidth="18" fill="none" />
          <path fill="#448678" d="M35 99 H311 V135 H35Z" />
          <path d={path} fill="#c8d9da" stroke="#f3fcfb" strokeWidth=".7" />
          <path
            d={"M33 " + (135 - b.plain * 12) + "H313"}
            stroke="#f2884b"
            strokeDasharray="4 3"
            fill="none"
          />
          <text x="173" y="29" textAnchor="middle">
            바닥 중앙에서 {n(b.height + z, 2)} mm
          </text>
          <text x="173" y="111" textAnchor="middle" fill="#233d3f">
            벽 높이 {n(wall, 3)} mm
          </text>
          <text x="173" y="173" textAnchor="middle" fill="#ffb07b">
            주황 점선은 직각 바닥을 꽉 채웠을 때
          </text>
          <path d="M24 195h60m-60 -4v8m60 -8v8" stroke="currentColor" />
          <text x="92" y="199">
            5 mm
          </text>
        </svg>
        {gas ? (
          <p className="small">
            직각 모서리에 기체가 남는 한 가지 가정입니다. 위쪽 공간과 압력이 같고 바닥과 옆면 모두 146.8°로
            닿는 경우만 표시했습니다.
          </p>
        ) : (
          <>
            <Choices
              label="모서리가 둥근 컵의 접촉각"
              value={i}
              items={[0, 1, 2]}
              onChange={angle}
              format={(k) => angles[k]}
            />
            <Range
              label="바닥 안쪽이 둥근 반지름"
              value={fillet}
              min={0}
              max={data.radii.length - 1}
              step={1}
              onChange={move}
              display={n(f, 2) + " mm"}
            />
          </>
        )}
      </div>
      <div className="stack" aria-live="polite">
        <h3>{gas ? "모서리를 비워 두면" : "바닥에 유리가 더 있으면"}</h3>
        <Figures
          items={[
            ["금속이 못 쓰는 부피", n(cut, 3) + " mm³"],
            ["벽에서 높아진 만큼", n(delta * 1000, 1) + " µm"],
            ["곧은 벽이 젖기 시작하는 높이", mm(gas ? b.lift : f)],
            ["곧은 벽에서 젖은 길이", mm(gas ? b.depth : wall - f)],
          ]}
        />
        {gas ? (
          <p>
            금속이 바닥과 옆면에 동시에 닿아도 두 면이 만나는 모서리에 작은 틈이 생길 수 있습니다. 여기서는
            바닥을 따라 {mm(b.rim)}, 벽을 따라 {mm(b.lift)}인 틈이 생기는 해를 구했습니다. 실제 기체가 갇혀
            압축되면 이 결과는 바뀝니다.
          </p>
        ) : (
          <p>
            둥근 부분의 꼭대기보다 접촉선이 높고 벽에 닿는 각도가 같다면, 윗면 모양은 그대로 유지되고 유리가
            차지한 부피만큼 물결의 기준 높이가 올라갑니다. 여기서는 둥근 부분도 모두 금속으로 덮었습니다.
          </p>
        )}
        <p>
          기준 높이가 달라진 양은 코일로 움직인 폭에 더할 수 없습니다. 실제로 움직였는지는 같은 컵, 같은
          각도에서 시간에 따라 비교해야 합니다.
        </p>
      </div>
    </div>
  )
}
