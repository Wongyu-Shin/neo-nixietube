import type { Raster } from "../test/match"

type Scale = { top: number; bottom: number; slope: number; reference: number }
type Track = {
  x: number
  y: number
  contrast: number
  level: number
  min: number
  max: number
  thickness: number
}
export type Level = Scale & Track & { pixels: number; columns: number }
const middle = (data: number[]) => {
  const numbers = [...data].sort((a, b) => a - b)
  const i = Math.floor(numbers.length / 2)
  return numbers.length % 2 ? numbers[i] : (numbers[i - 1] + numbers[i]) / 2
}

function profile(a: Raster, x: number, pad: number) {
  const line = new Float64Array(a.height)
  const { data: d, width: w } = a
  const first = Math.max(0, Math.round(x - pad)),
    last = Math.min(w - 1, Math.round(x + pad))
  for (let j = 0; j < line.length; j++) {
    let sum = 0
    for (let i = first; i <= last; i++) {
      const u = 4 * (j * w + i)
      sum += 0.3 * d[u] + 0.55 * d[u + 1] + 0.15 * d[u + 2]
    }
    line[j] = sum / (last - first + 1)
  }
  return line
}

function median(v: Float64Array, a: number, b: number) {
  return middle(Array.from(v.slice(Math.max(Math.round(a), 0), Math.round(b))))
}

function marks(line: Float64Array) {
  const q = Array.from(line).sort((a, b) => a - b)
  const h = q.length
  const lo = q[Math.floor(0.045 * h)],
    hi = q[Math.floor(0.84 * h)]
  if (hi - lo < 55) return null
  const centers: number[] = [],
    widths: number[] = []
  const threshold = (lo + hi) / 2
  for (let j = 1; j < h - 1; j++) {
    if (line[j] >= threshold) continue
    const i = j
    while (j < h && line[j] < threshold) j++
    if (j >= h || j - i < 0.022 * h || j - i > 0.117 * h || line[i - 1] < threshold) continue
    const left = i - 1 + (threshold - line[i - 1]) / (line[i] - line[i - 1])
    const right = j - 1 + (threshold - line[j - 1]) / (line[j] - line[j - 1])
    centers.push((left + right) / 2)
    widths.push(right - left)
  }
  if (centers.length !== 2) return null
  const [top, bottom] = centers
  const d = bottom - top
  if (d < 0.44 * h || d > 0.83 * h || top < 0.065 * h || bottom > 0.935 * h) return null
  if (widths.some((w) => w / d < 0.052 || w / d > 0.13) || Math.abs(widths[0] - widths[1]) > 0.033 * d)
    return null
  return { top, bottom }
}

function ruler(a: Raster) {
  const ref = 0.7 * a.width
  const found = []
  for (let i = -4; i <= 4; i++) {
    const x = ref + i * 0.019 * a.width
    const pair = marks(profile(a, x, 0.004 * a.width))
    if (pair) found.push({ ...pair, x })
  }
  if (found.length < 6) return null
  const x = found.reduce((s, r) => s + r.x, 0) / found.length
  const w = found.reduce((s, r) => s + (r.x - x) ** 2, 0)
  const slope = found.reduce((s, r) => s + (r.x - x) * ((r.top + r.bottom) / 2), 0) / w
  const top = middle(found.map((r) => r.top - slope * (r.x - x)))
  const bottom = middle(found.map((r) => r.bottom - slope * (r.x - x)))
  const miss = Math.max(
    ...found.flatMap((r) => [
      Math.abs(r.top - slope * (r.x - x) - top),
      Math.abs(r.bottom - slope * (r.x - x) - bottom),
    ]),
  )
  if (Math.abs(slope) > 0.055 || miss > Math.max(1.5, 0.0075 * (bottom - top))) return null
  return { reference: x, top, bottom, slope }
}

