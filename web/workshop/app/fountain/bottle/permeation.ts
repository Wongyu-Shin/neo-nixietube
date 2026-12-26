// Sturm et al., JGR 109 (2004), sections 2 and 4. One small valve per path.
// K is in 10⁻¹⁵ m²/(s hPa). F in eq. 10 is the equivalent volume per
// second, referenced here to 1000 hPa and the same temperature.
const day = 86400
const rt = 8.314462618 * 298.15
const partial = 101325 * 0.2095
const hpa = 1000
const area = 20e-6
const length = 1.7e-3
const conductance = (k: number) => (k * 1e-15 * hpa * area) / length
const oxygen = 1.1
const nitrogen = 0.3
const cubicMetres = (ml: number) => ml * 1e-6

// Two identical valves in parallel. For a pair of seals in series on
// each valve, the reservoir starts at the same composition as the sample.
// Solve for each species, with the finite flask concentration coupled back.
export function storage(days: number, bufferML: number, volumeML = 350, inside = 1000, outside = 0) {
  if (
    ![days, bufferML, volumeML, inside].every((x) => Number.isFinite(x) && x > 0) ||
    !Number.isFinite(outside) ||
    outside < 0
  )
    throw new Error("기체 부피와 압력 조건을 확인하세요.")
  const time = day * days
  function retained(k: number) {
    const c = conductance(k)
    const a = (2 * c) / cubicMetres(volumeML),
      b = c / cubicMetres(bufferML)
    const fast = (a + 2 * b + Math.hypot(a, 2 * b)) * 0.5
    const slow = (a * b) / fast
    const change = (fast * Math.expm1(-slow * time) - slow * Math.expm1(-fast * time)) / (fast - slow)
    const contrast = 1 - outside / inside
    return [1 + contrast * Math.expm1(-a * time), 1 + contrast * change]
  }
  const n = retained(nitrogen)
  const [one, two] = retained(oxygen).map((v, i) => (v / n[i] - 1) * 1e6)
  return { one, two, ratio: two === 0 ? null : one / two }
}

// Separate limiting case for a reactive sink. Inner oxygen pressure
// is pinned to zero, so the guard is the only dynamic store.
// Bypass is a parallel conductance relative to the single reference ring.
export function ingress(
  days: number,
  bufferML: number,
  start: number,
  bypass: number,
  diameter = 23,
  k = oxygen,
) {
  if (
    ![days, bufferML, diameter, k].every((x) => Number.isFinite(x) && x > 0) ||
    !Number.isFinite(start) ||
    start < 0 ||
    start > 1 ||
    !Number.isFinite(bypass) ||
    bypass < 0
  )
    throw new Error("비교 조건을 확인하세요.")
  const time = days * day,
    c = conductance(k)
  const x = (2 * c * time) / cubicMetres(bufferML)
  // Mean 1 − exp(−t/τ), integrated over the selected time interval.
  const delta = x < 1e-4 ? x * (0.5 - x / 6 + (x * x) / 24) : 1 + Math.expm1(-x) / x
  const fraction = start + (0.5 - start) * delta
  const end = 0.5 + (start - 0.5) * Math.exp(-x)
  const source = c * partial
  const mol = (source * time) / rt
  const plane = Math.PI * (diameter / 2000) ** 2
  const nm = ((mol * (2 / 3) * 0.18744) / 5880 / plane) * 1e9
  const permitted = 1 / nm - fraction
  return {
    single: nm * (1 + bypass),
    pair: nm * (fraction + bypass),
    viaRing: nm * fraction,
    parallel: nm * bypass,
    factor: (1 + bypass) / (fraction + bypass),
    remaining: permitted < 0 ? null : permitted,
    end: end * partial,
    reference: source * 10,
    pairMoles: mol * (fraction + bypass),
    tau: cubicMetres(bufferML) / (2 * c * day),
  }
}
