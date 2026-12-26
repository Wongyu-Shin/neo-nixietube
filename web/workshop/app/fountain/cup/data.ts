import sample from "../../data/cup.json"
import limit from "../../data/workLimit.json"
import { number as n } from "../../paths"

export const d = sample.records
export const track = {
  angles: 24,
  frames: sample.track.line.length,
  start: sample.track.start,
  width: sample.track.span,
  top: [sample.track.height],
  exposed: sample.track.line.map((row) => row.map((x) => x + sample.track.height)),
}
export const um = (mm: number) =>
  mm < 0.000005 ? "0 µm" : mm < 0.00005 ? "0.05 µm 미만" : n(mm * 1000, 1) + " µm"
export const labels = ["좁은 봉우리", "코사인", "넓은 봉우리"] as const
export const ways = [
  [d.g4old, d.g4slow, d.main],
  [d.matchedoriginal, d.matchedcosine, d.matchedsoft],
] as const
export function envelope(index: number, phase: number) {
  const q = Math.cos(2 * Math.PI * phase)
  if (index === 0) return ((1 + q) / 2) ** 2
  if (index === 1) return (1 + q) / 2
  return 0.5 + (3 * q - q ** 3) / 4
}
export const distances = sample.gap
export const frequencies = sample.speed
type Key = keyof typeof d
function row(id: string) {
  const found = d[id as Key]
  if (!found) throw Error("해당 간격과 주파수로 계산한 표가 없습니다.")
  return found
}
export function scan(gap: number, s: number) {
  const model = row("d" + gap + "f" + s)
  const checked =
    (gap === 4 || gap === 8) && s >= 8050 && s <= 8275 ? row((gap === 4 ? "near" : "outer") + s) : null
  return { model, checked }
}

export function budget(gap: number, off: number, mu: number) {
  const row = limit.find(
    (d) => d.wall === "glass" && d.mesh === "fine" && d.gap === gap && d.offset === off && d.mu === mu,
  )
  if (!row) throw Error("해당 막대 위치의 자기장 계산을 확인하세요.")
  return row
}
