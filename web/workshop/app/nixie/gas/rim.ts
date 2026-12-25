import guard from "../../data/guard.json"
import bank from "../../data/bank.json"

export const designs = ["기본 열 장", "앞만", "앞뒤"] as const
export const order = bank.order
export const low = (r: { back: number[] }) => Math.min(...r.back)
export const test = (torr: number) =>
  order.map((d) =>
    ["aligned", "matchWide", "duo"].map(
      (tag) => guard.results.find((r) => r.digit === d && r.torr === torr && r.V === 190 && r.tag === tag)!,
    ),
  )
const sweep = guard.results.filter((r) => r.tag === "plainV" || r.tag === "twinV")
export const choices = order.filter((d) => sweep.some((r) => r.digit === d))
export function scan(torr: number, digits: number[], lower: boolean) {
  const volts = [...new Set(sweep.filter((d) => d.torr === torr).map((r) => r.V))].sort((a, b) => a - b)
  return volts.map((V) => {
    const conditions = sweep.filter((r) => r.V === V && r.torr === torr && digits.includes(r.digit))
    const pair = ["plainV", "twinV"].map((tag) => {
      const group = conditions.filter((r) => r.tag === tag)
      if (group.length !== digits.length) throw new Error("누락된 숫자가 있습니다.")
      const rho = (d: (typeof group)[number]) => (lower ? d.bounds[0] : d.rho)
      const weak = group.reduce((a, b) => (rho(a) < rho(b) ? a : b))
      return { rho: rho(weak), digit: weak.digit }
    })
    return { V, pair }
  })
}
export function thresholds(rows: ReturnType<typeof scan>, gamma: number) {
  return [0, 1].map((k) => rows.find((r) => gamma * r.pair[k].rho >= 1)?.V)
}