function water(a: Raster, s: Scale, x: number, pixels: number, pad: number): Track | null {
  const p = profile(a, x, pad)
  const center = (s.top + s.bottom) / 2 + (x - s.reference) * s.slope
  const row = (mm: number) => center - mm * pixels
  const start = Math.floor(row(3.9))
  const end = Math.ceil(row(-3.9))
  if (start < 2 || end >= a.height - 2) return null
  const dry = median(p, row(4.5), row(3.45)),
    wet = median(p, row(-3.45), row(-4.5))
  const contrast = dry - wet
  if (contrast < 55) return null
  const hits: number[] = []
  for (const f of [0.25, 0.4, 0.5, 0.6, 0.75]) {
    const target = wet + f * contrast
    const transitions = []
    for (let j = start; j < end; j++)
      if (p[j] >= target && p[j + 1] < target) transitions.push(j + (p[j] - target) / (p[j] - p[j + 1]))
    if (!transitions.length || Math.max(...transitions) - Math.min(...transitions) > 0.16 * pixels)
      return null
    hits.push(middle(transitions))
  }
  const y = hits[2],
    level = (center - y) / pixels
  const w = (Math.max(...hits) - Math.min(...hits)) / pixels
  if (w > 0.42 || Math.abs(level) > 3.1) return null
  let bad = 0
  for (let j = start; j <= end; j++) {
    if (j < y - pixels * 0.45 && Math.abs(p[j] - dry) > 0.32 * contrast) bad++
    if (j > y + pixels * 0.45 && Math.abs(p[j] - wet) > 0.32 * contrast) bad++
  }
  if (bad > 0.025 * (end - start)) return null
  return {
    x,
    y,
    level,
    contrast,
    thickness: w,
    min: (center - Math.max(...hits)) / pixels,
    max: (center - Math.min(...hits)) / pixels,
  }
}

export function inspect(a: Raster): Level | null {
  if (
    a.height < 125 ||
    a.width < 125 ||
    a.width / a.height < 0.78 ||
    a.width / a.height > 1.3 ||
    a.data.length !== 4 * a.width * a.height
  )
    return null
  const s = ruler(a)
  if (!s) return null
  const pixels = (s.bottom - s.top) / 10
  if (pixels < 8) return null
  const pad = Math.round(0.067 * pixels)
  let group: Track[] = []
  const candidates: Track[][] = []
  const close = () => {
    if (group.length >= Math.max(2, 0.083 * pixels)) candidates.push(group)
    group = []
  }
  for (let x = Math.floor(0.16 * a.width); x < 0.48 * a.width; x++) {
    const t = water(a, s, x, pixels, pad)
    if (!t) {
      close()
      continue
    }
    if (group.length && Math.abs(t.level - group.at(-1)!.level) > 0.18) close()
    group.push(t)
  }
  close()
  if (!candidates.length) return null
  const peak = (track: Track[]) => Math.max(...track.map((t) => t.contrast))
  const best = candidates.sort((a, b) => peak(b) - peak(a))[0]
  const strong = best.filter((r) => r.contrast > 0.86 * peak(best))
  if (strong.length < Math.max(2, 0.066 * pixels)) return null
  const level = middle(strong.map((r) => r.level))
  // If two different wetting lines are equally credible, a single height is misleading.
  if (
    candidates
      .slice(1)
      .some((g) => peak(g) > 0.77 * peak(best) && Math.abs(level - middle(g.map((r) => r.level))) > 0.18)
  )
    return null
  const min = Math.min(...strong.map((r) => r.min)),
    max = Math.max(...strong.map((r) => r.max))
  if (max - min > 0.48) return null
  return { ...s, ...strong[Math.floor(strong.length / 2)], level, min, max, pixels, columns: strong.length }
}

export function subtract(a: Level, b: Level, slack: number) {
  if (
    !Number.isFinite(slack) ||
    slack < 0 ||
    Math.abs(a.pixels / b.pixels - 1) > 0.025 ||
    Math.abs(a.slope - b.slope) > 0.02
  )
    return null
  const dx = Math.abs(a.x / a.pixels - b.x / b.pixels)
  if (dx > 0.45) return null
  const delta = b.level - a.level
  const half = 0.5 / a.pixels + 0.5 / b.pixels
  const lo = b.min - a.max - half - 2 * slack
  const hi = b.max - a.min + half + 2 * slack
  return { delta, lo, hi, dx, half }
}
