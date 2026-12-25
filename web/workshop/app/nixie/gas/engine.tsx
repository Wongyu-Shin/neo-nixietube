"use client"
import { useState, useEffect, useRef } from "react"
import neon from "../../data/neon.json"
import { Choices, Range, Figures, Digits } from "../../ui"
import { plan, number } from "../../paths"
import "./gas.css"

type Case = (typeof neon.main)[number]
const min = (c: { back: number[] }) => Math.min(...c.back)
const show = (x: number) => number(x, x > 100 ? 0 : x >= 1 ? 2 : x === 0 ? 0 : x < 0.01 ? 4 : 3)
const short = (x: number) => (x > 0 ? show(1 / x) : "∞")
const bands = ["기체의 들뜸", "양전하의 귀환"] as const
function Grid({ field, i, src }: { field: Uint16Array | null; i: number; src: Case }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (!field || !canvas.current) return
    const ctx = canvas.current.getContext("2d")
    if (!ctx) return
    const buf = ctx.createImageData(64, 80)
    for (let p = 0; p < 5120; p++) {
      const q = Math.sqrt(field[i * 5120 + p] / neon.peak)
      buf.data.set(
        [
          13 + Math.min(242, 508 * q),
          15 + Math.min(226, 222 * q ** 1.14),
          18 + Math.max(0, 211 * q ** 2 - 16 * q),
          255,
        ],
        4 * p,
      )
    }
    ctx.putImageData(buf, 0, 0)
  }, [field, i])
  return (
    <div className="gasMap">
      <canvas width="64" height="80" ref={canvas} aria-label={src.layers + "장 속 네온의 들뜸 분포"} />
      <svg viewBox="-16 -20 32 40" aria-hidden="true">
        <g transform="scale(1 -1)">
          {neon.paths[src.digit].map((row, j) => (
            <polyline
              key={j}
              points={row.map((q) => q.join(",")).join(" ")}
              fill="none"
              stroke="#e0f6ff"
              strokeOpacity=".45"
              strokeWidth=".12"
            />
          ))}
        </g>
      </svg>
    </div>
  )
}

