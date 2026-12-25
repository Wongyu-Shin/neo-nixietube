import table from "../../data/coast.json"
export type Drive = (typeof table.series)[number]
export const options = table
const tau = Math.PI * 2
const degree = 360 / tau
export function selected(gap: number, filled: boolean, contact: number, level: number, mode: string) {
  const drive = table.series.find(
    (x) =>
      x.gap === gap && x.filled === filled && x.contact === contact && x.level === level && x.mode === mode,
  )
  if (!drive) throw new RangeError("계산한 조건을 선택하세요.")
  return drive
}
// Angular dependence of the cycle-averaged electromagnetic torque, nN m.
export function torques(q: Drive, theta: number) {
  let t = q.cosine[0]
  for (let i = 1; i < q.sine.length; i++)
    t += q.cosine[i] * Math.cos(2 * i * theta) + q.sine[i] * Math.sin(2 * i * theta)
  return t
}
export function motion(q: Drive, period: number, retained: number, inertia: number, offset = 0) {
  if (
    !(
      period >= 1 &&
      period <= 6 &&
      retained >= 0.2 &&
      retained <= 1 &&
      inertia >= 1 &&
      inertia <= 3 &&
      Math.abs(offset) <= 90
    )
  )
    throw new RangeError("진동 조건을 확인하세요.")
  const omega = tau / period,
    decay = -Math.log(retained) / period,
    k = omega ** 2 + decay ** 2
  const scale = 1e-9 / (table.J * inertia)
  const acc = (x: number, v: number) => torques(q, x + offset / degree) * scale - 2 * decay * v - k * x
  let x = 0,
    v = 0
  const track = [[0, 0]]
  function integrate(from: number, to: number, steps: number) {
    const h = (to - from) / steps
    for (let i = 0; i < steps; ++i) {
      const a = acc(x, v),
        vb = v + (h * a) / 2
      const b = acc(x + (h * v) / 2, vb),
        vc = v + (h * b) / 2
      const c = acc(x + (h * vb) / 2, vc),
        vd = v + h * c
      const d = acc(x + h * vc, vd)
      x += (h / 6) * (v + 2 * vb + 2 * vc + vd)
      v += (h / 6) * (a + 2 * b + 2 * c + d)
      if (i % 4 === 3) track.push([from + h * (i + 1), x * degree])
    }
    return x * degree
  }
  const mark = integrate(0, table.mark, 96),
    stop = integrate(table.mark, table.pulse, 32)
  const free = (t: number) =>
    Math.exp(-decay * t) *
    (x * Math.cos(omega * t) + ((v + decay * x) / omega) * Math.sin(omega * t)) *
    degree
  const dt = ((Math.atan2(omega * v, decay * v + k * x) + Math.PI) % Math.PI) / omega
  const time = table.pulse + dt,
    peak = free(dt)
  for (let j = 1; j <= 64; j++) track.push([table.pulse + (dt * j) / 64, free((dt * j) / 64)])
  for (let j = 1; j <= 40; j++)
    track.push([time + (0.35 * period * j) / 40, free(dt + (0.35 * period * j) / 40)])
  return { mark, stop, time, peak, track }
}

const valid = /^[+\-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)$/
export function analyze(text: string, error: number) {
  if (!Number.isFinite(error) || error <= 0) return null
  const fields = text
    .trim()
    .replaceAll("−", "-")
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .split(/[,\t]/)
        .map((x) => x.trim()),
    )
  if (
    fields.length === 0 ||
    fields.length % 4 !== 0 ||
    fields.some((row) => row.length !== 5 || row.some((x) => !valid.test(x) || Math.abs(Number(x)) > 180))
  )
    return null
  const rows = fields.map((a) => a.map(Number))
  const drift = Math.max(...rows.map((x) => Math.abs(x[4])))
  const margin = error + drift
  const samples = rows.map(([f, r, fo, ro]) => ({ f: f - fo, r: r - ro, signal: (f - fo - (r - ro)) / 2 }))
  const blocks = Array.from({ length: rows.length / 4 }, (_, i) => {
    const [a, b, c, d] = samples.slice(4 * i, 4 * i + 4)
    const blank = (a.signal + d.signal) / 2
    const rod = (b.signal + c.signal) / 2
    return { blank, rod, extra: rod - blank }
  })
  const clean = rows.every(([, , fo, ro]) => Math.max(Math.abs(fo), Math.abs(ro)) <= margin)
  const core = samples.filter((_, i) => [1, 2].includes(i % 4))
  const sign = core.every((x) => x.f > 2 * margin && x.r < -2 * margin)
    ? 1
    : core.every((x) => x.r > 2 * margin && x.f < -2 * margin)
      ? -1
      : 0
  const gain = blocks.every((x) => x.extra * sign > 4 * margin)
  const pass = blocks.length >= 2 && clean && sign !== 0 && gain
  return { drift, margin, blocks, clean, sign, gain, pass }
}
