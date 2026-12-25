import d from "../../data/liner.json"
import base from "../../data/orbit.json"

export const names = {
  glass: "소다석회 유리",
  nitride: "질화규소",
  parylene: "파릴렌",
  af: "테플론 AF",
  phlogopite: "금운모",
  muscovite: "백운모",
}
export type Material = keyof typeof names
export const candidates = Object.keys(names) as Material[]
export function coating(kind: Material) {
  const points = d.surfaces.filter((row) => row.material === kind)
  const best = points.reduce((a, b) => (a.mean > b.mean ? a : b))
  const check = d.checks.find((row) => row.material === kind)
  return { points, best, check }
}

// Arc lengths along the neutral layer of paper, two butt joints of equal gap.
export function sizes(diameter: number, paper: number, gap: number) {
  if (!(diameter > 2 * paper && paper > 0 && gap >= 0 && 2 * gap < Math.PI * (diameter - paper)))
    throw new Error("띠 치수를 확인하세요.")
  const shell = Math.PI * (diameter + paper)
  const strip = (Math.PI * (diameter - paper)) / 2 - gap
  return { shell, strip, inside: diameter - 2 * paper, strain: paper / (diameter - paper) }
}
export const layouts = [
  { label: "이음매 없음", count: 0, arcs: 63, width: 1 },
  { label: "두 곳", count: 2, arcs: 63, width: 1 },
  { label: "넓게 두 곳", count: 2, arcs: 63, width: 4 },
  { label: "한 곳", count: 1, arcs: 31, width: 1 },
  { label: "네 곳", count: 4, arcs: 31, width: 1 },
] as const
export function joint(index: number) {
  const k = layouts[index]
  if (!k) throw new Error("계산한 이음매 범위에서 선택하세요.")
  const sample = d.movies.find((s) => s.count === k.count && s.arcs === k.arcs && s.width === k.width)!
  const fixed = Array.from({ length: sample.arcs }, () => false)
  for (let j = 0; j < k.count; j++)
    for (let l = 0; l < k.width; l++)
      fixed[(Math.floor((j * k.arcs) / k.count) - Math.floor(k.width / 2) + l + k.arcs) % k.arcs] = true
  return { sample, fixed, profile: [...d.grids, ...d.joints].find((x) => x.run === sample.run)! }
}
export const driveLabels = ["유리 · 64회", "두 띠 · 64회", "두 띠 · 128회"] as const
export const heatRows = d.heat
export function drive(index: number) {
  if (index === 0) {
    const a = base.reference
    const q = d.heat[0]
    return {
      wire: q.wire,
      ohm: q.ohm,
      windings: q.windings,
      power: a.copper + a.metal,
      copper: a.copper,
      metal: a.metal,
      amps: a.amps,
      volts: a.volts,
      va: a.va,
      mean: a.mean,
      whole: a.whole,
      speed: a.speed,
    }
  }
  if (index !== 1 && index !== 2) throw new Error("구동 조건을 선택하세요.")
  return d.heat.find((d) => d.gap === 5 && d.windings === index * 64)!
}
// Reference DC copper loss at 20 °C. h combines natural convection and radiation.
// Outer area represents the side and top annulus of a simple cylinder in metres.
export function envelope(index: number, rise: number, h: number, diameter: number, includeGlass: boolean) {
  if (!(diameter >= 30 && rise > 0 && h > 0)) throw new Error("외장 조건을 확인하세요.")
  const circuit = drive(index)
  const radius = diameter / 2000,
    H = 0.03475,
    g = 0.015
  const side = 2 * Math.PI * radius * H,
    top = Math.PI * (radius ** 2 - g ** 2)
  const glass = includeGlass ? 2 * Math.PI * g * 0.074 + Math.PI * g ** 2 : 0
  const area = side + top + glass
  const watts = h * area * rise
  const required = circuit.power / (area * rise)
  const targetArea = circuit.power / (h * rise)
  const targetRadius = Math.sqrt(Math.max(0, H * H + g * g + (targetArea - glass) / Math.PI)) - H
  const mass = circuit.wire * Math.PI * 0.25 ** 2 * 8.89
  return {
    area,
    watts,
    required,
    target: 2000 * Math.max(g, targetRadius),
    margin: watts - circuit.power,
    mass,
    rate: circuit.copper / (mass * 0.385),
    hotCopper: circuit.copper * (1 + 0.00393 * rise),
  }
}
export function thermometer(cold: number, warm: number, start: number, uncertainty: number) {
  if (!(uncertainty >= 0 && cold > uncertainty && warm > uncertainty && Number.isFinite(start))) return null
  function temperature(hot: number, ambient: number) {
    return (hot / ambient - 1) * (234.5 + start) + start
  }
  return {
    value: temperature(warm, cold),
    low: temperature(warm - uncertainty, cold + uncertainty),
    high: temperature(warm + uncertainty, cold - uncertainty),
  }
}
