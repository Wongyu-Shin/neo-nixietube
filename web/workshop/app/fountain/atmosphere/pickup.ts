import field from "../../data/pickup.json"

export const tolerance = field.precision.filter((row) => row[0] === 0.19)
export type Pair = [number, number]
export const scan = field.sets.filter((s) => s.scale === 0.45)
export const splits = [...new Set(field.sets.filter((s) => s.scale === 0.3).map((s) => s.split))].sort(
  (a, b) => a - b,
)
export const thicknesses = [...new Set(field.sets.filter((s) => s.scale === 0.3).map((s) => s.wall))]
export function setting(wall: number, split: number) {
  const sample = field.sets.find((s) => s.scale === 0.3 && s.wall === wall && s.split === split)
  if (!sample) throw Error("해당 센서 배치가 없습니다.")
  return sample
}
export type Pickup = ReturnType<typeof setting>
export function forward(k: number[][], [a, b]: Pair): Pair {
  return [k[0][0] * a + k[0][1] * b, k[1][0] * a + k[1][1] * b]
}

export function invert(k: number[][], [p, q]: Pair): Pair {
  const [[a, b], [c, d]] = k
  const det = a * d - b * c
  if (Math.abs(det) < 1e-10) throw Error("두 신호를 분리할 수 없습니다.")
  return [(d * p - b * q) / det, (a * q - c * p) / det]
}

export function matrix(s: Pickup, shift: number) {
  return shift === 0 ? s.matrix : shift < 0 ? s.offset[0] : s.offset[1]
}

export function interpret(s: Pickup, reading: Pair, noise: number) {
  const estimate = invert(s.matrix, reading)
  const uniform = (reading[0] + reading[1]) / s.matrix.flat().reduce((a, b) => a + b, 0)
  const profiles = [-0.1, 0, 0.1].map((move) => {
    const k = matrix(s, move)
    const corners = [-noise, noise].flatMap((dp) =>
      [-noise, noise].map((dq) => invert(k, [reading[0] + dp, reading[1] + dq])),
    )
    const intervals = k.map((row, i) => {
      const gain = row[0] + row[1]
      if (!gain) return Math.abs(reading[i]) <= noise ? [-Infinity, Infinity] : [Infinity, -Infinity]
      const values = [(reading[i] - noise) / gain, (reading[i] + noise) / gain]
      return [Math.min(...values), Math.max(...values)]
    })
    const low = Math.max(...intervals.map((x) => x[0]))
    const high = Math.min(...intervals.map((x) => x[1]))
    return { move, low, high, match: low <= high + 1e-10, corners, estimate: invert(k, reading) }
  })
  const all = profiles.flatMap((r) => r.corners)
  const bounds = [0, 1].map((i) => ({
    min: Math.min(...all.map((v) => v[i])),
    max: Math.max(...all.map((v) => v[i])),
  }))
  return { estimate, uniform, bounds, profiles }
}
