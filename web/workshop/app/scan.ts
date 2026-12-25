// Locate one printed photo.pdf frame. Image x is right and image y is down.
// Sheet coordinates are millimetres, +x right and +y up. No network required.
export type Point = [number, number]
export type Photo = { width: number; height: number; data: ArrayLike<number> }
type Mark = { x: number; y: number; n: number; fill: number }
export type Projection = (x: number, y: number) => Point
export type Frame = { photo: Photo; project: Projection; scale: number; dot: number }
const square: Point[] = [
  [-36, 42],
  [36, 42],
  [36, -42],
  [-36, -42],
]
const rad = Math.PI / 180
const round = Math.round
const err = (s: string): never => {
  throw new Error(s)
}
const length = (a: Mark, b: Mark) => Math.hypot(a.x - b.x, a.y - b.y)
function projective(marks: Mark[]): Projection {
  const a = square.flatMap(([x, y], i) => {
    const u = marks[i].x,
      v = marks[i].y
    return [
      [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
      [0, 0, 0, x, y, 1, -v * x, -v * y, v],
    ]
  })
  for (let k = 0; k < 8; k++) {
    let pivot = k
    for (let j = k + 1; j < 8; j++) if (Math.abs(a[j][k]) > Math.abs(a[pivot][k])) pivot = j
    if (Math.abs(a[pivot][k]) < 1e-9) err("기준점 네 곳이 겹칩니다. 종이를 평평하게 펴 주세요.")
    ;[a[pivot], a[k]] = [a[k], a[pivot]]
    const d = a[k][k]
    a[k] = a[k].map((v) => v / d)
    for (let j = 0; j < 8; j++) if (j !== k) a[j] = a[j].map((v, i) => v - a[j][k] * a[k][i])
  }
  const [a0, a1, a2, b0, b1, b2, c0, c1] = a.map((r) => r[8])
  return (x, y) => {
    const z = 1 + x * c0 + y * c1
    return [(a0 * x + a1 * y + a2) / z, (b0 * x + b1 * y + b2) / z]
  }
}

function find(photo: Photo): Mark[] {
  const { data, width: w, height: h } = photo
  const n = w * h,
    lum = new Uint8Array(n),
    histogram = new Uint32Array(256)
  for (let i = 0; i < n; i++) {
    const j = i * 4
    const k = (data[j] * 5 + data[j + 1] * 9 + data[j + 2] * 2) >> 4
    lum[i] = k
    histogram[k]++
  }
  function quantile(q: number) {
    let sum = 0
    for (let k = 0; k < 256; k++) {
      sum += histogram[k]
      if (sum >= q * n) return k
    }
    return 255
  }
  const black = quantile(0.003),
    white = quantile(0.63)
  if (white - black < 50)
    err("검은 네모와 흰 종이가 구분되지 않아요. 반사광을 피하고 한 칸에 가까이 가세요.")
  const threshold = black + 0.45 * (white - black)
  const queue = new Int32Array(n),
    marks: Mark[] = []
  for (let i = 0; i < n; i++)
    if (lum[i] < threshold) {
      let count = 1,
        sx = 0,
        sy = 0,
        xmin = w,
        xmax = 0,
        ymin = h,
        ymax = 0
      queue[0] = i
      lum[i] = 255
      for (let j = 0; j < count; j++) {
        const id = queue[j],
          x = id % w,
          y = (id / w) | 0
        sx += x
        sy += y
        xmin = Math.min(xmin, x)
        xmax = Math.max(xmax, x)
        ymin = Math.min(ymin, y)
        ymax = Math.max(ymax, y)
        for (let d = 0; d < 4; d++) {
          const b = id + [-1, 1, -w, w][d]
          if ((d === 0 && !x) || (d === 1 && x === w - 1) || b < 0 || b >= n || lum[b] >= threshold)
            continue
          queue[count++] = b
          lum[b] = 255
        }
      }
      const dx = xmax + 1 - xmin,
        dy = ymax + 1 - ymin,
        fill = count / (dx * dy)
      if (
        count < Math.max(28, n * 0.00008) ||
        count > n * 0.012 ||
        xmin === 0 ||
        ymin === 0 ||
        xmax === w - 1 ||
        ymax === h - 1 ||
        fill < 0.4 ||
        Math.max(dx, dy) > 1.6 * Math.min(dx, dy)
      )
        continue
      marks.push({ n: count, x: sx / count + 0.5, y: sy / count + 0.5, fill })
    }
  return marks.sort((a, b) => b.n - a.n)
}

export function locate(photo: Photo): Frame {
  const { width: w, height: h } = photo
  const marks = find(photo)
  const candidates: Frame[] = []
  // The small dot is 13 mm along the first 72 mm edge. Its orientation
  // resolves camera rotation and prevents matches to a plain rectangle.
  for (const a of marks.slice(0, 16)) {
    for (const b of marks.slice(0, 16)) {
      const d = length(a, b),
        scale = d / 72
      if (
        d < Math.min(w, h) * 0.36 ||
        a.n < scale ** 2 * 13 ||
        a.n > scale ** 2 * 46 ||
        b.n / a.n < 0.55 ||
        b.n / a.n > 1.85
      )
        continue
      for (const c of marks.slice(0, 16)) {
        const y = length(c, b) / 84
        if (y / scale < 0.68 || y / scale > 1.46 || c.n / a.n < 0.5 || c.n / a.n > 2) continue
        if ((b.x - a.x) * (c.y - b.y) - (c.x - b.x) * (b.y - a.y) < 0.94 * d * y * 84) continue
        for (const e of marks.slice(0, 16)) {
          if (
            length(c, e) / d < 0.76 ||
            length(c, e) / d > 1.32 ||
            length(e, a) / (84 * y) < 0.76 ||
            length(e, a) / (84 * y) > 1.32 ||
            length(b, e) < 1.14 * d ||
            e.n / a.n < 0.5 ||
            e.n / a.n > 2
          )
            continue
          const map = projective([a, b, c, e])
          const [u, v] = map(-23, 42)
          const dot =
            Math.min(
              ...marks
                .filter((m) => m.n / a.n > 0.16 && m.n / a.n < 0.52)
                .map((m) => Math.hypot(m.x - u, m.y - v)),
            ) / scale
          if (dot < 0.85)
            candidates.push({
              photo,
              project: map,
              scale: Math.min(scale, y, length(c, e) / 72, length(a, e) / 84),
              dot,
            })
        }
      }
    }
  }
  if (candidates.length !== 1)
    err(
      candidates.length
        ? "검사 칸이 여럿입니다. 한 칸씩 잘라서 열어 주세요."
        : "인쇄한 검은 네모 네 개와 작은 원이 한 화면에 들어오게 하세요. 종이를 정면에서 찍어 주세요.",
    )
  if (candidates[0].scale < 5) err("한 칸을 더 가까이 찍어 주세요. 선 굵기에 최소 두 픽셀이 필요합니다.")
  return candidates[0]
}

// Rectify once at 10 samples/mm. A 2.5 mm local background suppresses
// gradients from the paper and illumination while preserving the wire.
const W = 560,
  H = 760,
  R = 10
function signal(frame: Frame) {
  const { data, width: w, height: h } = frame.photo
  const v = new Float32Array(W * H),
    sum = new Float64Array(W * H),
    score = new Float32Array(W * H)
  for (let j = 0; j < H; j++) {
    let row = 0
    for (let i = 0; i < W; i++) {
      const [u, t] = frame.project((i - W / 2) / R, (H / 2 - j) / R)
      const id = j * W + i,
        x = Math.max(0, Math.min(w - 1, Math.floor(u))),
        y = Math.max(0, Math.min(h - 1, Math.floor(t))),
        p = 4 * (x + w * y)
      v[id] = (data[p] + data[p + 1] * 2 + data[p + 2]) * 0.25
      row += v[id]
      sum[id] = row + (j ? sum[id - W] : 0)
    }
  }
  for (let i = 14; i < W - 14; i++)
    for (let j = 14; j < H - 14; j++) {
      const k = j * W + i
      const base =
        (sum[k + 12 + 12 * W] - sum[k + 12 - 13 * W] - sum[k - 13 + 12 * W] + sum[k - 13 - 13 * W]) / 625
      score[k] = Math.max(0, Math.min(1, ((base - v[k]) / (base + 20) - 0.055) * 5.5))
    }
  return (x: number, y: number) => {
    const i = round(W / 2 + x * R),
      j = round(H / 2 - y * R)
    return i < 1 || i >= W - 1 || j < 1 || j >= H - 1 ? 0 : score[j * W + i]
  }
}
type Signal = ReturnType<typeof signal>
const median = (a: number[]) => (a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] : 0)

