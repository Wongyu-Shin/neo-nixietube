import charge from "../../data/singleCharge.json"
import timing from "../../data/singleTiming.json"

export const times = [0, 0.01, 0.001] as const
export const gases = {
  공기: { a: 15, b: 365 },
  질소: { a: 12, b: 342 },
}
export type Gas = keyof typeof gases
export const volts = (gas: Gas, gamma: number) => {
  const { a, b } = gases[gas]
  return (b * Math.E * Math.log1p(1 / gamma)) / a
}
export function charging(which: number, tau: number, sigma: number, gas: Gas, gamma: number) {
  if (!(gamma > 0 && sigma >= 0)) throw new RangeError("전하와 방출 계수를 확인하세요.")
  const trace = charge.tracks.filter((r) => r.case === which && r.tau === tau)
  if (trace.length !== 48) throw new Error("이 경우의 한 주기 계산이 없습니다.")
  const main = trace.reduce((a, b) => (a.maxGas > b.maxGas ? a : b))
  const nearby = timing
    .filter((t) => t.case === which && t.tau === tau)
    .reduce((a, b) => (a.volts > b.volts ? a : b))
  const checks = charge.checks.filter((t) => t.case === which && t.tau === tau && t.frame === main.frame)
  const fine = checks.find(
    (t) => t.n === 96 && t.scale === 1.1 && t.outer && t.reach === 75 && t.eps === 4.6 && !t.fourier,
  )!
  const ceiling = volts(gas, gamma)
  const ratio = ceiling / main.maxGas
  const energy = Math.max(...trace.map((r) => r.energy)) * sigma * sigma
  return {
    trace,
    main,
    nearby,
    fine,
    checks,
    limit: ceiling,
    density: ratio,
    energy,
    max: main.maxGas * sigma,
    q: main.pC * sigma,
    reached: sigma >= ratio,
  }
}
