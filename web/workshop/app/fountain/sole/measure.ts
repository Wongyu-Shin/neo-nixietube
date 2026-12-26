export const names = {
  length: "막대 길이",
  depth: "구멍 깊이",
  pad: "밑판 조각 두께",
  ceiling: "윗판 안쪽 높이",
  stack: "고리와 선 높이",
  diameter: "막대 지름",
  wrap: "띠를 감은 지름",
  bore: "구멍 지름",
  side: "출구 옆 최소 틈",
  top: "출구 위 최소 틈",
}
export type Key = keyof typeof names
export const keys = Object.keys(names) as Key[]
export type Recordings = Record<Key, string>
export const sample: Recordings = {
  length: "25.4",
  depth: "17.4",
  pad: "1.2",
  ceiling: "9.75",
  stack: "8.6",
  diameter: "9.5",
  wrap: "10.2",
  bore: "10.4",
  side: "2.315",
  top: "1.64",
}
export function read(values: Recordings, uncertainty: number) {
  if (!Number.isFinite(uncertainty) || uncertainty < 0 || uncertainty > 1) return null
  const result = {} as Record<Key, number>
  for (const key of keys) {
    const source = values[key].trim()
    if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(source)) return null
    const v = Number(source)
    if (v > 100 || (!["pad", "side", "top"].includes(key) && v <= 0)) return null
    result[key] = v
  }
  const { length, depth, pad, ceiling, stack, diameter, wrap, bore, side, top } = result
  const u = uncertainty
  const tip = length - depth + pad
  const shim = 9.2 + depth - length
  const lid = ceiling - tip
  const coil = ceiling - stack
  const socket = (bore - wrap) / 2
  const issues: string[] = []
  if (length < 24.6 || length > 26.2 || diameter < 9.2 || diameter > 9.8)
    issues.push("막대가 비교한 범위를 벗어납니다. 새 치수로 바꿔 검토하세요.")
  if (depth <= pad + 0.4 + 2 * u || tip <= 3 * u || wrap - diameter <= 2 * u + 1e-9)
    issues.push("구멍 깊이, 밑판과 띠의 치수를 다시 재세요. 띠는 구멍 속에서 끝나야 합니다.")
  if (shim < 0.4 - 1e-9 || shim > 2 + 1e-9)
    issues.push("목표 높이에 맞출 밑판 두께가 비교한 0.4~2.0 mm 밖입니다.")
  if (lid <= 4 * u + 1e-9)
    issues.push("막대가 윗판에 닿을 수 있습니다. 밑판 조각과 구멍 깊이를 확인하세요.")
  if (coil <= 2 * u + 1e-9)
    issues.push("감은 선이나 고리가 윗판에 눌릴 수 있습니다. 두께와 들뜬 곳을 다시 보세요.")
  if (socket <= u + 1e-9) issues.push("감은 띠가 구멍에 끼일 수 있습니다. 억지로 끼우지 마세요.")
  if (Math.min(top, side) <= u + 1e-9)
    issues.push("출구에서 선이 닿을 수 있습니다. 꺾임과 좌우 치우침을 확인하세요.")
  if (Math.abs(tip - 9.2) > 3 * u + 1e-9)
    issues.push("막대 끝이 목표 9.20 mm에서 벗어납니다. 조각 두께를 바꾼 다음 다시 재세요.")
  if (socket + u > 0.2 + 1e-9)
    issues.push("막대를 옆으로 밀면 위치가 크게 변할 수 있습니다. 띠를 고르게 다시 감고 틈을 재세요.")
  return {
    lid,
    tip,
    shim,
    coil,
    socket,
    side,
    top,
    issues,
    lower: [lid - 4 * u, coil - 2 * u, socket - u, side - u, top - u],
  }
}
export const rotateRoom = (width: number, shift: number) => {
  const remaining = width / 2 - 1.35 - 0.535 - shift
  return { remaining, angle: (Math.asin(Math.max(0, Math.min(1, remaining / 34))) * 180) / Math.PI }
}
