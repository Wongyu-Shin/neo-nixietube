// Angular visibility of a sampled centreline, measured along the viewing ray.
// Parallel projection uses (sx, sy, 1). Distances are in millimetres.
type Line = number[][]
type Shape = { wire: Line; ink: Line }
export function pointsAt(path: Line, n: number) {
  const length = [0]
  for (let i = 1; i < path.length; i++)
    length.push(length[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]))
  let j = 1
  return Array.from({ length: n }, (_, i) => {
    const s = ((i + 0.5) * length[length.length - 1]) / n
    while (length[j] < s) j++
    const t = (s - length[j - 1]) / (length[j] - length[j - 1])
    return [path[j - 1][0] * (1 - t) + path[j][0] * t, path[j - 1][1] * (1 - t) + path[j][1] * t]
  })
}
export function project(
  rows: Shape[],
  order: number[],
  digit: number,
  pitch: number,
  yaw: number,
  tilt: number,
  n = 1536,
) {
  const rank = order.indexOf(digit),
    xs = Math.tan((yaw * Math.PI) / 180),
    ys = Math.tan((tilt * Math.PI) / 180)
  const inv = 1 / (1 + xs * xs + ys * ys),
    depth = rank * pitch + 1
  const samples = pointsAt(rows[digit].ink, n).map(([x, y]) => [x + depth * xs, y + depth * ys])
  const hit: number[] = samples.map(([x, y]) => (Math.abs(x) >= 15 || Math.abs(y) >= 20 ? -2 : -1))
  const layers = order.map((id, idx) => {
    const d = idx * pitch + 1
    return rows[id].wire.map(([x, y]) => [x + xs * d, y + ys * d])
  })
  for (let idx = 0; idx < rank; idx++) {
    const path = layers[idx]
    for (let j = 1; j < path.length; j++) {
      const [x, y] = path[j - 1],
        [a, b] = path[j]
      const xmin = Math.min(x, a) - 0.25,
        xmax = Math.max(x, a) + 0.25,
        ymin = Math.min(y, b) - 0.25,
        ymax = Math.max(y, b) + 0.25
      const u = a - x,
        v = b - y,
        dot = (u * xs + v * ys) * inv
      const mx = u - dot * xs,
        my = v - dot * ys,
        d = u * mx + v * my
      for (let i = 0; i < n; i++) {
        if (hit[i] !== -1) continue
        const p = samples[i]
        if (p[0] < xmin || p[0] > xmax || p[1] < ymin || p[1] > ymax) continue
        const dx = p[0] - x,
          dy = p[1] - y,
          t = d > 0 ? Math.max(0, Math.min(1, (dx * mx + dy * my) / d)) : 0
        const rx = dx - u * t,
          ry = dy - v * t,
          along = rx * xs + ry * ys
        if (rx * rx + ry * ry - inv * along * along < 0.04) hit[i] = order[idx]
      }
    }
  }
  const blocks = order
    .map((id) => ({ id, count: hit.filter((code) => code === id).length }))
    .sort((a, b) => b.count - a.count)
  return {
    layers,
    hit,
    blocks,
    samples,
    clear: hit.filter((m) => m === -1).length / n,
    clipped: hit.filter((m) => m === -2).length / n,
  }
}
