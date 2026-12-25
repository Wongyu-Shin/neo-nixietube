"use client"
import { useEffect, useRef, useState } from "react"
import { Choices, Figures, Range } from "../../ui"
import { number as n, plan } from "../../paths"
import { Model } from "../../model"
import { cells, levels, name, gases, pick, exposure, estimate, surfaces, type Sample } from "./estimate"
import data from "../../data/helium.json"

const polarities = ["유리에 양전하", "유리에 음전하"] as const
const profiles = ["전기력 포함", "원래 액면"] as const
const views = ["액면", "압력 경계", "하단 확대"] as const
const format = (x: number) => n(x, x >= 100 ? 1 : x >= 1 ? 2 : 3)
function trackColor(v: number) {
  const k = Math.min(1, Math.log1p(50000 * v) / Math.log1p(300000))
  return [
    12 + Math.min(243, 340 * k ** 1.1),
    16 + Math.min(220, 223 * k ** 1.86),
    20 + Math.max(0, 194 * k ** 3.8),
    255,
  ]
}
function MapView({ s }: { s: Sample }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [source, set] = useState<ArrayBuffer | null>(null)
  const [bad, error] = useState(false)
  useEffect(() => {
    const cancel = new AbortController()
    fetch(plan("he-births.bin"), { signal: cancel.signal })
      .then((res) => {
        if (!res.ok) throw Error("지도 응답 오류")
        return res.arrayBuffer()
      })
      .then(set)
      .catch(() => {
        if (!cancel.signal.aborted) error(true)
      })
    return () => cancel.abort()
  }, [])
  useEffect(() => {
    if (!source || !canvas.current) return
    const ctx = canvas.current.getContext("2d")
    if (!ctx) {
      error(true)
      return
    }
    try {
      const counts = exposure(source, s)
      const bitmap = ctx.createImageData(cells, cells)
      for (let j = 0; j < cells; j++) {
        for (let i = 0; i < cells; i++) {
          const v = counts[(cells - 1 - j) * cells + i] / s.primaries
          bitmap.data.set(trackColor(v), 4 * (j * cells + i))
        }
      }
      ctx.putImageData(bitmap, 0, 0)
    } catch {
      error(true)
    }
  }, [source, s])
  const z = surfaces[s.mesh].edge
  const height = s.width * 1000
  return (
    <figure className="heImage">
      <div className="heStack">
        <canvas
          ref={canvas}
          width={cells}
          height={cells}
          role="img"
          aria-label={s.q + " µC/m²를 가정한 접촉선 근처의 " + name(s.atom) + " 양전하 발생 분포"}
        />
        <svg viewBox="0 0 1200 1200" aria-hidden="true">
          <defs>
            <linearGradient id="alloyHe" x2=".9" y2=".5">
              <stop stopColor="#323b45" />
              <stop offset=".6" stopColor="#a9b6c3" />
              <stop offset="1" stopColor="#707c89" />
            </linearGradient>
          </defs>
          <polygon
            points={z.map((u, i) => i * 12.5 + "," + (1200 - u)).join(" ") + " 1200,1200 0,1200"}
            fill="url(#alloyHe)"
            stroke="#d1dbe3"
            strokeWidth="3"
          />
          <path d={"M7 1200V" + (1200 - height) + "h38"} stroke="#6cded1" strokeWidth="13" fill="none" />
          <text x={47} y={1200 - height - 16} fill="#99ece2">
            유리벽 {s.sign > 0 ? "+" : "−"}
          </text>
          <text x="1094" y="146" fill="#d7dede" textAnchor="end">
            {name(s.atom)}
          </text>
          <text x="1094" y="1075" fill="#101316" textAnchor="end" fontWeight="600">
            합금 {s.sign > 0 ? "−" : "+"}
          </text>
          <path d="M64 785v30h250v-30" stroke="white" strokeWidth="5" fill="none" />
          <text x={64} y={879} fill="#fff">
            0.25 mm
          </text>
        </svg>
      </div>
      {bad ? (
        <p>발생 지도를 읽을 수 없습니다. 아래 원자료에서 같은 조건을 확인할 수 있습니다.</p>
      ) : !source ? (
        <p>발생 위치를 읽는 중입니다.</p>
      ) : null}
      <div className="heScale" aria-label="색 눈금">
        <div
          style={{
            background:
              "linear-gradient(to right," +
              Array.from(
                { length: 33 },
                (_, i) =>
                  "rgb(" +
                  trackColor(Math.expm1((Math.log1p(300000) * i) / 32) / 50000)
                    .slice(0, 3)
                    .map(Math.round)
                    .join(",") +
                  ")",
              ).join(",") +
              ")",
          }}
        />
        {[0, 0.001, 0.01, 0.1, 6].map((v, i) => (
          <span
            key={i}
            style={{
              left: (100 * Math.log1p(50000 * v)) / Math.log1p(300000) + "%",
              transform: i === 0 ? "" : i === 4 ? "translateX(-100%)" : "translateX(-50%)",
            }}
          >
            {v}
          </span>
        ))}
      </div>
      <figcaption>
        한 변이 1.2 mm인 단면입니다. 왼쪽 아래가 금속과 유리의 접점입니다. 가로와 세로가 12.5 µm인 한 칸의
        색은 처음 보낸 전자 한 개당 생긴 양전하 수를 로그 눈금으로 표시합니다. 실제 빛의 색과 밝기를 알려면
        방출된 광자를 별도로 측정해야 합니다.
      </figcaption>
    </figure>
  )
}

