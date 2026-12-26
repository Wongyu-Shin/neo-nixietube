import { equivalent } from "../vessel/caliper"
import data from "../../data/gauge.json"

export const levels = data.levels
type Trio = [number, number, number]
export type Reading = {
  weights: Trio[]
  h: number
  d: Trio
  base: number
  od: number
  temperature: number
  mark: number
  mm: number
  grams: number
  tool: number
}
export const example: Reading = {
  weights: [
    [2.05, 7.02, 12.0],
    [2.04, 7.04, 11.99],
    [2.06, 7.03, 12.01],
  ],
  h: 60,
  d: [58, 58, 58],
  base: 2,
  od: 26,
  temperature: 20,
  mark: 50,
  mm: 0.25,
  grams: 0.05,
  tool: 0.1,
}
export const presets = ["나란한 눈금", "기울어진 벽", "거친 저울", "휘어진 바닥"] as const
export function preset(k: number): Reading {
  const v = structuredClone(example)
  if (k === 1)
    v.weights = [
      [2.05, 6.52, 12.0],
      [2.04, 6.54, 11.99],
      [2.06, 6.53, 12.01],
    ]
  if (k === 2) {
    v.weights = [
      [2, 7, 12],
      [2, 7, 12],
      [2, 7, 12],
    ]
    v.grams = 1
    v.mm = 0.5
    v.tool = 0.25
  }
  if (k === 3) v.d = [58.1, 57.1, 58]
  return v
}
export function density(t: number) {
  if (!(0 <= t && t <= 40)) throw new RangeError("수온은 0~40 °C를 적용합니다.")
  const pure = 999.97495 * (1 - ((t - 3.983035) ** 2 * (t + 301.797)) / (522528.9 * (t + 69.34881)))
  return (pure + (-4.612 + 0.106 * t) * 0.001) / 1000
}
type Point = { h: number; m: number }
export function slopes(points: Point[], grams: number, mm: number) {
  // Each true level and mass may lie in a rectangle around the reading.
  // There is one common intercept c iff max(m-e-k*(z+q)) <= min(m+e-k*(z-q)).
  let lo = 0,
    hi = Infinity
  for (const i of points)
    for (const j of points) {
      const dz = i.h - j.h + 2 * mm,
        dm = i.m - j.m - 2 * grams
      if (dz > 0) lo = Math.max(lo, dm / dz)
      else if (dz < 0) hi = Math.min(hi, dm / dz)
      else if (dm > 0) return null
    }
  if (lo > hi + 1e-12 || hi <= 0 || !Number.isFinite(hi)) return null
  return { lo, hi: Math.max(hi, lo) }
}
export function read(v: Reading) {
  const numbers = [
    v.h,
    ...v.d,
    v.base,
    v.od,
    v.temperature,
    v.mark,
    v.mm,
    v.grams,
    v.tool,
    ...v.weights.flat(),
  ]
  if (numbers.some((n) => !Number.isFinite(n)) || v.weights.length < 1 || v.weights.length > 3)
    return { error: "빈칸 없이 같은 컵의 한 회 이상을 입력하세요." }
  if (v.temperature < 0 || v.temperature > 40) return { error: "물 밀도 식은 0~40 °C에서만 적용합니다." }
  if (v.tool <= 0 || v.grams <= 0 || v.mm <= 0)
    return { error: "각 오차에 0보다 큰 값을 입력하세요. 모르는 오차를 0으로 두면 범위가 너무 좁아집니다." }
  if (v.mark <= 0) return { error: "세로 검사선의 길이를 mm로 확인하세요." }
  const scale = v.mark / 50
  const marks = levels.map((x) => scale * x)
  if (
    v.h <= marks[2] ||
    v.od <= 0 ||
    v.base <= 0 ||
    v.d.some((x) => x <= 0 || x >= v.h || v.h - x >= marks[0])
  )
    return {
      error:
        "첫 눈금보다 안쪽 바닥이 낮고 입구는 마지막 눈금보다 높은지 확인하세요. 바깥 높이와 깊이는 같은 기준면에서 잽니다.",
    }
  if (v.weights.some(([a, b, c]) => !(0 < a && a < b && b < c)))
    return { error: "영점을 맞춘 빈 컵에서 시작해 A, B, C 순으로 누적 무게가 커져야 합니다." }
  if (2 * v.mm >= marks[1] - marks[0])
    return { error: "물높이 오차가 너무 커 두 이웃 눈금을 구별할 수 없습니다." }
  const row = (i: number) => v.weights.map((q) => ({ h: marks[i], m: q[i] }))
  const all = [...row(0), ...row(1), ...row(2)]
  const rho = density(v.temperature)
  const convert = (v: number) => equivalent(v, 1, rho)
  function section(i: number, j: number) {
    const delta = v.weights.reduce((a, r) => a + r[j] - r[i], 0) / v.weights.length
    const s = slopes([...row(i), ...row(j)], v.grams, v.mm)
    const approx = equivalent(delta, marks[j] - marks[i], rho)
    return { delta, approx, range: s ? [convert(s.lo), convert(s.hi)] : null }
  }
  const band = slopes(all, v.grams, v.mm)
  const bore = band ? { min: convert(band.lo), max: convert(band.hi) } : null
  const parts = [section(0, 1), section(1, 2), section(0, 2)]
  const floor = v.h - v.d[1]
  const spread = Math.max(...v.d) - Math.min(...v.d)
  const gap = v.base + floor
  const low = gap - 3 * v.tool,
    high = gap + 3 * v.tool
  const issues: string[] = []
  if (Math.abs(v.mark - 50) > v.mm * 2)
    issues.push(
      "세로 검사선에서 50 mm를 벗어났습니다. 표는 잰 길이를 반영했습니다. 실제 크기로 다시 인쇄해 비교하세요.",
    )
  if (!bore)
    issues.push(
      "모든 무게와 오차를 함께 만족하는 일정한 단면이 없습니다. 기포와 물방울, 수면 판독, 테이퍼와 반복 오차를 확인하세요.",
    )
  else if (bore.min <= 0 || bore.max >= v.od - v.tool || parts.some((x) => x.approx >= v.od))
    issues.push(
      "오차 안에서 빈 공간과 유리벽 두께를 구분하지 못합니다. 바깥지름, 단위와 저울부터 다시 확인하세요.",
    )
  if (spread > 2 * v.tool + 1e-9)
    issues.push("세 위치의 깊이 차이가 읽기 오차를 넘습니다. 평평한 바닥을 가정하지 마세요.")
  if (floor <= 2 * v.tool || v.base <= v.tool || marks[0] - v.mm <= v.h - Math.min(...v.d) + 2 * v.tool)
    issues.push("첫 수위나 받침과 바닥의 경계를 구별하기 어렵습니다. 측정 범위를 확인하세요.")
  const diameterOK = bore !== null && bore.min <= 23 && bore.max >= 23
  const gapOK = low <= 4 && high >= 4
  return { result: { parts, rho, marks, floor, spread, gap, low, high, bore, diameterOK, gapOK, issues } }
}
