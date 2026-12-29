"use client"

import { useState } from "react"
import { Choices, Range, Figures } from "../../ui"
import { number as n, signed } from "../../paths"
import { bottle, tallBottle } from "../bottle/catalog"
import { d, sample, gapCase, id, sizeKey, placement } from "./values"

const at = [-6, 0, 2, 4, 5, 6, 7]
const pos = (v: number) => (v === 6 ? "main" : "pos" + v)
const shifts = [-500, -120, 0, 120, 500]
const move = (v: number) => (v === 0 ? "main" : "shift" + v)
const sketches = ["굵기", "위치", "조립 오차"] as const

export function Shape() {
  const [page, change] = useState<(typeof sketches)[number]>("굵기")
  const [diam, setD] = useState(3),
    [x, setX] = useState(6),
    [shift, setShift] = useState(0)
  const sizes = page === sketches[0],
    tolerance = page === sketches[2]
  const list = sizes ? d.sizes : tolerance ? shifts : at
  const k = sizes ? diam : tolerance ? shift : x
  const name = sizes ? sizeKey : tolerance ? move : pos
  const val = (j: number) => (sizes ? n(j / 10, 1) : tolerance ? signed(j, 0) : signed(j, 0))
  const q = sample(name(k))
  return (
    <div className="stack">
      <Choices label="바꿀 치수" items={sketches} value={page} onChange={change} />
      <div className="fTwin">
        <div className="fBox">
          <div className="fKey">
            <span>위　오르내린 폭 (mm)</span>
            <span>아래　드러난 면적 (mm²)</span>
          </div>
          <div className="fBars">
            {list.map((j) => {
              const r = sample(name(j))
              return (
                <button
                  type="button"
                  key={j}
                  aria-pressed={k === j}
                  onClick={() => {
                    if (sizes) setD(j)
                    else if (tolerance) setShift(j)
                    else setX(j)
                  }}
                >
                  <span>{val(j)}</span>
                  <span className="fBarBase">
                    <span style={{ width: n(r.line * 100, 4) + "%" }} />
                    <span style={{ width: n(r.area * 100, 4) + "%" }} />
                  </span>
                  <span>
                    {n(r.line, 3)}
                    <br />
                    {n(r.area, 3)}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="fSmall">
            {sizes
              ? "왼쪽은 봉 지름(mm)입니다. 컵 중심에서 6 mm 떨어진 자리에 고정합니다."
              : tolerance
                ? "왼쪽은 기준점 6 mm에서 벗어난 거리(µm)입니다. 1,000 µm가 1 mm입니다."
                : "왼쪽은 컵의 중심에서 잰 위치(mm)입니다. 양수 쪽에 코일 중심이 있습니다."}{" "}
            두 막대 모두 오른쪽 끝이 1입니다.
          </p>
        </div>
        <div className="stack">
          <svg
            className="fDrawing"
            viewBox="0 0 340 231"
            role="img"
            aria-label={"위에서 본 컵과 중심에서 " + n(q.x, 2) + " mm에 있는 봉. 점선은 입구입니다."}
          >
            <circle cx="146" cy="113" r="101" stroke="currentColor" strokeWidth="1.6" fill="none" />
            <circle
              cx="146"
              cy="113"
              r="65.87"
              strokeDasharray="3 4"
              stroke="currentColor"
              fill="none"
              opacity=".65"
            />
            <path d="M45 113H249M146 12V214" fill="none" stroke="currentColor" opacity=".22" />
            <path d="M146 113h87.83" stroke="currentColor" strokeDasharray="2 3" />
            <circle cx="233.83" cy="113" r="3" fill="currentColor" />
            <path d="M233.83 113l32 33h51" fill="none" stroke="currentColor" />
            <text x="318" y="163" textAnchor="end">
              코일 중심
            </text>
            <path
              d={"M" + (146 + (q.x * 101) / 11.5) + " 113v-40l22-22h33"}
              stroke="var(--accent)"
              fill="none"
            />
            <text x={146 + (q.x * 101) / 11.5 + 21} y="44" fill="var(--accent)">
              봉
            </text>
            <circle cx={146 + (q.x * 101) / 11.5} cy="113" r={(q.a * 101) / 11.5} fill="var(--accent)" />
            <path d="M86 140l-24 19H9" stroke="currentColor" fill="none" />
            <text x="9" y="177">
              입구
            </text>
            <text x="146" textAnchor="middle" y="202">
              내경 23 mm
            </text>
          </svg>
          <Figures
            items={[
              ["봉 지름", n(q.a * 2, 2) + " mm"],
              ["중심에서", signed(q.x, 2) + " mm"],
              ["젖은 폭", n(q.line, 3) + " mm"],
              ["면적", n(q.area, 3) + " mm²"],
            ]}
          />
          <p data-result="size">
            {sizes
              ? "가늘면 경계가 멀리 움직여도 둘레가 짧습니다. 지름과 이동 폭을 곱하고 원주율을 곱해 한 번 드러나는 면적을 구합니다."
              : tolerance
                ? "조립 중 기울거나 휘면 위치가 달라집니다. 표시한 위치에 옮겨 고정했을 때의 결과입니다."
                : "위아래로 흔들리는 두 쪽 사이에서 중심 부근은 조금만 움직입니다. 7 mm는 입구 가장자리까지 봉 표면의 여유가 0.35 mm에 불과합니다."}
          </p>
        </div>
      </div>
    </div>
  )
}

export function Drive() {
  const [g, setG] = useState(8),
    [f, setF] = useState(820)
  const all = d.frequencies.filter((a) => a >= 815)
  const c = gapCase(g, f)
  const chart = [
    { label: "4 mm　12 V · 3 A", color: "#83d8cf", data: all.map((h) => sample(id("f", h))) },
    { label: "8 mm　12 V · 3 A", color: "#c9c6f4", data: all.map((h) => sample(id("outer", h))) },
    { label: g + " mm　20 V · 5 A", color: "#ffc688", data: all.map((h) => gapCase(g, h)) },
  ]
  const x = (i: number) => 36 + i * 68,
    y = (m: number) => 205 - m * 222
  const i = all.indexOf(f)
  return (
    <div className="fTwin">
      <div className="fPanel">
        <svg
          viewBox="0 0 414 253"
          role="img"
          aria-label="물결의 속도에 따른 봉의 접촉 폭. 4 mm와 8 mm 기준을 고정하고 높은 순간 한도에서 간격을 바꿉니다."
        >
          {[0, 0.2, 0.4, 0.6, 0.8].map((j) => (
            <g key={j}>
              <path d={"M36 " + y(j) + "H377"} fill="none" stroke="#535656" />
              <text textAnchor="end" x={29} y={y(j) + 4}>
                {n(j, 1)}
              </text>
            </g>
          ))}
          {all.map((h, b) => (
            <text key={h} x={x(b)} y={228} textAnchor="middle">
              {n(h / 100, 2)}
            </text>
          ))}
          <text x="36" y="14">
            mm
          </text>
          <text x="403" y="248" textAnchor="end">
            Hz
          </text>
          <path d={"M" + x(i) + " 18v187"} stroke="#ddd" strokeDasharray="2 4" />
          {chart.map(({ color, data }) => (
            <g key={color}>
              <path
                stroke={color}
                d={"M" + data.map((v, j) => [x(j), y(v.line)]).join("L")}
                strokeWidth="2"
                fill="none"
              />
              {data.map((v, j) => (
                <circle
                  key={j}
                  cx={x(j)}
                  cy={y(v.line)}
                  r={i === j ? 5 : 2.7}
                  fill={color}
                  stroke="#1e2123"
                />
              ))}
            </g>
          ))}
        </svg>
        <div className="fLegend">
          {chart.map(({ color, label, data }) => (
            <div key={color} style={{ color }}>
              <span>{label}</span>
              <b>{n(data[i].line, 3)} mm</b>
            </div>
          ))}
        </div>
      </div>
      <div className="stack">
        <div>
          <h3>외병을 더한 뒤의 거리</h3>
          <p>첫 두 줄은 비교용으로 고정했습니다. 아래에서 황색 선의 간격과 세 선을 읽을 속도를 고르세요.</p>
        </div>
        <Range
          label="자성체 끝에서 금속 바닥까지"
          min={8}
          max={12}
          value={g}
          onChange={setG}
          display={g + " mm"}
        />
        <Range
          label="힘의 반복 속도"
          min={0}
          max={all.length - 1}
          value={i}
          onChange={(j) => setF(all[j])}
          display={n(f / 100, 2) + " Hz"}
        />
        <div className="fNumber" data-result="drive">
          {n(c.line, 3)} <small>mm</small>
        </div>
        <p>
          같은 거리에서 여섯 속도를 비교하면 가장 넓은 폭은{" "}
          {n(Math.max(...chart[2].data.map((z) => z.line)), 3)} mm입니다. 점 사이의 선은 읽기 쉽게 이어
          놓았습니다.
        </p>
        <Figures
          items={[
            ["코일 단자 피크", n(c.boundV, 2) + " V"],
            ["전류 피크", n(c.boundA, 2) + " A"],
            ["구리선 발열", n(c.copper, 3) + " W"],
            ["합금 발열", n(c.pool, 3) + " W"],
          ]}
        />
      </div>
    </div>
  )
}

export function Fit() {
  const [size, select] = useState(250),
    [gap, setGap] = useState(8)
  const [cap, setCap] = useState(0),
    [shift, setShift] = useState(0)
  const shell = size === 250 ? tallBottle : bottle
  const m = placement(shell.height, gap, cap, shift)
  const scale = 1.86,
    mid = 133
  const y = (v: number) => 286 - v * scale
  const dim = (scale * shell.width) / 2
  const neck = (scale * bottle.minNeck) / 2
  const top = y(shell.height),
    limit = y(shell.height - cap)
  const shade = m.spare <= 0 ? "var(--accent)" : "#096f64"
  return (
    <div className="fTwin">
      <div className="fBox">
        <svg
          className="fDrawing"
          viewBox="0 0 340 342"
          aria-label="세로 치수 비교. 외병의 외곽 상자, 컵과 보호관, 봉, 마개가 차지한다고 가정한 높이입니다."
          role="img"
        >
          <rect
            x={mid - dim}
            y={top}
            width={dim * 2}
            height={scale * shell.height}
            stroke="currentColor"
            strokeWidth="1.6"
            fill="none"
          />
          <path d={"M" + (mid - neck) + " " + top + "h" + neck * 2} stroke="var(--bg)" strokeWidth="3" />
          <path
            d={"M" + (mid - neck) + " " + top + "v12m" + neck * 2 + " 0V" + top}
            stroke="currentColor"
            fill="none"
          />
          <rect x={mid - neck} y={top} width={neck * 2} height={cap * scale} fill="#ad3a09" opacity=".17" />
          <path
            d={"M" + (mid - neck) + " " + limit + "H222"}
            stroke="var(--accent)"
            strokeDasharray="3 3"
          />
          <text x="226" y={limit + 4} fill="var(--accent)">
            마개 아래
          </text>
          <rect
            x={mid - 13 * scale}
            y={y(m.mouth)}
            width={26 * scale}
            height={60 * scale}
            fill="#9bacad"
            fillOpacity=".2"
            stroke="#697b80"
          />
          <rect
            x={mid - 11.5 * scale}
            y={y(m.floor + 6)}
            width={23 * scale}
            height={6 * scale}
            fill="#54777e"
          />
          <rect
            x={mid - 12 * scale}
            width={24 * scale}
            y={y(m.guard)}
            height={(m.guard - m.mouth) * scale}
            stroke={shade}
            strokeDasharray="4 2"
            fill="none"
          />
          <path
            d={"M" + (mid + 6 * scale) + " " + y(m.tip) + "V" + y(m.top)}
            stroke="var(--accent)"
            strokeWidth="1.4"
          />
          <path
            d={
              "M" +
              (mid + 6 * scale) +
              " " +
              y(m.top) +
              "h-56l-20 14H7M110 " +
              y(m.guard) +
              "h-25l-22 -16H7"
            }
            fill="none"
            stroke="currentColor"
          />
          <text x="8" y={y(m.top) + 10}>
            봉 끝
          </text>
          <text x="8" y={y(m.guard) - 20}>
            보호관
          </text>
          <path d={"M157 " + y(m.mouth) + "h64M157 " + y(m.tip) + "h64"} stroke="currentColor" />
          <text x="225" y={y(m.mouth) + 4}>
            컵의 입구
          </text>
          <text x="225" y={y(m.tip) + 4}>
            봉 하단
          </text>
          <path d="M69.76 286h126.48v18H69.76Z" fill="currentColor" />
          <text x={mid} y="323" textAnchor="middle">
            기존 받침 68 mm
          </text>
          <path d={"M78 286H38V" + top + "H65"} fill="none" stroke="currentColor" strokeOpacity=".5" />
          <text textAnchor="middle" transform={"translate(30 " + (top + 286) / 2 + ") rotate(-90)"}>
            {shell.height} mm
          </text>
        </svg>
        <p className="fSmall">
          세로 간섭을 거르는 외곽 상자입니다. 실제 목, 어깨, 바닥 곡면이나 벽 두께를 나타내지 않습니다. 봉
          두께는 강조했습니다.
        </p>
      </div>
      <div className="stack">
        <Choices
          label="바깥병 크기"
          items={[100, 250]}
          format={(v) => v + " mL"}
          value={size}
          onChange={select}
        />
        <Range
          label="자성체에서 금속까지"
          min={8}
          max={12}
          value={gap}
          onChange={setGap}
          display={gap + " mm"}
        />
        <Range
          label="마개가 안으로 들어올 높이 가정"
          min={0}
          max={30}
          value={cap}
          onChange={setCap}
          display={cap + " mm"}
        />
        <Range
          label="목을 지날 때 옆으로 치우침"
          min={0}
          max={0.8}
          step={0.05}
          value={shift}
          onChange={setShift}
          display={n(shift, 2) + " mm"}
        />
        <Figures
          items={[
            ["보호관 위", signed(m.spare, 2) + " mm"],
            ["봉만 둘 때", signed(m.room, 2) + " mm"],
            ["목 한쪽 여유", signed(m.slip, 2) + " mm"],
            ["받침 한쪽 여유", signed((68 - shell.width) / 2, 1) + " mm"],
          ]}
        />
        <p data-result="fit">
          {m.spare <= 0 ? "보호관 위 여유가 없습니다. " : "높이만 보면 여유가 남습니다. "}
          {m.room <= 0 && "보호관을 빼도 봉이 걸립니다. "}
          {m.slip <= 0 && "목에서 접촉하거나 걸립니다. "}
          {shell.width >= 68
            ? "기존 받침보다 병이 넓습니다. 더 넓고 평평한 별도 지지가 필요합니다."
            : "바닥 지지와 흔들림은 따로 확인해야 합니다."}
        </p>
      </div>
    </div>
  )
}
