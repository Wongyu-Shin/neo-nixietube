import type { Block, Reading } from "../probe/estimate"

export const positions = ["Q", "R", "S", "T", "U"]
export const titles = ["아래 · 비움", "아래 · 두 장", "위 · 두 장", "위 · 비움", "아래 · 비움"]
export function inspect(blocks: Block[], rows: Reading[]) {
  if (
    rows.length !== 5 ||
    blocks.length !== 5 ||
    rows.some((r, j) => r.key !== positions[j] || blocks[j].key !== r.key)
  )
    throw Error("Q부터 U까지 차례로 읽습니다.")
  const [[q, r, s, t, u], [a, b, , , e]] = [rows.map((v) => v.corr.f), rows.map((v) => v.corr.a * 1e6)]
  const ref = (q + u) * 0.5
  const rise = ((r - ref) / ref) * 100,
    far = ((s - t) / t) * 100,
    drift = ((u - q) / ref) * 100,
    empty = ((t - ref) / ref) * 100
  const change = b - (a + e) * 0.5
  const bias = blocks.map((x) => x.zero)
  const issues = rows.flatMap((v) => v.reasons.map((x) => v.key + " · " + x))
  if (Math.max(...bias) - Math.min(...bias) > 12) issues.push("입력 기준이 12칸 넘게 바뀌었습니다.")
  const valid = !issues.length
  const close = valid && rise >= 0.5 && rise <= 2.5
  if (!close && valid)
    issues.push("가까운 동전의 변화가 비교 구간을 벗어납니다. 간격, 중심, 권선 수를 확인하세요.")
  const fixed = Math.max(Math.abs(drift), Math.abs(empty)) <= 0.35,
    isolated = Math.abs(far) <= 0.35
  if (!fixed) issues.push("동전이 없는 세 기록의 차이가 큽니다. 받침의 기울기와 온도, 전선을 살피세요.")
  if (!isolated) issues.push("멀리 두었을 때도 주파수가 달라집니다. 주변 금속과 배선을 살피세요.")
  const separated = close && isolated && fixed
  const extra = change >= 500
  const signal = separated && extra
  return {
    rows,
    ref,
    rise,
    far,
    drift,
    empty,
    change,
    issues,
    valid,
    close,
    separated,
    signal,
    delta: 1000 * (r - ref),
  }
}
export type Report = ReturnType<typeof inspect>
