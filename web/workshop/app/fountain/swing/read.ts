import type { Raster } from "../test/match"
type Line = { center: number; width: number }
export type Reading = {
  left: number
  right: number
  mark: number
  mm: number
  span: number
  scatter: number
}

function bands(row: Float64Array, limit: number) {
  const found: Line[] = []
  const w = row.length
  for (let i = 1; i < w - 1; i++) {
    if (row[i] > limit) continue
    const first = i
    while (i < w && row[i] <= limit) i++
    const b = i - first
    if (b < 0.012 * w || b > 0.042 * w || i + 0.55 * b >= w || first < 0.55 * b) continue
    const a = first - 1,
      c = i - 1
    const x = a + (limit - row[a]) / (row[first] - row[a])
    const y = c + (limit - row[c]) / (row[i] - row[c])
    const luma = row[Math.round((x + y) / 2)]
    // Both edges must be on white paper, not the edge of a dark coil.
    if (Math.min(row[Math.floor(first - 0.48 * b)], row[Math.ceil(i + 0.48 * b)]) - luma < 55) continue
    found.push({ center: (x + y) / 2, width: y - x })
  }
  return found
}

function locate(row: Float64Array, gauge: number) {
  const w = row.length
  const readings = []
  for (const limit of [56, 84, 112, 140, 168, 196]) {
    const items = bands(row, limit)
    const at = (a: number, b: number) => items.filter((v) => v.center >= a * w && v.center <= b * w)
    const L = at(0.064, 0.239),
      C = at(0.431, 0.569),
      R = at(0.761, 0.936)
    if (L.length !== 1 || C.length !== 1 || R.length !== 1) continue
    const left = L[0].center,
      right = R[0].center,
      mark = C[0].center
    const span = right - left
    if (span < 0.55 * w || span > 0.84 * w) continue
    const expected = (span * 1.4) / 40
    if ([L[0], C[0], R[0]].some((p) => Math.abs(p.width / expected - 1) > 0.3)) continue
    const mm = gauge * ((mark - left) / span - 0.5)
    if (Math.abs(mm) > 0.06 * gauge) continue
    readings.push({ left, right, mark, span, mm })
  }
  return readings
}

const median = (values: number[]) => {
  const sorted = values.sort((a, b) => a - b)
  return (sorted[(sorted.length - 1) >> 1] + sorted[sorted.length >> 1]) / 2
}

// Only use the central strip. No full-frame landmarks are inferred and
// no file is sent to a server. A skewed perspective can still bias the scale.
export function detect(r: Raster, gauge = 40): Reading | null {
  const { width: w, height: h, data } = r
  if (!Number.isFinite(gauge) || gauge <= 0 || w < 480 || h < 0.18 * w || h > 1.6 * w) return null
  const seen = []
  for (const level of [-1, 0, 1]) {
    const y = Math.round(h / 2 + level * w * 0.014),
      k = Math.max(1, Math.floor(w * 0.003))
    const row = new Float64Array(w)
    for (let j = y - k; j <= y + k; j++) {
      for (let i = 0; i < w; i++) {
        const n = 4 * (i + j * w)
        row[i] += (0.299 * data[n] + 0.587 * data[n + 1] + 0.114 * data[n + 2]) / (2 * k + 1)
      }
    }
    const a = locate(row, gauge)
    if (a.length < 2) return null
    seen.push(...a)
  }
  const left = median(seen.map((v) => v.left)),
    right = median(seen.map((v) => v.right))
  const mark = median(seen.map((v) => v.mark)),
    span = right - left
  const mm = gauge * ((mark - left) / span - 0.5)
  const scatter = Math.max(...seen.map((v) => Math.abs(mm - v.mm)))
  if (scatter > 0.00275 * gauge || Math.abs(mm) > 0.06 * gauge) return null
  return { left, right, mark, span, mm, scatter }
}

export function compare(a: Reading, b: Reading, px: number, gauge = 40) {
  const error = (q: Reading) => (gauge * (2 + (2 * Math.abs(q.mm)) / gauge) * px) / (q.span - 2 * px)
  const uncertainty = error(a) + error(b)
  const stable = Math.abs(a.span / b.span - 1) < 0.01 && Math.max(a.scatter, b.scatter) < 0.001375 * gauge
  return { delta: b.mm - a.mm, uncertainty, stable }
}

// Five changes per block, in fixed camera coordinates. Estimate an odd
// response under left/right exchange, and test *both* signs independently.
export function verdict(text: string, error: number) {
  const lines = text
    .trim()
    .split(/\r?\n/)
    .filter((x) => x.trim())
  const rows = lines.map((x) => x.trim().split(/\s*[,;\t]\s*| +/))
  if (
    !Number.isFinite(error) ||
    error <= 0 ||
    !lines.length ||
    rows.some(
      (row) =>
        row.length !== 5 ||
        row.some((x) => !/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(x) || Math.abs(Number(x)) > 4.8),
    )
  )
    return null
  const trials = rows.map((row) => {
    const [cl, ol, cr, or, off] = row.map(Number)
    const left = cl - ol,
      right = cr - or
    const residual = Math.max(Math.abs(off), Math.abs(ol), Math.abs(or))
    const noise = residual + 2 * error
    return { left, right, residual, odd: (left - right) / 2, keep: left > noise && right < -noise }
  })
  return {
    trials,
    average: trials.reduce((v, q) => v + q.odd, 0) / trials.length,
    ok: trials.length >= 3 && trials.every((t) => t.keep),
  }
}
