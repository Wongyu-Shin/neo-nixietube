export type XY = [number, number]
export type Raster = { width: number; height: number; data: Uint8ClampedArray }
type Pair = [Raster, Raster]
const rad = Math.PI / 180
export function rotated(c: XY, p: XY, a: number): XY {
  const x = p[0] - c[0],
    y = p[1] - c[1],
    s = Math.sin(a * rad),
    t = Math.cos(a * rad)
  return [c[0] + x * t + y * s, c[1] - x * s + y * t]
}
function pixel({ width: w, height: h, data: d }: Raster, x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y)
  if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return NaN
  const a = x - i,
    b = y - j,
    q = (i + j * w) * 4
  const gray = (k: number) => 0.35 * d[k] + 0.5 * d[k + 1] + 0.15 * d[k + 2]
  return (
    (1 - b) * ((1 - a) * gray(q) + a * gray(q + 4)) +
    b * ((1 - a) * gray(q + w * 4) + a * gray(q + w * 4 + 4))
  )
}
// Rotate the sampled patch around the axle. The score is a normalized,
// zero-mean intensity correlation and does not use marker hue.
export function match([a, b]: Pair, c: XY, p: XY, marker = false) {
  const r = Math.hypot(p[0] - c[0], p[1] - c[1])
  if (r < 24 || a.width !== b.width || a.height !== b.height) return null
  const samples: number[][] = []
  for (let i = -24; i <= 24; i++) {
    // The white label on the vertical fixture subtends about ±20°. Keep
    // its central patch clear of the stationary arm and bobbin face.
    const u = rotated(c, p, i * (marker ? 0.62 : 1.45))
    for (let j = marker ? -8 : -10; j <= (marker ? 8 : 15); j++) {
      const x = (u[0] - c[0]) * (1 + 0.025 * j),
        y = (u[1] - c[1]) * (1 + 0.025 * j)
      const value = pixel(a, c[0] + x, c[1] + y)
      if (!Number.isFinite(value)) return null
      samples.push([x, y, value])
    }
  }
  const n = samples.length,
    base = samples.reduce((v, q) => v + q[2], 0) / n
  let s0 = 0
  for (const q of samples) {
    q[2] -= base
    s0 += q[2] * q[2]
  }
  if (s0 / n < 36) return null
  function score(angle: number, drift = 0) {
    const qx = p[0] - c[0],
      qy = p[1] - c[1]
    const s = Math.sin(rad * angle),
      t = Math.cos(rad * angle)
    let m = 0,
      v = 0,
      k = 0
    for (const [x, y, q] of samples) {
      const u = x + (qx * drift) / r,
        h = y + (qy * drift) / r
      const z = pixel(b, c[0] + t * u + s * h, c[1] - s * u + t * h)
      if (!Number.isFinite(z)) return -1
      m += z
      v += z * z
      k += q * z
    }
    const s1 = v - (m * m) / n
    return s1 / n > 36 ? k / Math.sqrt(s0 * s1) : -1
  }
  const points = Array.from({ length: 121 }, (_, i) => score(i * 0.5 - 30))
  const peak = Math.max(...points),
    j = points.indexOf(peak)
  if (j === 0 || j === 120 || peak < 0.7) return null
  const runner = Math.max(...points.filter((_, k) => Math.abs(j - k) >= 12))
  const step = points[j - 1] - 2 * peak + points[j + 1]
  const angle = 0.5 * j - 30 + (step ? (0.25 * (points[j - 1] - points[j + 1])) / step : 0)
  if (peak - runner < 0.035 || Math.abs(angle) > 29) return null
  // An angular fit alone would preserve radius by construction. Check
  // whether the patch moves away from the axis before accepting it.
  const width = Math.max(5, Math.round(0.1 * r))
  const shifts = Array.from({ length: 2 * width + 1 }, (_, j) => score(angle, j - width))
  const match = Math.max(...shifts)
  const shift = shifts.indexOf(match) - width
  if (Math.abs(shift) === width) return null
  const result = rotated(c, [p[0] + (shift * (p[0] - c[0])) / r, p[1] + (shift * (p[1] - c[1])) / r], angle)
  return { angle, peak: Math.min(1, match), runner, result }
}
