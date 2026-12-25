import field from "../data/track.json"
import pod from "../data/pod.json"
export const cases = field.cases
export type Track = (typeof cases)[number]
export type Gas = keyof typeof field.gas

// A,p in 1/(cm Torr) and Torr, B in V/(cm Torr). A field line goes from
// the positive exposed wall to its first intersection with the conductor.
export function ignition(row: Track, p: number, charge: number, gas: Gas, gamma: number) {
  const [A, B, lo, hi] = field.gas[gas]
  const required = Math.log1p(1 / gamma)
  const vmin = (required * Math.E * B) / A
  const floor = vmin / row.volts
  const V = row.volts * charge
  const pC = row.pC * charge
  const uJ = (row.ener * charge ** 2) / 1e6
  const meanLight = (683 * uJ) / row.period
  const profiles = row.lines.map((line, i) => {
    let sum = 0,
      upper = 0,
      count = 0
    const ds = line.mm / (10 * line.field.length)
    const reduced = line.field.map((E) => (Math.abs(E) * charge) / p)
    for (const x of reduced) {
      if (x >= lo && x <= hi) {
        const alpha = A * p * Math.exp(-B / x)
        sum += alpha * ds
        upper += alpha * ds
        count++
      } else {
        upper += (A * p * x * ds) / (Math.E * B)
      }
    }
    return { i, known: sum, upper, covered: count / line.field.length, mm: line.mm }
  })
  const best = profiles.reduce((a, b) =>
    b.known > a.known || (a.known === b.known && b.upper > a.upper) ? b : a,
  )
  const opt = Math.max(...profiles.map((x) => x.upper))
  const state =
    charge < floor ? "floor" : best.known >= required ? "candidate" : opt < required ? "weak" : "outside"
  return { A, B, lo, hi, required, vmin, floor, V, pC, uJ, meanLight, best, opt, state, profiles } as const
}

export const gasVolumes = {
  "기성관 가정": 20 - (Math.PI * 9 ** 2 * (21 - 9 / 3)) / 1000,
  "짧은 원통": pod.space.gas,
}
export function inventory(
  torr: number,
  ppm: number,
  days: number,
  equivalent = 0.5,
  volume = gasVolumes["기성관 가정"],
) {
  const area = Math.PI * 0.009 ** 2
  const RT = 8.314462618 * 298.15
  const dP = ((760 - torr) * 101.325) / 760
  const partial = (torr * ppm) / 1e6
  const moles = (((partial * 101325) / 760) * (volume * 1e-6)) / RT
  const nmPerMole = (((2 / 3) * 0.18744) / 5880 / area) * 1e9
  const oxide = moles * nmPerMole
  // 1 Pa m³/s = 10 mbar L/s. Total air, budget separate from starting gas.
  const allowed = (((equivalent / nmPerMole / 0.2095) * RT) / (days * 86400)) * 10
  return { volume, partial, moles, dP, load: area * dP * 1e3, oxide, allowed }
}
