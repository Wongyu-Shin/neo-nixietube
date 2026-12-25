import data from "../../data/orbit.json"

export const gaps = [4, 5, 6, 8, 12] as const
export const losses = [0.005, 0.01, 0.02, 0.05] as const
export const pinning = [0.75, 1, 1.25, 1.5, 2] as const
export const carriers = [1900, 2400, 3000, 3500, 4000] as const
export const clean = (n: number) => (Math.abs(n) < 1e-8 ? 0 : n)
type RecordRow = (typeof data.scan)[number]
export function best(rows: RecordRow[]) {
  if (!rows.length) throw new Error("계산한 조건만 선택할 수 있습니다.")
  return rows.reduce((prev, row) => (row.whole > prev.whole ? row : prev))
}
export function speeds(gap: number) {
  const rows = data.scan.filter((a) => a.name === "speed" && a.gap === gap)
  return { rows, best: best(rows) }
}
export function input(hz: number) {
  const rows = data.scan.filter((a) => (a.name === "retune" || a.name === "carrier") && a.carrier === hz)
  return best(rows)
}
export function sticky(loss: number, width: number) {
  const a = data.scan.find((a) => a.name === "pin" && a.loss === loss && a.window === width)
  if (!a) throw new Error("계산한 마찰 범위를 확인하세요.")
  return a
}
export function envelope(j: number, x: number) {
  const s = data.reference
  const v = Math.sqrt(2 * s.balance) * Math.cos(2 * Math.PI * x - Math.PI * 0.5 * j)
  const re = Math.sqrt(1 - s.balance) + Math.cos(s.phase) * v
  const im = Math.sin(s.phase) * v
  return { rms: s.current * Math.hypot(re, im), phase: (Math.atan2(im, re) * 180) / Math.PI, shift: v }
}
