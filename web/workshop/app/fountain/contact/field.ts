import data from "../../data/contactBench.json"

export type Face = "ring" | "two"
export type Plate = Face | "freeRing" | "bare"
export type Shape = { t: number; gap: number; angle: number; r: number }
export const initial: Shape = { t: 3.3, gap: 2, angle: 142, r: 2.5 }
export type Coupling = { top: number; bottom: number; mt: number; mb: number }
export type Optics = { volt: number; energy: number; crit?: number; torr?: number }
export const labels: Record<Plate, string> = {
  two: "양면 전극",
  ring: "양면 고리",
  freeRing: "고리 절연",
  bare: "전극 제거",
}
export function row(s: Shape) {
  const result = data.cases.find(
    (x) => x.t === s.t && x.r === s.r && x.gap === s.gap && x.angle === s.angle,
  )
  if (!result) throw new Error("계산한 조합 중에서 고르세요.")
  return result
}
export const area = (s: Shape) => Math.PI * s.r ** 2

export function readCharges(w: Coupling, qGlass: number, qMetal: number) {
  return [w.top * qGlass + w.mt * qMetal, w.bottom * qGlass + w.mb * qMetal] as const
}
export function inverse(w: Coupling, top: number, bottom: number) {
  const det = w.top * w.mb - w.mt * w.bottom
  if (!Number.isFinite(det) || Math.abs(det) < 1e-8) throw new Error("두 전극의 신호를 구별할 수 없습니다.")
  return { glass: (w.mb * top - w.mt * bottom) / det, metal: (w.top * bottom - w.bottom * top) / det }
}
export function uniformRelease(width: number, wait: number, tau: number) {
  if (width < 0 || wait < 0 || tau <= 0) throw new Error("시간 범위를 확인하세요.")
  const x = width / tau
  return Math.exp(-wait / tau) * (x === 0 ? 1 : -Math.expm1(-x) / x)
}
export function criterion(light: Optics, gamma: number) {
  if (!(gamma > 0 && gamma < 1 && light.crit && light.torr)) return null
  const ratio = Math.log1p(1 / gamma) / Math.log(101)
  return { sigma: light.crit * ratio, pressure: light.torr * ratio }
}
export function chargeGoal(s: Shape, face: Plate, sigma: number, gamma: number) {
  const h = row(s)[face]
  return {
    q: sigma * area(s),
    volts: h.volt * sigma,
    nJ: (h.energy * sigma ** 2) / 1000,
    bound: criterion(h, gamma),
  }
}
