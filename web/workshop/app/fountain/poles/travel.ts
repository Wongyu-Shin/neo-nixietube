import data from "../../data/lateral.json"

export const orders = ["f", "r", "a", "b", "s"] as const
export type Command = (typeof orders)[number]
export const standard = { length: 600, weight: 1.08, keep: 0.7 }
export const ringMass = data.mass * 1000
export const pulseLength = data.pulse
type Row = (typeof data.rows)[number]
export function reading(gap: number, level: number, joint: number, tag: Command) {
  const row = data.rows.find((r) => r.d === gap && r.level === level && r.ohm === joint && r.tag === tag)
  if (!row) throw RangeError("계산한 간격·단계·저항을 선택하세요.")
  return row
}

// Coordinates [horizontal translation, radius of gyration × small pitch].
// Diagonalising the two coupled modes gives two scalar damped step responses.
export function suspension(row: Row, { length, weight, keep } = standard) {
  if (![length, weight, keep].every((x) => Number.isFinite(x) && x > 0) || keep > 1)
    throw RangeError("실 길이, 질량과 진폭 비를 확인하세요.")
  const L = length * 0.001,
    h = 0.008,
    r = Math.sqrt(data.rg2),
    a = data.gravity / L
  const b = (-a * h) / r,
    c = (a * h * (h + L)) / data.rg2
  const high = (a + c + Math.hypot(a - c, 2 * b)) / 2,
    low = (a * c - b * b) / high
  const f = (row.force * 1e-6) / (data.mass * weight),
    m = (f * row.arm * 0.001) / r
  const beta = -Math.log(keep) / (2 * Math.PI)
  function mode(k: number, other: number) {
    const omega = Math.sqrt(k / (1 + beta * beta))
    function step(t: number) {
      if (t <= 0) return 0
      const x = omega * t
      return 1 - Math.exp(-beta * x) * (Math.cos(x) + beta * Math.sin(x))
    }
    const x = ((a - other) * f + b * m) / ((k - other) * k)
    const pitch = (b * f + (c - other) * m) / ((k - other) * k * r)
    return { period: (2 * Math.PI) / omega, x, pitch, gain: (t: number) => step(t) - step(t - data.pulse) }
  }
  const u = mode(low, high),
    v = mode(high, low)
  return {
    periods: [u.period, v.period],
    at: (t: number) => {
      const i = u.gain(t),
        j = v.gain(t)
      return { mm: 1000 * (i * u.x + j * v.x), mrad: 1000 * (i * u.pitch + j * v.pitch) }
    },
  }
}

// Entries are signed displacement differences in the same camera coordinates.
// Reliability requires the weakest direction in each row to clear the margin.
export function checkTravel(text: string, error: number) {
  const cells = text
    .trim()
    .split(/\r?\n/)
    .filter((v) => v.trim())
    .map((s) =>
      s
        .trim()
        .replaceAll("−", "-")
        .split(/\s*[,;\t]\s*| +/),
    )
  if (
    !Number.isFinite(error) ||
    error <= 0 ||
    !cells.length ||
    cells.some(
      (r) =>
        r.length !== 7 ||
        r.some((x) => !/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(x) || Math.abs(Number(x)) > 1.2),
    )
  )
    return null
  const trials = cells.map((r) => {
    const [fc, fo, rc, ro, off, a, b] = r.map(Number)
    const left = fc - fo,
      right = rc - ro,
      noise = Math.max(Math.abs(fo), Math.abs(ro), Math.abs(off), Math.abs(a), Math.abs(b))
    const threshold = noise + 2 * error
    return { left, right, threshold, pass: left < -threshold && right > threshold }
  })
  return { trials, pass: trials.length >= 3 && trials.every((q) => q.pass) }
}

// ±px on each of the three centroids. For |x| ≤ extent, bound the error of
// the midpoint difference and denominator together. Two exposures per motion.
export function camera(span: number, px: number, extra: number, controls: number, extent = 0.6) {
  if (
    span <= 2 * px ||
    px <= 0 ||
    extra < 0 ||
    controls < 0 ||
    extent < 0 ||
    ![px, span, extra, controls, extent].every(Number.isFinite)
  )
    throw RangeError("간격이나 위치 오차를 확인하세요.")
  const scale = 2 * 10 * (2 + (2 * extent) / 10) * px
  const single = scale / (span - 2 * px) + extra
  const threshold = 2 * single + controls
  function minimum(move: number) {
    const budget = Math.abs(move) - 2 * extra - controls
    return budget <= 0 ? null : Math.floor((2 * scale) / budget + 2 * px) + 1
  }
  return { single, threshold, minimum }
}
