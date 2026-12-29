"use client"

import { useState, useRef, useEffect } from "react"
import { Choices, Figures, Range } from "../../ui"
import { number as n, plan } from "../../paths"
import result from "../../data/fiberGas.json"
import { Run, series, title, labelTau } from "./values"
import { chance, stages, stride, steps } from "./chance"

type Trial = (typeof result.items)[number]
const maps = result.items.filter((m) => m.image >= 0)
export function groups(key: Run) {
  return maps
    .filter((m) => m.key === key && m.sign < 0)
    .filter((m, i, a) => i === a.findIndex((v) => v.tau === m.tau && v.atom === m.atom && v.q === m.q))
}
function name(q: Trial) {
  return q.atom + " · " + q.q + " µC/m² · " + labelTau(q.tau)
}
function rows(key: Run, sign: number, choice: Trial) {
  return maps
    .filter(
      (a) =>
        a.key === key &&
        a.sign === sign &&
        a.tau === choice.tau &&
        a.atom === choice.atom &&
        a.q === choice.q,
    )
    .sort((a, b) => a.torr - b.torr)
}
const percent = (ratio: number) => n(ratio * 100, 2) + "%"
const threshold = (k: number) => (k ? n(100 / k, 3) + "%" : "되돌아옴 없음")
let buffer: Promise<Uint32Array> | null = null
async function load() {
  if (!buffer)
    buffer = fetch(plan("fiber-impact.u32"))
      .then(async (res) => {
        if (!res.ok) throw Error("지도를 받을 수 없습니다.")
        const raw = new Uint32Array(await res.arrayBuffer())
        if (raw.length !== result.maps * 6400) throw Error("지도를 확인하세요.")
        return raw
      })
      .catch((err) => {
        buffer = null
        throw err
      })
  return buffer
}
function Locations({ trial: m }: { trial: Trial }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState<{ image: number; peak: number } | null>(null)
  useEffect(() => {
    let watch = true
    load()
      .then((records) => {
        if (!watch) return
        const ctx = canvas.current?.getContext("2d")
        if (!ctx) throw Error()
        const block = records.subarray(m.image * 6400, (m.image + 1) * 6400)
        if (block.reduce((a, b) => a + b, 0) !== m.mapped) throw Error()
        const peak = block.reduce((a, b) => Math.max(a, b), 0)
        const colors = [
          [19, 24, 28],
          [21, 62, 76],
          [46, 145, 151],
          [135, 206, 184],
          [255, 205, 125],
          [255, 251, 223],
        ]
        const pixels = ctx.createImageData(80, 80)
        block.forEach((a, i) => {
          const y = Math.floor(i / 80)
          const p = 4 * ((79 - y) * 80 + (i % 80))
          const s = (Math.log1p(a) / Math.log1p(peak || 1)) * 5
          const left = Math.min(4, Math.floor(s)),
            u = s - left
          for (let j = 0; j < 3; j++)
            pixels.data[p + j] = colors[left][j] * (1 - u) + colors[left + 1][j] * u
          pixels.data[p + 3] = 255
        })
        ctx.putImageData(pixels, 0, 0)
        setStatus({ image: m.image, peak })
      })
      .catch(() => {
        if (watch) setStatus({ image: m.image, peak: -1 })
      })
    return () => {
      watch = false
    }
  }, [m])
  const max = status?.image === m.image ? status.peak : null
  return (
    <div className="fPanel">
      <div className="fLabel">
        이온이 태어난 위치　/　{m.atom} · {m.torr} Torr
      </div>
      <div className="fMapFrame">
        <div className="fMap">
          <span>봉 표면에서 오른쪽으로 1.4 mm</span>
          <canvas
            width="80"
            height="80"
            style={{ opacity: max === null || max < 0 ? 0 : 1 }}
            ref={canvas}
            role="img"
            aria-label={"봉 옆 단면, 위아래와 좌우 각 1.4 mm. 이온 " + n(m.mapped, 0) + "개."}
          />
          <b>접촉선 위 1.4 mm</b>
        </div>
        <p data-result="map" aria-live="polite">
          {max === null
            ? "불러오는 중"
            : max < 0
              ? "지도를 불러올 수 없습니다. 이온 수는 아래 표에서 확인하세요."
              : max === 0
                ? "표시 범위에 이온이 없습니다."
                : "한 칸 최다 " + n(max, 0) + "개 · 표시 " + n(m.mapped, 0) + "개"}
        </p>
      </div>
      <p>
        위아래와 좌우 한 칸은 각각 17.5 µm입니다. 네모 안에 들어온 사건을 둘레 방향으로 모두 더했습니다.
        어두운 쪽이 0, 밝은 쪽은 이 조건의 최댓값입니다. 약한 곳도 보이도록 로그 눈금을 썼습니다.
      </p>
    </div>
  )
}
const initial = (k: Run) => groups(k)[0].id
function pct(p: number) {
  return p === 0 ? "0%" : p < 0.0001 ? "0.01% 미만" : p > 0.9999 && p < 1 ? "99.99% 초과" : percent(p)
}

