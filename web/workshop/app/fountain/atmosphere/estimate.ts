import data from "../../data/helium.json"

export const gases = ["He", "Ne"] as const
export const name = (atom: string) => (atom === "Ne" ? "네온" : "헬륨")
export const wall = data.pressure
export type Sample = (typeof data.cases)[number]
export const levels = data.cases
  .filter((c) => c.atom === "He" && c.sign === 1 && c.mesh === 19 && c.frame >= 0)
  .map((c) => c.q)
export const surfaces: Record<string, { radii: number[]; line: number[]; edge: number[] }> = data.surfaces

// Mixture and amount fixed during the final, instantaneous temperature change.
// This is separate from the room-temperature, initial-pressure flight data.
export function loadWall(tag: string, at: number, temperature: number, outside: number) {
  const record = wall.types.find((v) => v.tag === tag)!
  const gas = record.retained[at]
  const inside = (101.325 * gas * (temperature + 273.15)) / 298.15
  const delta = outside - inside
  return { gas, inside, delta, absorbed: record.wall[at], escaped: record.escaped[at] }
}

export function pick(q: number, sign: number, loaded: boolean, atom: string) {
  const d = data.cases.find(
    (r) => r.atom === atom && r.q === q && r.sign === sign && r.frame >= 0 && r.mesh >= 1000 === loaded,
  )
  if (!d) throw Error("이 조건의 계산 기록이 없습니다.")
  return d
}

export function estimate(s: Sample, gamma: number) {
  const next = gamma * s.rho
  return { next, low: gamma * s.low, high: gamma * s.high, required: 1 / s.rho, flux: (683 * s.uJ) / 9 }
}

export const cells = 96
export function exposure(buffer: ArrayBuffer, s: Sample) {
  const pixels = cells ** 2
  const offset = s.frame * pixels * 4
  if (s.frame < 0 || offset + 4 * pixels > buffer.byteLength) throw Error("계산 지도가 잘렸습니다.")
  const view = new DataView(buffer, offset, pixels * 4)
  const frame = Uint32Array.from({ length: pixels }, (_, i) => view.getUint32(i * 4, true))
  if (frame.reduce((a, b) => a + b, 0) !== s.counted) throw Error("생성 수가 다릅니다.")
  return frame
}
