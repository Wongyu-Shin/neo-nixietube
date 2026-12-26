// Water at 20 °C. Use mass difference, including either the same tare or the same bottle.
export const water = 0.9982
export const example = {
  lo: 8,
  hi: 38,
  first: 3.2,
  last: 19.1,
  mg: 0.1,
  z: 0.5,
  od: 30,
  rim: 75,
  depth: 73,
  base: 3,
  guard: 0,
}
export type Sample = typeof example
export const equivalent = (grams: number, mm: number, density = water) =>
  Math.sqrt((4000 * grams) / (density * Math.PI * mm))
export function measure(a: Sample) {
  if (Object.values(a).some((q) => !Number.isFinite(q) || q < 0))
    return "음수가 없는 측정값을 모두 채우세요."
  const dz = a.hi - a.lo,
    dm = a.last - a.first
  if (a.od <= 0 || a.z <= 0 || a.mg <= 0) return "바깥지름과 두 오차에 0보다 큰 값을 넣으세요."
  if (dz <= 2 * a.z || dm <= 2 * a.mg)
    return "수위 또는 질량 차이가 오차보다 작습니다. 곧은 구간에서 두 수위를 더 멀리 잡거나 더 세밀하게 재세요."
  if (a.rim <= a.hi || a.depth <= 0 || a.rim <= a.depth || a.rim - a.depth >= a.lo)
    return "입구 높이와 바닥 깊이, 두 수위를 확인하세요. 시작 수위도 안쪽 바닥 위에 있어야 합니다."
  const bore = equivalent(dm, dz)
  const low = equivalent(dm - 2 * a.mg, dz + 2 * a.z)
  const high = equivalent(dm + 2 * a.mg, dz - 2 * a.z)
  if (bore >= a.od)
    return "계산한 안지름이 바깥지름 이상입니다. 저울의 영점, 밀리미터 단위와 수위를 다시 확인하세요."
  const floor = a.rim - a.depth
  const clearance = a.base + floor + a.guard
  return { bore, low, high, floor, clearance, small: clearance - 2 * a.z, large: clearance + 2 * a.z }
}
