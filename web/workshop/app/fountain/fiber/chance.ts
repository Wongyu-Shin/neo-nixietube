// Record order matches the pressure map, followed by 101 choices of yield.
// Each record holds P1, P4, P8, P16, lowest and highest P16 over start zones.
export const stages = [1, 4, 8, 16]
export const stride = 6
export const steps = 101
export function chance(raw: Float32Array, index: number, gamma: number, first: number) {
  const row = Math.round(10 * gamma)
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    row < 0 ||
    row >= steps ||
    Math.abs(row / 10 - gamma) > 1e-8 ||
    !Number.isFinite(gamma) ||
    !Number.isSafeInteger(first) ||
    first < 1
  )
    throw RangeError("전자와 방출량을 확인하세요.")
  const at = (steps * index + row) * stride
  const one = Array.from(raw.subarray(at, at + stride))
  if (
    one.length !== stride ||
    one.some((r) => !(r >= 0 && r <= 1)) ||
    one[4] > one[3] ||
    one[3] > one[5] ||
    one.slice(1, 4).some((x, i) => x > one[i])
  )
    throw RangeError("세대별 확률을 확인하세요.")
  const several = one.slice(0, 4).map((p) => (p === 0 ? 0 : -Math.expm1(first * Math.log1p(-p))))
  return { one, several }
}
