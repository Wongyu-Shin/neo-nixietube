import d from "../../data/fiber.json"
import { number as n } from "../../paths"
export { d }

export const series = ["main", "outer835", "deep820", "space9f820"] as const
export type Run = (typeof series)[number]
export const title: Record<Run, string> = {
  main: "4 mm · 열린 컵",
  outer835: "8 mm · 약한 구동",
  deep820: "8 mm · 강한 구동",
  space9f820: "9 mm · 강한 구동",
}
export const supply = (key: Run) => (key === "main" || key === "outer835" ? "12 V · 3 A" : "20 V · 5 A")
export function sample(key: string) {
  const row = d.cases[key as keyof typeof d.cases]
  if (!row || row.line === null || row.area === null) throw RangeError("이 경우에는 봉이 없습니다.")
  return { ...row, line: row.line, area: row.area }
}
export const id = (prefix: string, f: number) =>
  f === 820 && prefix === "f" ? "main" : f === 820 && prefix === "outer" ? "outer" : prefix + f
export const sizeKey = (j: number) => (j === 3 ? "main" : "size" + j)

export function gapCase(g: number, f: number) {
  if (g === 8) return sample(id("deep", f))
  return sample("space" + g + "f" + f)
}
export function placement(container: number, gap: number, intrude: number, ex: number) {
  // Datum at sole top. Ferrite ends 2 mm below the sole top. The optional
  // shell bottom and stand-offs are the extra spacing compared to the open vial.
  const floor = gap - 2
  const tip = floor + 2
  const mouth = tip + 56
  const top = tip + 100
  const guard = top + 5.43
  return {
    floor,
    tip,
    mouth,
    top,
    guard,
    spare: container - intrude - guard,
    room: container - intrude - top,
    slip: (27 - 26) / 2 - ex,
  }
}
export const taus = [0, 0.1, 0.03, 0.01, 0.003, 0.001] as const
export const labelTau = (s: number) => (s === 0 ? "누설 없음" : n(s * 1000, 0) + " ms")
export function electric(key: keyof typeof d.peaks, tau: number, sigma: number) {
  const p = d.peaks[key].find((r) => r.tau === tau)
  if (!p || !(Number.isFinite(sigma) && sigma >= 0)) throw RangeError("계산 조건을 확인하세요.")
  const energy = p.energy * sigma * sigma * 1e-3
  return {
    v: p.v * sigma,
    q: p.q * sigma,
    energy,
    at: p.index,
    stored: p.e * sigma * sigma * 0.001,
    power: energy * d.cases[key].hz,
  }
}
export function sight(nanojoules: number, efficiency: number, distance: number, eye: number) {
  if (!(nanojoules >= 0 && efficiency >= 0 && efficiency <= 1 && distance > 0 && eye > 0))
    throw RangeError("빛의 조건을 확인하세요.")
  const photons = (nanojoules * 1e-9 * 510e-9) / (6.62607015e-34 * 299792458)
  const r = eye * 0.0005
  const d = Math.hypot(r, distance)
  const intercept = (r * r) / (2 * d * (d + distance))
  const full = photons * intercept
  return {
    count: full * efficiency,
    full,
    low: full ? 54 / full : Infinity,
    high: full ? 148 / full : Infinity,
  }
}
