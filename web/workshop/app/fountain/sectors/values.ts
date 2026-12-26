import rows from "../../data/sectors.json"
import { number } from "../../paths"
type Key = keyof typeof rows.records
export const cases = rows.tracks.map((v) => ({ ...v, row: rows.records[v.key as Key] }))
export const frequency = rows.frequencies
export const records = rows.records
export const examine = (hz: number, peak = false) =>
  rows.records[((peak ? "cap" : "hz") + Math.round(hz * 100)) as Key]
export const mm = (x: number, p = 3) => number(x, p) + " mm"
export const micro = (v: number) => number(1000 * v, 1000 * v < 1 ? 3 : 1) + " µm"
export const names = ["+30°", "−30°", "0°", "유리만", "순간값 제한"] as const
export const direction = (turns: number) =>
  turns === 0 ? "좌우 왕복" : turns > 0 ? "반시계 방향" : "시계 방향"
export const point = (x: number, y: number) => [170 + x, 163 - y]
export const radial = (angle: number, r: number) => point(r * Math.cos(angle), r * Math.sin(angle))
export function strip(i: number, r: number) {
  const t = (i * 2 * Math.PI) / 47,
    d = (2 * Math.PI) / 47
  return "M" + radial(t + 0.002, r) + " A " + r + " " + r + " 0 0 0 " + radial(t + d - 0.002, r)
}
export function timeAt(t: number, u: number) {
  const m = cases[t]
  return m.start + u / 48 / m.row.hz
}
