import report from "../../data/singleLift.json"
export const methods = ["rings", "wire", "peak"] as const
export type Model = (typeof methods)[number]

// The rise is measured from the initial volume divided by floor area.
// SI inside the balance, mm, mg and microjoules at the boundary.
export function split(which: number, diameter: number, rise: number) {
  const q = report.cases[which]
  if (!q || !(diameter >= 0.5 && diameter <= 4 && rise >= 5 && rise <= 35))
    throw new RangeError("지름과 높이의 비교 범위를 확인하세요.")
  const V = (Math.PI * (diameter / 1000) ** 3) / 6,
    R = q.radius / 1000,
    lower = V / (Math.PI * R * R)
  const area = Math.PI * q.sigma * diameter ** 2,
    gravity = 1e6 * q.rho * report.g * V * (rise / 1000 + lower / 2)
  const wetting = 1e6 * q.sigma * q.cosine * ((2 * V) / R)
  return {
    mg: V * q.rho * 1e6,
    lower: lower * 1000,
    area,
    gravity,
    wetting,
    total: area + gravity + wetting,
  }
}

export function crossing(which: number, method: Model, rise: number) {
  const { peak } = report.cases[which][method]
  let a = 0.5,
    b = 4
  if (split(which, a, rise).total > peak) return null
  if (split(which, b, rise).total < peak) return b
  for (let k = 0; k < 48; k++) {
    const m = (a + b) / 2
    if (split(which, m, rise).total > peak) b = m
    else a = m
  }
  return a
}
