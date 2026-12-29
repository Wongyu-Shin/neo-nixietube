// The published GLB mirrors one triangular half-mesh across z = 0.
// Use physical coordinates because glTF can reindex vertices at UVs or creases.
const samples = 96
const floor = 5
const key = (x: number, z: number) => Math.round(1000 * x) * 20000 + Math.round(Math.abs(z) * 1000)
export function fiberSurface(buffer: ArrayBuffer) {
  const values = new Float32Array(buffer)
  const size = values.length / (samples + 2)
  if (!Number.isInteger(size) || size < 3 || !values.every(Number.isFinite))
    throw Error("봉 주위 액면의 좌표를 확인하세요.")
  const map = new Map<number, number>()
  for (let i = 0; i < size; i++) {
    const x = values[i],
      y = values[i + size]
    const k = Math.abs(Math.hypot(x, y) - 11.5) < 0.00001 ? 11.496 / 11.5 : 1
    map.set(key(x * k, y * k), i)
  }
  if (map.size !== size) throw Error("같은 액면 좌표가 두 번 기록되었습니다.")
  function vertex(x: number, z: number) {
    const address = key(x, z)
    let index = map.get(address)
    if (index === undefined)
      for (const d of [-1, 1, -20000, 20000, -20001, 20001, -19999, 19999]) {
        index = map.get(address + d)
        if (index !== undefined) break
      }
    if (index === undefined || Math.hypot(values[index] - x, values[size + index] - Math.abs(z)) > 0.005)
      throw Error("모형과 액면의 버전이 다릅니다.")
    return index
  }
  const heights = new Float32Array(size)
  let last = -1
  function at(frame: number) {
    if (!Number.isInteger(frame) || frame < 0 || frame >= samples)
      throw RangeError("저장된 액면을 선택하세요.")
    if (last !== frame) {
      const k = (frame + 2) * size
      for (let i = 0; i < size; i++) heights[i] = floor + values[k + i]
      last = frame
    }
    return heights
  }
  return { vertex, at }
}