type Knot = [number, number, number, number]
type Match = { dx: number; dy: number; angle: number }
export function move(p: number[][], pose: Match): Point[] {
  const c = Math.cos(rad * pose.angle),
    s = Math.sin(rad * pose.angle)
  return p.map(([x, y]) => [pose.dx + x * c - y * s, pose.dy + y * c + x * s])
}

function resample(line: number[][], pitch: number) {
  const out: Knot[] = []
  let step = pitch * 0.5
  for (let i = 1; i < line.length; i++) {
    const [x, y] = line[i - 1],
      u = line[i][0] - x,
      v = line[i][1] - y,
      d = Math.hypot(u, v)
    if (d < 1e-7) continue
    while (step < d) {
      out.push([x + (u * step) / d, y + (v * step) / d, -v / d, u / d])
      step += pitch
    }
    step -= d
  }
  return out
}
function scorePose(mark: Signal, line: Knot[], pose: Match) {
  const c = Math.cos(rad * pose.angle),
    s = Math.sin(rad * pose.angle)
  let value = 0
  for (const [x, y, nx, ny] of line) {
    const a = pose.dx + x * c - y * s,
      b = pose.dy + y * c + x * s,
      u = (nx * c - ny * s) * 0.12,
      v = (ny * c + nx * s) * 0.12
    value += mark(a, b) * 0.38 + (mark(a + u, b + v) + mark(a - u, b - v)) * 0.31
  }
  return value / line.length
}
export function align(frame: Frame, expected: number[][]) {
  const mark = signal(frame)
  let pose = { dx: 0, dy: 0, angle: 0 }
  for (const [ds, da, k, pitch] of [
    [0.45, 1.45, 5, 0.78],
    [0.12, 0.36, 4, 0.43],
    [0.03, 0.09, 4, 0.24],
  ]) {
    const path = resample(expected, pitch),
      center = pose
    let best = -1
    for (let i = -k; i <= k; i++)
      for (let j = -k; j <= k; j++)
        for (let t = -k; t <= k; t++) {
          const trial = { dx: center.dx + i * ds, dy: center.dy + j * ds, angle: center.angle + t * da }
          const score = scorePose(mark, path, trial)
          if (score > best) {
            pose = trial
            best = score
          }
        }
  }
  const fitted = move(expected, pose)
  const readings = profile(mark, resample(fitted, 0.23), 2.25)
  const good = readings.filter((e) => e.found)
  const close = good.filter((v) => Math.abs(v.shift) < 0.36).length / readings.length
  if (close < 0.55 || good.length < readings.length * 0.72)
    err("선과 선택한 숫자가 충분히 겹치지 않습니다. 숫자와 방향을 확인하고 배경을 밝게 해 주세요.")
  const dist = good.map((v) => Math.abs(v.shift)).sort((a, b) => a - b)
  const sample = readings.filter((e, i) => i % 2 === 0 && e.found).map((e) => e.pt)
  const p95 = dist[Math.floor(0.95 * dist.length)]
  return { pose, fitted, p95, close, sample, found: good.length / readings.length, readings }
}