function comparison(s: Sample, field: "energy" | "excitation", values: number[]) {
  return data.cases
    .filter(
      (c) =>
        c.atom === s.atom &&
        c.sign === s.sign &&
        c.q === 58 &&
        c.mesh === 19 &&
        c.grid === 1 &&
        c.mode === 0 &&
        c.split === 0 &&
        (field === "energy" ? c.excitation === 1 : c.energy === 2) &&
        values.includes(c[field]),
    )
    .sort((a, b) => a[field] - b[field])
}

function Bars({ s, gamma }: { s: Sample; gamma: number }) {
  const rows = levels.map((q) => pick(q, s.sign, s.mesh >= 1000, s.atom))
  return (
    <div className="heGraph">
      <h3>다음 세대에 남는 전자 수</h3>
      <p className="small">
        점선은 전자 한 개가 다음 전자 한 개를 남기는 조건입니다. 가로 눈금은 오른쪽으로 한 칸 갈 때마다 열
        배가 됩니다.
      </p>
      <svg
        viewBox="0 0 496 267"
        className="hePlot"
        role="img"
        aria-label="전하량 여섯 단계의 전자 증폭 비교"
      >
        {[-4, -3, -2, -1, 0, 1, 2].map((k, i) => (
          <g key={i}>
            <path
              d={"M" + (75 + i * 52) + " 19V225"}
              stroke={k === 0 ? "var(--accent)" : "var(--line)"}
              strokeDasharray={k === 0 ? "5 3" : "0"}
            />
            {i > 0 && (
              <text x={75 + i * 52} y={248} textAnchor="middle">
                {String(10 ** k)}
              </text>
            )}
          </g>
        ))}
        {rows.map((r, i) => {
          const v = r.rho * gamma
          const end = 75 + 52 * (Math.log10(v) + 4)
          return (
            <g
              key={r.index}
              transform={"translate(0 " + (36 + i * 34) + ")"}
              fill={r.q === s.q ? "var(--accent)" : "currentColor"}
            >
              <text x={10} y={5}>
                {r.q}
              </text>
              <path stroke="currentColor" strokeOpacity=".16" d="M75 0H387" />
              <path
                d={"M75 0H" + end}
                stroke="currentColor"
                opacity={r.q === s.q ? 1 : 0.4}
                strokeWidth={r.q === s.q ? 5 : 2}
              />
              <circle cx={end} r={r.q === s.q ? 6 : 4} />
              <text x={482} y={5} textAnchor="end">
                {n(v, v < 0.01 ? 5 : 3)}
              </text>
            </g>
          )
        })}
      </svg>
      <p className="small">왼쪽은 유리에 남은 전하 밀도(µC/m²), 오른쪽은 다음 세대의 배수입니다.</p>
    </div>
  )
}

function Sensitivity({ s, gamma }: { s: Sample; gamma: number }) {
  return (
    <div className="stack">
      <h3>가정을 바꿔도 같은 결과일까요?</h3>
      <p>
        표는 58 µC/m²와 원래 액면을 고정합니다. 위에서 고른 기체와 전하 부호, 방출률만 이어받습니다.
        기준에서 한 항목씩 바꿀 때 1을 넘나드는지 보세요.
      </p>
      <table className="heTable">
        <thead>
          <tr>
            <th scope="col">바꾼 조건</th>
            <th scope="col">다음 세대</th>
          </tr>
        </thead>
        <tbody>
          {comparison(s, "energy", [0.5, 2, 5]).map((c) => (
            <tr key={c.index}>
              <th scope="row">
                첫 전자의 에너지 {c.energy} eV{c.energy === 2 ? " · 기준" : ""}
              </th>
              <td>{n(c.rho * gamma, 3)}배</td>
            </tr>
          ))}
          {comparison(s, "excitation", [0.8, 1.2]).map((c) => (
            <tr key={c.index}>
              <th scope="row">들뜸 단면적 {n(c.excitation, 1)}배</th>
              <td>{n(c.rho * gamma, 3)}배</td>
            </tr>
          ))}
          {data.cases
            .filter((r) => r.atom === s.atom && r.q === 58 && r.sign === s.sign && r.mesh > 1000)
            .map((c) => (
              <tr key={c.index}>
                <th scope="row">전기력 포함 · {c.mesh === 2058 ? "더 촘촘한 계산" : "표준 격자"}</th>
                <td>{n(c.rho * gamma, 3)}배</td>
              </tr>
            ))}
        </tbody>
      </table>
      <p className="small">
        입자가 부딪힐 때 전자가 빠져나오는 대신 원자 안에서 높은 에너지 상태로 옮겨 가는 현상이 들뜸입니다.
        이 충돌이 생길 확률을 정하는 면적을 바꾼 시험입니다. ±20%는 실제 물성의 오차 범위를 뜻하지 않습니다.
      </p>
    </div>
  )
}

