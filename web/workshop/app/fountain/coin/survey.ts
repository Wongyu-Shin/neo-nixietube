import field from "../../data/coin.json"
import { measureBlock, readBlocks } from "../probe/estimate"
import { inspect } from "./check"

export const samples = [
  ["two", "동전 두 장"],
  ["empty", "계속 비움"],
  ["fixed", "높이 고정"],
  ["capacity", "용량만 변화"],
  ["both", "용량과 저항 변화"],
] as const
export const steps = ["비움", "두 장", "두 장 · 올림", "비움 · 올림", "다시 비움"]
export const regular = { base: 1, bundle: 6.6, cap: 1, board: 1 }
export type Size = typeof regular

export function height(q: Size) {
  if (Object.values(q).some((v) => !Number.isFinite(v) || v <= 0)) return null
  const top = q.base + q.bundle + 9.6
  const post = top - q.board
  const clearance = post - q.cap - q.bundle - q.base
  return { top, post, high: post + 30, clearance, blocked: clearance <= 0 || post <= 0 }
}
export function readCoin(data: string) {
  const blocks = readBlocks(data, "COIN1")
  return inspect(blocks, blocks.map(measureBlock))
}
export function compare(count: number, gap: number) {
  const row = field.table.find(([k, g]) => k === count && g === gap)
  if (!row) throw Error("계산한 장수와 간격을 선택하세요.")
  const [, , shift, decay, force, warm, copper, real, induct, force35, warm35, copper35, real35, induct35] =
    row
  return { shift, decay, force, warm, copper, real, induct, force35, warm35, copper35, real35, induct35 }
}