function Continuation({ trial: m, gamma }: { trial: Trial; gamma: number }) {
  const [raw, set] = useState<Float32Array | null>(null)
  const [first, setFirst] = useState(1)
  const [failed, fail] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    void fetch(plan("fiber-chance.f32"), { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw Error()
        const data = new Float32Array(await res.arrayBuffer())
        if (data.length !== steps * stride * result.maps) throw Error()
        if (!controller.signal.aborted) set(data)
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true)
      })
    return () => controller.abort()
  }, [])
  if (!raw)
    return (
      <p>
        {failed
          ? "세대별 자료를 읽지 못했습니다. 표에서도 확인할 수 있습니다."
          : "전자 수를 계산하는 중입니다."}
      </p>
    )
  const { one, several } = chance(raw, m.image, gamma, first)
  return (
    <div className="fTwin">
      <div className="stack">
        <h3>처음 전자 하나로 충분할까요?</h3>
        <p>
          평균적으로 전자가 늘더라도 첫 전자가 이온을 만들기 전에 사라질 수 있습니다. 이온 하나가 전자
          하나를 내보낼 확률을 {n(gamma, 1)}%로 놓고, 세대마다 적어도 하나가 남을 확률을 계산했습니다.
        </p>
        <Range
          label="독립적으로 출발한 전자"
          value={first}
          onChange={setFirst}
          min={1}
          max={20}
          display={first + "개"}
        />
        <p>
          처음 전자 하나를 보내면 16세대까지 이어질 확률은 출발 구역에 따라 {pct(one[4])}에서 {pct(one[5])}
          까지입니다. 모든 구역이 같은 확률로 선택된다면 {pct(one[3])}입니다.
        </p>
      </div>
      <div className="fPanel">
        <div className="fLabel">
          {m.atom} · {m.torr} Torr · {first}개에서 시작해 16세대까지
        </div>
        <div className="fNumber" data-result="probability">
          {pct(several[3])}
        </div>
        <div className="fMini">
          {stages.map((g, i) => (
            <div key={g}>
              <span>{g}세대</span>
              <span style={{ width: 100 * several[i] + "%" }} />
              <b>{pct(several[i])}</b>
            </div>
          ))}
        </div>
        <p>
          세대는 한 전자에서 시작한 충돌과 양이온의 귀환을 한 번으로 셉니다. 16세대는 비교를 위해 고른
          횟수입니다. 빛을 눈으로 볼 확률이나 물결의 횟수를 뜻하지 않습니다.
        </p>
      </div>
    </div>
  )
}
export function Gas() {
  const [key, setKey] = useState<Run>("deep820")
  const [id, setId] = useState(() => initial("deep820"))
  const [sign, reverse] = useState(-1),
    [torr, setP] = useState(100),
    [gamma, setGamma] = useState(1)
  const menu = groups(key)
  const available = rows(key, sign, menu.find((q) => q.id === id)!)
  const m = available.find((q) => q.torr === torr) ?? available.find((q) => q.torr === 100)!
  const rate = (m.gain * gamma) / 100
  const tell =
    rate >= 1
      ? "같은 전기장이 유지되면 장기 평균에서 전자 수가 줄지 않는 조건입니다."
      : "같은 전기장이 유지되면 장기 평균에서 전자 수가 줄어드는 조건입니다."
  const peaks = Math.max(...available.map((a) => a.gain))
  return (
    <div className="stack">
      <Choices
        label="기체 속 전자를 추적할 조건"
        items={series}
        value={key}
        onChange={(k) => {
          setKey(k)
          setId(initial(k))
          setP(100)
        }}
        format={(k) => title[k]}
      />
      <Choices
        label="기체와 전하 조건"
        items={menu.map((a) => a.id)}
        value={id}
        onChange={(j) => {
          setId(j)
          setP(100)
        }}
        format={(j) => name(menu.find((m) => m.id === j)!)}
      />
      <Choices
        label="봉 표면의 전하 부호"
        items={[-1, 1]}
        value={sign}
        onChange={reverse}
        format={(s) => (s < 0 ? "봉에 음전하 · 봉에서 출발" : "봉에 양전하 · 금속에서 출발")}
      />
      <div className="fTwin">
        <Locations trial={m} />
        <div className="stack">
          <div>
            <h3>압력에 따라 돌아오는 이온</h3>
            <p>
              세대를 반복할 때의 증폭 계수 ρ를 비교합니다. 막대가 가장 긴 조건의 값은 {n(peaks, 3)}입니다.
              계산한 조합만 표시합니다.
            </p>
          </div>
          <div className="fGain" aria-label="압력과 되돌아오는 이온의 증폭 계수">
            {available.map((u) => (
              <button type="button" key={u.id} aria-pressed={u.id === m.id} onClick={() => setP(u.torr)}>
                <span>{u.torr} Torr</span>
                <span>
                  <span style={{ width: (100 * u.gain) / (peaks || 1) + "%" }} />
                </span>
                <strong>{n(u.gain, 3)}</strong>
              </button>
            ))}
          </div>
          <Range
            label="이온 100개당 방출되는 전자 수 가정"
            min={0}
            max={10}
            step={0.1}
            value={gamma}
            onChange={setGamma}
            display={n(gamma, 1) + "개"}
          />
          <div className="fNumber" data-result="gain">
            {n(rate, 3)} <small>배 / 세대</small>
          </div>
          <p>
            {tell} 이 조건에서 유지에 필요한 γ는 {threshold(m.gain)}입니다.
          </p>
        </div>
      </div>
      <Figures
        items={[
          ["출발한 전자", n(m.count, 0) + "개"],
          ["생긴 양전하 단위", n(m.ions, 0) + "개"],
          ["일부라도 이온화", percent(m.events)],
          ["전위차", n(m.volts, 1) + " V"],
        ]}
      />
      <p className="fSmall">
        이 조건을 묶음별로 계산한 ρ는 {n(m.low, 3)}~{n(m.high, 3)}입니다. 이 범위는 난수를 바꾼 차이만 보여
        줍니다. 생긴 양전하 중 {n(m.miss, 0)}개는 출발 구역 밖으로 돌아가 다음 세대 계산에서 빠졌습니다.
        실내가 760 Torr라면 이 조건의 압력차는 {n(((760 - m.torr) * 101.325) / 760, 2)} kPa입니다.
      </p>
      <Continuation trial={m} gamma={gamma} />
    </div>
  )
}