export function Generation() {
  const [atom, gas] = useState<(typeof gases)[number]>("Ne")
  const [q, density] = useState(58)
  const [polarity, flip] = useState<(typeof polarities)[number]>(polarities[0])
  const [shape, choose] = useState<(typeof profiles)[number]>(profiles[0])
  const [view, show] = useState<(typeof views)[number]>("액면")
  const [percent, emit] = useState(1)
  const sign = polarity === polarities[0] ? 1 : -1
  const loaded = shape === profiles[0]
  const s = pick(q, sign, loaded, atom)
  const gamma = percent / 100
  const a = estimate(s, gamma)
  const base = pick(q, sign, false, atom)
  const shifted = pick(q, sign, true, atom)
  const target = surfaces[s.mesh]
  const from = sign > 0 ? "액체금속" : "유리"
  return (
    <>
      <div className="board">
        <div className="stage pad">
          <MapView s={s} />
        </div>
        <div className="pad">
          <Choices label="처음 봉입한 기체" items={gases} value={atom} onChange={gas} format={name} />
          <Choices label="전하가 남는 방향" items={polarities} value={polarity} onChange={flip} />
          <Choices label="액체에 작용하는 힘" items={profiles} value={shape} onChange={choose} />
          <h3>유리의 전하 밀도　{q} µC/m²</h3>
          <Choices label="유리의 전하 밀도" items={levels} value={q} onChange={density} />
          <Range
            label={from + "의 방출률 γ"}
            min={0.1}
            max={10}
            step={0.1}
            value={percent}
            onChange={emit}
            display={n(percent, 1) + "%"}
          />
          <p>
            양전하 100개가 {from}로 돌아올 때 전자 {n(percent, 1)}개가 다시 나온다고 둡니다. 방출률을 바꿔도
            첫 전자에서 생긴 양전하의 분포는 그대로입니다.
          </p>
          <div className="heReadout" aria-live="polite">
            <div>다음 세대에 남는 전자</div>
            <b>{n(a.next, a.next < 0.01 ? 5 : 3)}배</b>
            <p>
              {a.next < 1
                ? "계산에서 전자 수가 세대마다 줄어듭니다. 한 번의 충돌로 짧은 빛이 생길 가능성은 남습니다."
                : a.next > 1
                  ? "전기장이 그대로라면 전자 수가 늘어날 조건입니다. 실제로는 돌아온 전하가 전기장을 바꿉니다."
                  : "계산에서 전자가 한 세대를 대체합니다."}
            </p>
          </div>
          <Figures
            items={[
              ["증폭에 필요한 방출률", n(100 * a.required, 2) + "%"],
              ["드러난 유리 폭", n(s.width, 3) + " mm"],
              ["금속과 최대 전위차", n(s.V, 0) + " V"],
              ["분리된 전하량", n(s.nC, 2) + " nC"],
            ]}
          />
          <p className="small">
            각 묶음을 따로 계산한 범위는 {format(a.low)}~{format(a.high)}배입니다. 방출률이 100%를 넘으면
            양전하 한 개당 평균 한 개 넘는 전자가 필요합니다. 계산에 넣은 비율은 임의의 가정입니다.
          </p>
        </div>
      </div>
      <div className="pair space">
        <Bars s={s} gamma={gamma} />
        <Sensitivity s={s} gamma={gamma} />
      </div>
      <div className="board space">
        <div className="stage">
          <Model kind="column" mode={view} surface={target} />
        </div>
        <div className="pad">
          <Choices label="기체 원통의 관찰 위치" items={views} value={view} onChange={show} />
          <h3>유리가 금속을 다시 당긴다면</h3>
          <p>
            액면이 내려갈 때 드러난 유리와 금속이 서로 끌어당깁니다. 아래 두 단추로 회전 속도는 그대로 두고,
            전기력이 액면을 당기는 항을 넣었다 뺐다 해 보세요.
          </p>
          <Choices label="같은 속도에서 액면 비교" items={profiles} value={shape} onChange={choose} />
          <Figures
            items={[
              ["유리에서 올라간 높이", n((base.width - shifted.width) * 1000, 0) + " µm"],
              ["처음 가정한 전하 밀도", q + " µC/m²"],
              ["원래 액면에서 배수", format(base.rho * gamma)],
              ["변형된 액면에서 배수", format(shifted.rho * gamma)],
            ]}
          />
          <p>
            3D에는 현재 선택한 정지 단면을 실제 비율로 적용합니다. 선택한 면에서 전기장에 저장된 에너지는{" "}
            {n(s.uJ, 3)} µJ입니다. 9초마다 한 번씩 전부 빛으로 바꿔도 평균 {n(a.flux, 1)} µlm가 상한입니다.
          </p>
        </div>
      </div>
    </>
  )
}