function profile(mark: Signal, knots: Knot[], reach: number) {
  return knots.map(([x, y, nx, ny]) => {
    const count = round(reach * 10),
      range = Array.from({ length: count * 2 + 1 }, (_, k) =>
        mark(x + (nx * (k - count)) / 10, y + (ny * (k - count)) / 10),
      )
    let peak = 0,
      mid = count
    for (let k = 1; k < range.length - 1; k++) {
      const value =
        (range[k] * 0.4 + 0.3 * (range[k - 1] + range[k + 1])) / (1 + 0.08 * Math.abs(k - count))
      if (value > peak) {
        peak = value
        mid = k
      }
    }
    let weight = 0,
      disp = 0
    for (let k = mid - 3; k <= mid + 3; k++)
      if (range[k]) {
        weight += range[k]
        disp += (range[k] * (k - count)) / 10
      }
    const shift = disp / (weight || 1),
      pt: Point = [x + nx * shift, y + ny * shift]
    return { pt, shift, found: peak > 0.122 && weight > 0.56 }
  })
}

// Fit each straight arm independently, excluding the rounded corner.
// The relative angle cancels a small rotation of the calibration coupon.
function arm(mark: Signal, horizontal: boolean) {
  let slope = 0,
    offset = 0
  for (let pass = 0; pass < 4; pass++) {
    const size = pass === 0 ? 5 : 1
    const line: Knot[] = Array.from({ length: 82 }, (_, j) => {
      const r = -5.5 + j * 0.16,
        d = offset + slope * r
      return horizontal ? [r, 10 + d, 0, 1] : [-10 + d, r, 1, 0]
    })
    const samples = profile(mark, line, size)
      .filter((v) => v.found)
      .map(({ pt: [x, y] }) => (horizontal ? [x, y - 10] : [y, x + 10]))
    if (samples.length < 58)
      err("두 직선의 위치를 찾지 못했습니다. ㄱ자 시험편을 흐린 점 세 개에 맞춰 주세요.")
    const error = samples.map(([x, y]) => Math.abs(y - slope * x - offset))
    const gate = Math.max(0.13, median(error) * 2.5)
    let sx = 0,
      sy = 0,
      sxx = 0,
      sxy = 0,
      n = 0
    samples.forEach(([x, y], i) => {
      if (error[i] > gate) return
      sx += x
      sy += y
      sxx += x * x
      sxy += x * y
      n++
    })
    slope = (n * sxy - sx * sy) / (n * sxx - sx * sx)
    offset = (sy - slope * sx) / n
    if (!isFinite(slope) || Math.abs(slope) > 0.45 || Math.abs(offset) > 4)
      err("시험편을 종이 위의 세 점에 좀 더 가깝게 맞춰 주세요.")
    if (pass === 3 && median(error) > 0.15) err("직선의 경계가 흐립니다. 그림자를 줄인 뒤 다시 촬영하세요.")
  }
  const line: Point[] = [-7.5, 8].map((x) =>
    horizontal ? [x, 10 + slope * x + offset] : [-10 + slope * x + offset, x],
  )
  return { line, slope }
}
export function coupon(frame: Frame) {
  const mark = signal(frame),
    h = arm(mark, true),
    v = arm(mark, false)
  return { lines: [v.line, h.line], open: (Math.atan(h.slope) + Math.atan(v.slope)) / rad }
}
