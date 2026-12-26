import data from "../../data/probe-link.json"
import form from "../../data/probeForm.json"

export const gaps = Array.from(new Set(data.sweep.map((r) => r[0])))
const sum = data.fields[0].drive + data.fields[0].probe
export function readPair(shift: number, gap: number) {
  const v = data.sweep.find((r) => r[0] === gap && r[1] === shift)
  if (!v) throw Error("계산한 위치 중 하나를 골라 주세요.")
  const coil = (M: number) => ({ M, plus: sum + 2 * M, minus: sum - 2 * M, ratio: (2 * M) / sum })
  return { right: coil(v[2]), left: coil(v[3]), rise: gap - data.gap }
}

export const regular = {
  lower: form.build,
  upper: form.build,
  base: form.flange,
  top: form.flange,
  board: form.board,
  cap: form.flange,
}
export type Size = typeof regular
export function adjust(q: Size) {
  const { lower, upper, base, top, board, cap } = q
  if (Object.values(q).some((x) => !Number.isFinite(x) || x <= 0)) return null
  const height = form.height + (base - top) + (lower - upper) / 2
  const gap = form.height - (lower + upper) / 2
  const foot = height - board
  const room = foot - (base + lower + cap)
  return { height, gap, foot, high: foot + 30, room, blocked: foot <= 0 || room <= 0 || gap <= 0 }
}
export const files = ["dry-right.txt", "dry-middle.txt", "dry-left.txt", "dry-raised.txt"]
export const labels = ["오른쪽", "가운데", "왼쪽", "오른쪽을 높여서"]
export const connection = [
  ["A", "오른쪽", "1b와 2a", "2b", "처음 방향"],
  ["B", "오른쪽", "1b와 2b", "2a", "뒤집기"],
  ["C", "왼쪽", "1b와 2a", "2b", "처음 방향"],
  ["D", "왼쪽", "1b와 2b", "2a", "뒤집기"],
]
