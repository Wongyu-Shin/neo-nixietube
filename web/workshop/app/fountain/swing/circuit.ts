import spec from "../../data/swing.json"

export const frameMs = (1000 * spec.frames * spec.per) / spec.clock
export const endMs = (1000 * spec.take * spec.per) / spec.clock
export const packs = spec.packs
export type Settings = {
  gap: number
  scale: number
  contact: number
  grams: number
  period: number
  remain: number
  packing: number
  open: boolean
}
export const initial: Settings = {
  gap: 6,
  scale: 4,
  contact: 0.01,
  grams: 4,
  period: 0.78,
  remain: 0.75,
  packing: 2,
  open: false,
}

// Cubic Hermite interpolation. M in µH and its derivative in µH/mm.
export function field(values: number[][], mm: number) {
  const scaled = 8 * (mm - 4)
  const j = Math.min(Math.floor(scaled), values.length - 2)
  if (j < 0 || scaled > values.length - 1) throw new RangeError("Out of field table")
  const t = scaled - j
  const [m, a] = values[j],
    [e, b] = values[j + 1]
  const c = 3 * (e - m) - (2 * a + b) / 8,
    d = 2 * (m - e) + (a + b) / 8
  return { M: m + t * (a / 8 + t * (c + t * d)), D: a + 8 * t * (2 * c + 3 * d * t) }
}

// State is in SI. Integrate both currents with the motional emf, translation, work and
// every loss through the commanded switching waveform. A single full RK
// step never straddles a switching edge. No motor driver is accessed.
export function pulse(s: Settings, stepTicks = 32) {
  const { drive, ring, values } = packs[s.packing]
  const mass = s.grams * 0.001
  const decay = -Math.log(s.remain) / s.period
  const omega2 = ((2 * Math.PI) / s.period) ** 2 + decay ** 2
  const r1 = spec.ballast + spec.bridge + drive.R,
    r2 = ring.R + s.contact
  const A = drive.L * 1e-6,
    B = ring.L * 1e-6
  const sample = (d: number) => (s.open ? { M: 0, D: 0 } : field(values, d))
  const slots = spec.counts.map((x) => Math.sign(x) * Math.floor((Math.abs(x) * 50 * s.scale + 64) / 128))
  const start = sample(s.gap)
  const z = new Float64Array(9),
    p = new Float64Array(9)
  const k1 = new Float64Array(9),
    k2 = new Float64Array(9),
    k3 = new Float64Array(9),
    k4 = new Float64Array(9)
  let top = 0,
    peak = 0,
    maxSpeed2 = 0
  function gradient(y: Float64Array, f: Float64Array, u: number, R: number) {
    const [i, j, x, v] = y
    const { M, D } = sample(s.gap + 1000 * x)
    const m = M * 1e-6,
      d = D * 1e-3
    const det = A * B - m * m
    const e1 = u - R * i - d * v * j,
      e2 = -r2 * j - d * v * i
    f[0] = (B * e1 - m * e2) / det
    f[1] = (A * e2 - m * e1) / det
    f[2] = v
    f[3] = (d * i * j) / mass - 2 * decay * v - omega2 * x
    f[4] = i * i
    f[5] = j * j
    f[6] = u * i
    f[7] = R * i * i + r2 * j * j + 2 * decay * mass * v * v
    f[8] = d * i * j
  }
  function trial(f: Float64Array, h: number) {
    for (let j = 0; j < 4; j++) p[j] = z[j] + h * f[j]
  }
  function advance(ticks: number, u: number) {
    if (ticks === 0) return
    const R = r1 + (u === 0 ? 0 : spec.shunt)
    const n = Math.ceil(ticks / stepTicks)
    const dt = ticks / (n * spec.clock)
    for (let it = 0; it < n; it++) {
      gradient(z, k1, u, R)
      trial(k1, dt / 2)
      gradient(p, k2, u, R)
      trial(k2, dt / 2)
      gradient(p, k3, u, R)
      trial(k3, dt)
      gradient(p, k4, u, R)
      for (let j = 0; j < z.length; j++) z[j] += (dt * (k1[j] + k4[j] + 2 * (k2[j] + k3[j]))) / 6
      top = Math.max(top, Math.abs(z[0]))
      peak = Math.max(peak, Math.abs(z[1]))
      maxSpeed2 = Math.max(maxSpeed2, z[3] * z[3] + omega2 * z[2] * z[2])
    }
  }
  const history = [[0, 0, 0]],
    half = spec.per / 2
  function cycle(i: number) {
    const prev = i ? slots[(i - 1) % 32] : 0,
      next = slots[i % 32]
    // Uno phase-correct PWM. OCR values latch at TOP.
    advance(half - Math.abs(prev), 0)
    advance(Math.abs(prev), spec.source * Math.sign(prev))
    advance(Math.abs(next), spec.source * Math.sign(next))
    advance(half - Math.abs(next), 0)
  }
  for (let i = 0; i < spec.frames; i++) {
    cycle(i)
    if ((i + 1) % 128 === 0 || i + 1 === spec.frames)
      history.push([(((i + 1) * spec.per) / spec.clock) * 1000, z[2] * 1000, z[3] * 1000])
  }
  const t = frameMs * 1e-3,
    [, , x, v] = z
  function storedEnergy() {
    const [i, j, x, v] = z
    const final = sample(s.gap + 1000 * x).M * 1e-6
    return 0.5 * (A * i * i + 2 * final * i * j + B * j * j + mass * (v * v + omega2 * x * x))
  }
  const atMarker = {
    drive,
    ring,
    start,
    history,
    x: x * 1000,
    v: v * 1000,
    average: (z[8] * 1e6) / t,
    current: Math.sqrt(z[4] / t),
    secondary: Math.sqrt(z[5] / t),
    top,
    peak,
    resistor: ((spec.ballast / 2) * z[4]) / t,
    ringPower: (r2 * z[5]) / t,
    energy: z[6],
    residual: (z[6] - z[7] - storedEnergy()) / z[6],
  }
  // Follow the waveform until automatic timeout. Scan earlier numerical
  // states too, since the button may be released before the timeout.
  for (let i = spec.frames; i < spec.take; i++) cycle(i)
  const omega = Math.sqrt(omega2)
  const mechanical = 0.5 * mass * maxSpeed2
  const magnetic = 0.5 * (Math.sqrt(A) * top + Math.sqrt(B) * peak) ** 2
  const motionLimit = (1000 * Math.sqrt(maxSpeed2)) / omega
  // Until first contact of the flag and cheek, the smallest axial
  // distance between turn centrelines is 4.7 mm minus 4 pitches.
  // Bound the derivative of the Neumann integral, then bound the
  // impulse by the energy that could be dissipated in both resistors.
  const nearest = (4.7 - 4 * packs[s.packing].pitch) * 0.001
  const maxSlope = (1e-7 * drive.length * ring.length) / (nearest * nearest)
  const impedance = 2 * Math.sqrt((spec.ballast + drive.R) * r2)
  const extra = s.open ? 0 : (1000 * maxSlope * (mechanical + magnetic)) / (impedance * mass * omega)
  const rebound = motionLimit + extra
  return {
    ...atMarker,
    stopPosition: z[2] * 1000,
    rebound,
    clearance: s.gap - 4.7 - rebound,
    maxSlope,
    motionLimit,
    extra,
    magnetic,
    mechanical,
  }
}