function Line({ row, digit, index }: { row: number[]; digit: number; index: number }) {
  const levels = neon.paths[digit]
  const top = Math.max(...row, 0.0001)
  const value = levels[index]
  const p = value[Math.floor((value.length - 1) / 2)],
    q = value[Math.floor(value.length / 2)]
  return (
    <svg
      viewBox="-16 -20 32 40"
      role="img"
      aria-label={"음극 " + digit + "의 귀환 분포와 " + (index + 1) + "번 구간"}
    >
      <g transform="scale(1 -1)" strokeLinecap="round">
        {levels.map((pts, j) => (
          <polyline
            key={j}
            points={pts.map((x) => x.join(",")).join(" ")}
            fill="none"
            strokeWidth="1"
            stroke={color(row[j] / top)}
          />
        ))}
        <polyline
          points={value.map((x) => x.join(",")).join(" ")}
          fill="none"
          strokeWidth=".38"
          stroke="#eeffff"
        />
        <circle
          cx={(p[0] + q[0]) * 0.5}
          cy={(p[1] + q[1]) * 0.5}
          r="1.15"
          stroke="#fff"
          fill="none"
          strokeWidth=".16"
        />
      </g>
    </svg>
  )
}
function color(q: number) {
  return "rgb(" + [63 + q * 192, 80 + q * 94, 97 - q * 20].map(Math.round).join(",") + ")"
}
function Bars({ row, i, select }: { row: number[]; i: number; select: (x: number) => void }) {
  const top = Math.max(...row, 0.00001)
  return (
    <div className="gasBars" role="group" aria-label="음극의 열두 구간">
      {row.map((v, j) => (
        <button
          type="button"
          key={j}
          aria-label={j + 1 + "번 구간 " + show(v)}
          title={show(v)}
          aria-pressed={i === j}
          onClick={() => select(j)}
        >
          <span style={{ height: Math.max(2, (64 * v) / top), background: color(v / top) }} />
          {j + 1}
        </button>
      ))}
    </div>
  )
}
export function Compare() {
  const [digit, choose] = useState(6),
    [p, pressure] = useState(6),
    [v, volts] = useState(190)
  const [g, setG] = useState(0.18),
    [mode, pick] = useState<(typeof bands)[number]>(bands[0])
  const [field, setField] = useState<Uint16Array | null>(null),
    [missing, fail] = useState(false),
    [segment, locate] = useState(-1)
  useEffect(() => {
    const c = new AbortController()
    fetch(plan("neon-map.bin"), { signal: c.signal })
      .then((res) => {
        if (!res.ok) throw Error()
        return res.arrayBuffer()
      })
      .then((buffer) => {
        if (buffer.byteLength !== neon.main.length * 5120 * 2) throw Error()
        const data = new DataView(buffer)
        setField(Uint16Array.from({ length: buffer.byteLength / 2 }, (_, i) => data.getUint16(i * 2, true)))
      })
      .catch(() => {
        if (!c.signal.aborted) {
          fail(true)
          pick(bands[1])
        }
      })
    return () => c.abort()
  }, [])
  const rows = neon.main.filter((d) => d.torr === p && d.V === v && d.digit === digit)
  const id = segment < 0 ? rows[0].back.indexOf(min(rows[0])) : segment
  const maps = mode === bands[0]
  return (
    <div className="board gasBoard">
      <div className="stage pad">
        <Choices items={bands} value={mode} onChange={pick} label="분포 선택" />
        <div className="gasDuo">
          {rows.map((c) => (
            <figure key={c.layers}>
              <b>{c.layers === 2 ? "9 · 6" : "8 · 9 · 6"}</b>
              {maps ? (
                <Grid field={field} i={neon.main.indexOf(c)} src={c} />
              ) : (
                <Line row={c.back} index={id} digit={digit} />
              )}
              <div>
                <strong>{show(maps ? c.excited : c.back[id])}</strong>
              </div>
              <small>{maps ? "전자당 들뜸 수" : id + 1 + "번 구간 귀환"}</small>
            </figure>
          ))}
        </div>
        {!maps && <Bars row={rows[0].back} i={id} select={locate} />}
        <small>
          {maps
            ? field
              ? "32 × 40 mm를 정면 투영했습니다. 흰 실선은 음극입니다. 두 그림 모두 같은 색 눈금을 씁니다."
              : missing
                ? "분포 파일을 가져오지 못했습니다. 다른 탭에서 귀환 수를 볼 수 있습니다."
                : "들뜸 위치를 불러오고 있습니다."
            : "막대를 누르면 같은 구간을 비교합니다. 아래 막대는 두 장의 귀환 수입니다. 선의 색은 그림마다 가장 높은 값을 기준으로 정했습니다."}
        </small>
        {maps && (
          <div className="keyNe">
            <span>0</span>
            <i />
            <span>{neon.peak}회 / 칸</span>
          </div>
        )}
      </div>
      <div className="pad">
        <div>
          <div className="tag">음극으로 고른 숫자</div>
          <Choices
            label="시험 음극"
            items={[6, 9]}
            value={digit}
            onChange={(n) => {
              choose(n)
              locate(-1)
            }}
          />
        </div>
        <div>
          <div className="tag">네온 압력 · Torr</div>
          <Choices
            label="네온 압력"
            items={neon.pressures}
            value={p}
            onChange={(n) => {
              pressure(n)
              locate(-1)
            }}
          />
        </div>
        <div>
          <div className="tag">전극 사이 전압 · V</div>
          <Choices
            label="네온 전압"
            items={neon.volts}
            value={v}
            onChange={(n) => {
              volts(n)
              locate(-1)
            }}
          />
        </div>
        <Range
          label="양전하당 전자 방출 가정 γ"
          min={0}
          max={0.5}
          step={0.005}
          value={g}
          onChange={setG}
          display={number(g, 3)}
        />
        <table>
          <thead>
            <tr>
              <th>전자 1개 기준</th>
              <th>두 장</th>
              <th>세 장</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["평균 귀환", ...rows.map((c) => show(c.returned))],
              ["가장 약한 구간", ...rows.map((c) => show(min(c)))],
              ["필요한 γ", ...rows.map((c) => short(c.rho))],
              ["세대당 배수", ...rows.map((c) => show(g * c.rho) + "배")],
            ].map((r, j) => (
              <tr key={j}>
                {r.map((s, i) =>
                  i ? (
                    <td key={i}>{s}</td>
                  ) : (
                    <th key={i} scope="row">
                      {s}
                    </th>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="small" aria-live="polite">
          선택한 가정에서 전자 수는 두 장일 때 {outcome(rows[0], g)}, 세 장일 때 {outcome(rows[1], g, "끝")}{" "}
          각 막대는 512개씩 같은 수로 출발시킨 결과입니다.
        </p>
        {rows.some((r) => r.timeout > 0) && (
          <small>
            시간 제한으로 끝난 전자 수는 출발 전자 100개당 최대{" "}
            {show(Math.max(...rows.map((r) => r.timeout)) * 100)}개입니다.
          </small>
        )}
      </div>
    </div>
  )
}
function outcome(c: Case, g: number, end = "") {
  const q = c.rho * g
  const word = q > 1 ? "늘어" : q < 1 ? "줄어" : "유지돼"
  return end
    ? q > 1
      ? "늘어납니다."
      : q < 1
        ? "줄어듭니다."
        : "유지됩니다."
    : word === "늘어"
      ? "늘고"
      : word === "줄어"
        ? "줄고"
        : "유지되고"
}
export function Worst() {
  const [digit, choose] = useState(3),
    [caseId, pick] = useState(2),
    [idx, select] = useState(-1)
  const scopes = neon.stack.filter((r) => r.digit === 0)
  const scope = scopes[caseId]
  const rows = neon.stack.filter((c) => c.V === scope.V && c.torr === scope.torr)
  const row = rows.find((r) => r.digit === digit)!
  const id = idx < 0 ? row.back.indexOf(min(row)) : idx
  const weak = [...rows].sort((a, b) => min(a) - min(b))[0]
  const top = Math.max(0.001, ...rows.map(min))
  return (
    <div className="board">
      <div className="stage pad">
        <div className="gasSingle">
          <Line row={row.back} digit={digit} index={id} />
        </div>
        <div className="row">
          <b>
            {digit}의 {id + 1}번 구간
          </b>
          <span>{show(row.back[id])}</span>
        </div>
        <Bars row={row.back} i={id} select={select} />
        <small>선이 지지대에서 나오는 곳이 1번입니다. 막대는 이 숫자 안에서 비교합니다.</small>
      </div>
      <div className="pad">
        <Choices
          label="열 장의 조건"
          items={scopes.map((_, i) => i)}
          value={caseId}
          onChange={(n) => {
            pick(n)
            select(-1)
          }}
          format={(i) => scopes[i].torr + " Torr · " + scopes[i].V + " V"}
        />
        <Digits
          value={digit}
          label="열 장에서 하나 선택"
          onChange={(n) => {
            choose(n)
            select(-1)
          }}
        />
        <Figures
          items={[
            ["최소 귀환", show(min(row))],
            ["필요한 γ", short(row.rho)],
          ]}
        />
        <div className="neList">
          {rows.map((r) => (
            <button
              key={r.digit}
              type="button"
              onClick={() => {
                choose(r.digit)
                select(-1)
              }}
              aria-label={"음극 " + r.digit + " 최소 귀환 " + show(min(r))}
              aria-pressed={r.digit === digit}
            >
              <span>{r.digit}</span>
              <i style={{ width: (100 * min(r)) / top + "%" }} />
              <b>{show(min(r))}</b>
            </button>
          ))}
        </div>
        <small>
          {scope.V === 24
            ? "여러 숫자의 일부 구간에서 한 건도 검출되지 않았습니다."
            : "각 숫자에서 가장 적게 받은 구간끼리 비교하면 " + weak.digit + "이 가장 낮습니다."}
        </small>
      </div>
    </div>
  )
}
