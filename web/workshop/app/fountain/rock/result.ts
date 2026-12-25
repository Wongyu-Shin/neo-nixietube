import experiment from "../../data/rock.json"

export const gaps = [3, 5, 8, 12] as const
export const losses = [0.005, 0.02, 0.05] as const
export const signals = ["same", "two", "shift"] as const
export const keyName = { same: "나란히", two: "두 주파수", shift: "차례 바꾸기" }
export const near = (v: number) => (Math.abs(v) < 1e-7 ? 0 : v)
export const run = (gap: number, loss: number, mode: string) => {
  const v = experiment.drive.find((q) => q.gap === gap && q.loss === loss && q.kind === mode)
  if (!v) throw Error("저장되지 않은 조합입니다.")
  return v
}
export const sweep = (d: number, loss: number) => {
  const rows = experiment.scan
    .filter((q) => q.gap === d && q.loss === loss)
    .sort((a, b) => a.speed - b.speed)
  if (!rows.length) throw Error("해당 속도 시험 자료가 없습니다.")
  const index = rows.reduce((i, q, j) => (q.area > rows[i].area ? j : i), 0)
  return { rows, index }
}
export const xarea = (area: number, density: number) => area * density * 0.001
export const mark = (value: number, places = 2) =>
  near(value) === 0
    ? "0"
    : value < 10 ** -places
      ? "< " + (10 ** -places).toFixed(places)
      : value.toFixed(places)
export const phase = (mode: string, t: number) => {
  const x = t * 2 * Math.PI
  return mode === "same"
    ? 0
    : mode === "two"
      ? -x
      : experiment.signal.phase + 0.5 * Math.PI * Math.tanh(experiment.signal.shape * Math.cos(x))
}
