import r from "../../data/ripple.json"

// Uniform wetting around the 18 mm bore. Millinewtons times mm gives µJ.
// Both advancing and receding half-cycles contribute to the loss.
export function areaBudget(current: number, loss: number, stroke: number) {
  const detail = r.coils[4].peaks.find((v) => v.loss === loss)!
  const upper = detail.raw * (current / 1.2) ** 2
  const projected = detail.work * (current / 1.2) ** 2
  const energy = stroke * 2 * r.release
  return {
    upper,
    projected,
    energy,
    pass: upper >= energy,
    span: upper / (2 * r.release),
    refined: projected / (2 * r.release),
    heat: current * current * r.coils[4].R,
  }
}
export function decay(start: number, end: number, frames: number, count: number, rate: number) {
  if (
    ![start, end, frames, count, rate].every(Number.isFinite) ||
    ![frames, count].every(Number.isInteger) ||
    Math.min(start, end, frames, count, rate) <= 0 ||
    end >= start ||
    frames / count < 2
  )
    return
  const hz = (count * rate) / frames
  const per = Math.log(start / end) / count
  const ratio = per / Math.hypot(2 * Math.PI, per)
  return { hz, ratio, per, free: hz / Math.sqrt(1 - ratio ** 2), samples: frames / count }
}
