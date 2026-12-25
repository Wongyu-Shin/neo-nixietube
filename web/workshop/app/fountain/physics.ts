import loop from "../data/witness.json"
export const actions = ["f", "r", "s", "a", "b", "열린 고리"] as const
export type Action = (typeof actions)[number]
const rad = Math.PI / 180
export function linkage(theta: number, level = 0) {
  const series = loop.byHeight[level]
  let M = 0,
    D = 0
  for (let j = 1; j < series.length; j++) {
    M += 2 * series[j] * Math.cos(j * theta)
    D -= 2 * series[j] * j * Math.sin(j * theta)
  }
  return [M, D]
}

export function torque(angle: number, mode: Action, current = 0.32, contact = 0.01, level = 0) {
  // exp(-iwt), RMS. M and dM/dtheta are in microhenry, angle in degrees.
  const [a, da] = linkage(angle * rad, level),
    [b, db] = linkage(angle * rad - Math.PI / 2, level)
  const sign = mode === "f" ? 1 : mode === "r" ? -1 : 0
  const I = mode === "b" || mode === "열린 고리" ? 0 : current
  const J = mode === "s" || mode === "b" ? current : 0
  const K = current * sign
  const w = 2e-6 * Math.PI * loop.Hz,
    L = w * loop.L,
    R = loop.R + contact
  const real = -w * K * b,
    imag = w * (I * a + J * b)
  const u = (real * R - imag * L) / (L * L + R * R)
  const v = (imag * R + real * L) / (L * L + R * R)
  const nm = u * (da * I + db * J) + v * db * K
  return { nm, induced: Math.hypot(u, v), loss: (u * u + v * v) * R }
}

export const lifts = [0, 4, 8, 12] as const

// Integrate angular acceleration with the moving coupling. Times are in s.
// ratio is the peak-to-peak amplitude ratio one whole damped period apart.
export function travel(
  start: number,
  mode: Action,
  amps: number,
  contact: number,
  level: number,
  period = 0,
  ratio = 1,
  duration = 0.2,
) {
  const decay = period ? -Math.log(ratio) / period : 0
  const stiffness = period ? ((2 * Math.PI) / period) ** 2 + decay ** 2 : 0
  const a = (x: number, v: number) =>
    (torque(start + x, mode, amps, contact, level).nm * 1000) / (loop.J * rad) -
    2 * decay * v -
    stiffness * x
  let x = 0,
    v = 0
  const steps = 64,
    h = duration / steps
  for (let j = 0; j < steps; j++) {
    const k1 = a(x, v),
      v2 = v + 0.5 * h * k1
    const k2 = a(x + 0.5 * h * v, v2),
      v3 = v + 0.5 * h * k2
    const k3 = a(x + 0.5 * h * v2, v3),
      v4 = v + h * k3
    const k4 = a(x + h * v3, v4)
    x += (h / 6) * (v + 2 * (v2 + v3) + v4)
    v += (h / 6) * (k1 + 2 * (k2 + k3) + k4)
  }
  return x
}

export function requiredRadius(angle: number, pixelError: number) {
  // 3 times the worst absolute reading error must be strictly smaller.
  const value = Math.abs(angle)
  return value < 1e-6 || value >= 180
    ? null
    : Math.floor((2 * pixelError) / Math.sin((value * rad) / 6)) + 1
}

export function parseBlocks(v: string) {
  const words = v
    .trim()
    .split(/\r?\n/)
    .filter((s) => s.trim())
    .map((s) => s.trim().split(/\s*[,;\t]\s*| +/))
  if (
    !words.length ||
    words.some(
      (row) =>
        row.length !== 8 ||
        row.some(
          (v) => !/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v) || !Number.isFinite(+v) || Math.abs(+v) > 180,
        ),
    )
  )
    return null
  return words.map((a) => a.map(Number))
}
export function abba([f, r, r2, f2]: readonly number[]) {
  return (f + f2 - r - r2) / 4
}
export function compareBlocks(data: number[][], resolution: number, control = 0) {
  const corrected = data.map((a) => abba(a.slice(0, 4)) - abba(a.slice(4, 8)))
  const mean = corrected.reduce((a, b) => a + b, 0) / corrected.length
  const sd =
    corrected.length === 1
      ? 0
      : Math.sqrt(corrected.reduce((a, b) => a + (b - mean) ** 2, 0) / (corrected.length - 1))
  const drift = Math.max(...data.map((a) => Math.abs(abba(a.slice(4, 8)))))
  const limit = Math.max(3 * resolution, 3 * sd, drift, Math.abs(control))
  // A common offset can give a difference without actual reversal.
  const reversal = data.every(
    ([a, b, c, d]) => Math.sign(a + d) === Math.sign(mean) && Math.sign(b + c) === -Math.sign(mean),
  )
  return {
    mean,
    sd,
    corrected,
    drift,
    limit,
    reversal,
    clear: data.length >= 3 && Math.abs(mean) > limit && reversal,
  }
}
type Point = [number, number]
export function angleOf(center: Point, point: Point) {
  return Math.atan2(point[0] - center[0], point[1] - center[1]) / rad
}
export function displacement(center: Point, start: Point, end: Point, error: number) {
  const r0 = Math.hypot(start[0] - center[0], start[1] - center[1])
  const r1 = Math.hypot(end[0] - center[0], end[1] - center[1])
  const radius = Math.min(r0, r1)
  if (radius <= 2 * error) return null
  const value = ((angleOf(center, end) - angleOf(center, start) + 540) % 360) - 180
  const uncertainty = (2 * Math.asin((2 * error) / radius)) / rad
  return { value, uncertainty, radius, shift: Math.abs(r0 - r1), stable: Math.abs(r0 - r1) <= 4 * error }
}
