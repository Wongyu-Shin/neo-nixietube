// Petrović et al. (2009), eq. 4.23, table 2. Do not discard the negative terms.
const coefficients = [
  [0.6, 45],
  [4, 150],
  [10, 560],
  [-36, 23000],
];
const kB = 1.380649e-23;
const epsilon = 8.8541878188e-12;
const e = 1.602176634e-19;
const torr = 101325 / 760;
const density = (pressure: number) => (pressure * torr) / (kB * 293.15);
export const gases = {
  Ne: { terms: coefficients, min: 10, max: 9000 },
  Ar: {
    terms: [
      [0.11, 72],
      [5.5, 187],
      [32, 700],
      [-15, 10000],
    ],
    min: 15,
    max: 6000,
  },
  He: {
    terms: [
      [1.7, 75],
      [8, 350],
    ],
    min: 10,
    max: 900,
  },
};
export type Gas = keyof typeof gases;

// (α/N) / (E/N) = α/E [1/V]. Both quantities use the same 10⁻²¹ factor.
export function efficiency(td: number, gas: Gas = "Ne") {
  const fit = gases[gas];
  if (!Number.isFinite(td) || td < fit.min || td > fit.max) return null;
  return fit.terms.reduce((sum, [a, b]) => sum + a * Math.exp(-b / td), 0) / td;
}

function envelope() {
  let maximum = 0,
    best = 0,
    upper = 0;
  for (let x = 10; x < 9000; ) {
    const value = efficiency(x)!;
    if (value > maximum) {
      maximum = value;
      best = x;
    }
    // Each term a exp(-b/x)/x has one extremum at b. Bound every interval,
    // including between grid points. The sole negative term has b > 9000.
    const hi = x >= 200 && x < 320 ? Math.min(320, x + 0.02) : x + 1;
    let interval = 0;
    for (const [a, b] of coefficients) {
      const peak = a < 0 ? x : Math.max(x, Math.min(b, hi));
      interval += (a / peak) * Math.exp(-b / peak);
    }
    upper = Math.max(upper, interval);
    x = hi;
  }
  return { maximum, best, upper };
}
export const optimum = envelope();
export function limits(volts: number, gamma: number) {
  const needed = Math.log1p(1 / gamma);
  return {
    pd: (volts / (optimum.best * 1e-21 * density(1))) * 100,
    minGamma: 1 / Math.expm1(volts * optimum.upper),
    minVolts: needed / optimum.upper,
    factor: needed / (volts * optimum.maximum),
  };
}

// x runs from cathode to anode. F = +dφ/dx = -Ex. A prescribed net-positive
// layer covers the first quarter of the gap. Midpoints integrate F exactly.
export function path(volts: number, pressure: number, gap: number, gamma: number, ions: number, cells = 96) {
  if (
    ![volts, pressure, gap, gamma, ions].every(Number.isFinite) ||
    volts <= 0 ||
    pressure <= 0 ||
    gap <= 0 ||
    gamma <= 0 ||
    ions < 0 ||
    !Number.isInteger(cells) ||
    cells < 4 ||
    cells % 4
  )
    throw new RangeError("방전 경로의 입력을 확인하세요.");
  const width = gap * 1e-3,
    h = width / 4,
    dx = width / cells;
  const n = density(pressure);
  const field = (x: number) =>
    volts / width + ((e * ions) / epsilon) * (h - (h * h) / (2 * width) - Math.min(x, h));
  const td = (x: number) => (field(x) / n) * 1e21;
  const start = td(0),
    end = td(width);
  if (end <= 0) return { status: "reversal" as const, start, end };
  if (end < 10 || start > 9000) return { status: "domain" as const, start, end };
  let integral = 0,
    potential = 0;
  const samples = [{ x: 0, td: start, potential: 0, electrons: 1 }];
  for (let i = 1; i <= cells; i++) {
    const mid = (i - 0.5) * dx;
    const dV = field(mid) * dx;
    potential += dV;
    integral += efficiency(td(mid))! * dV;
    samples.push({ x: i / cells, td: td(i * dx), potential, electrons: Math.exp(integral) });
  }
  return {
    status: "ok" as const,
    start,
    end,
    samples,
    integral,
    gain: Math.exp(integral),
    feedback: gamma * Math.expm1(integral),
    required: 1 / Math.expm1(integral),
  };
}

// Two lines have identical shunt capacitance (pF) and drive resistance (kΩ).
// Their common and differential modes decouple. Times below are in µs.
export function lines(volts: number, resistance: number, shunt: number, mutual: number) {
  if (
    ![volts, resistance, shunt, mutual].every(Number.isFinite) ||
    resistance <= 0 ||
    shunt <= 0 ||
    volts < 0 ||
    mutual < 0
  )
    throw new RangeError("배선의 입력을 확인하세요.");
  const common = (resistance * shunt) / 1000,
    odd = (resistance * (shunt + 2 * mutual)) / 1000;
  const at = (us: number) => {
    const a = Math.exp(-us / common),
      b = Math.exp(-us / odd);
    return { selected: volts * (1 - (a + b) / 2), other: (volts * (b - a)) / 2 };
  };
  const peakTime = mutual === 0 ? 0 : Math.log(odd / common) / (1 / common - 1 / odd);
  return { at, common, odd, peakTime, peak: at(peakTime).other };
}

export const geometries = [
  { name: "R1 · 앞쪽 망", gaps: Array.from({ length: 10 }, (_, i) => 1.5 * (i + 1)) },
  { name: "R2 · 분할 망", gaps: [3, 1.5, 1.5, 3, 4.5, 6, 4.5, 3, 1.5, 1.5] },
  { name: "시동 빗살", gaps: Array<number>(10).fill(1.5) },
];

// Optimize the least favorable path over all layers and 3×3 tolerances.
// The comb only models local ignition. It has no model of transfer to a digit.
export function optimize(gaps: number[], volts: number) {
  const unique = Array.from(new Set(gaps));
  let best: { pressure: number; gamma: number; gap: number; actualPressure: number } | null = null;
  for (let i = 40; i <= 200; i++) {
    let worst = 0,
      gap = 0,
      actualPressure = 0;
    for (const d of unique)
      for (const delta of [-0.15, 0, 0.15])
        for (const ratio of [0.9, 1, 1.1]) {
          const pressure = (i / 10) * ratio;
          const eta = efficiency((volts / ((d + delta) * 1e-3 * density(pressure))) * 1e21);
          const gamma = eta === null ? Infinity : 1 / Math.expm1(volts * eta);
          if (gamma > worst) {
            worst = gamma;
            gap = d + delta;
            actualPressure = pressure;
          }
        }
    if (Number.isFinite(worst) && (best === null || worst < best.gamma))
      best = { pressure: i / 10, gamma: worst, gap, actualPressure };
  }
  return best;
}

// Independent variable units: V, Torr, mm. Alpha scale uncertainty is a
// common calibration error. Apply the same scale to the sample and target.
export type Tolerances = { volts: number; pressurePct: number; gap: number; alphaPct: number };
export function inferSurface(raw: string, gas: Gas, errors: Tolerances, goal: number) {
  if (
    !Number.isFinite(goal) ||
    goal <= 0 ||
    Object.values(errors).some((x) => !Number.isFinite(x) || x < 0) ||
    errors.pressurePct >= 100 ||
    errors.alphaPct >= 100
  )
    return { error: "목표와 오차 범위를 확인하세요." } as const;
  const rows = raw
    .split(/\r?\n/)
    .map((s, i) => ({ line: i + 1, s: s.trim() }))
    .filter((x) => x.s);
  if (!rows.length || rows.length > 120) return { error: "한 번에 1~120행을 입력하세요." } as const;
  const calculate = (v: number, p: number, d: number) => {
    if (!(v > 0 && p > 0 && d > 0)) return null;
    const td = (v / (density(p) * d * 1e-3)) * 1e21;
    const eta = efficiency(td, gas);
    if (eta === null || !(eta > 0) || v * eta > 500) return null;
    return { td, k: v * eta };
  };
  const target = calculate(goal, 9.7, 1.5);
  if (!target) return { error: "목표 간극이 환산 전기장 범위를 벗어납니다." } as const;
  const gamma = (k: number) => 1 / Math.expm1(k);
  const measurements = [];
  for (const { line, s } of rows) {
    const cols = s.split(/[,\t]/).map((x) => x.trim());
    if (
      cols.length !== 3 ||
      cols.some((x) => !/^\d+(?:\.\d+)?$/.test(x) || !Number.isFinite(Number(x)) || Number(x) <= 0)
    ) {
      return {
        error:
          line +
          "행을 확인하세요. 양수 세 개가 필요합니다. 미점화가 있으면 성공 표본만 골라서 비교하지 마세요.",
      } as const;
    }
    const [v, p, d] = cols.map(Number);
    const base = calculate(v, p, d);
    let lo = Infinity,
      hi = 0,
      ratioMin = Infinity,
      ratioMax = 0;
    const invalid = {
      error: line + "행의 측정값 또는 오차 조합이 양수 조건이나 기체 식의 범위를 벗어났습니다.",
    } as const;
    if (!base) return invalid;
    for (const dv of [-1, 0, 1])
      for (const dp of [-1, 0, 1])
        for (const dd of [-1, 0, 1]) {
          const sample = calculate(
            v + dv * errors.volts,
            p * (1 + (dp * errors.pressurePct) / 100),
            d + dd * errors.gap,
          );
          if (!sample) return invalid;
          for (const da of [-1, 0, 1]) {
            const scale = 1 + (da * errors.alphaPct) / 100;
            const inferred = gamma(sample.k * scale);
            const ratio = inferred / gamma(target.k * scale);
            if (!Number.isFinite(ratio) || !Number.isFinite(inferred) || !(ratio > 0)) return invalid;
            lo = Math.min(lo, inferred);
            hi = Math.max(hi, inferred);
            ratioMin = Math.min(ratioMin, ratio);
            ratioMax = Math.max(ratioMax, ratio);
          }
        }
    measurements.push({
      line,
      v,
      p,
      d,
      td: base.td,
      k: base.k,
      gamma: gamma(base.k),
      lo,
      hi,
      ratioMin,
      ratioMax,
    });
  }
  const mean = measurements.reduce((sum, row) => sum + row.gamma, 0) / measurements.length;
  const deviation =
    measurements.length > 1
      ? Math.sqrt(
          measurements.reduce((sum, row) => sum + (row.gamma - mean) ** 2, 0) / (measurements.length - 1),
        )
      : null;
  return {
    measurements,
    mean,
    deviation,
    required: gamma(target.k),
    targetTd: target.td,
    ratioMin: Math.min(...measurements.map((row) => row.ratioMin)),
    ratioMax: Math.max(...measurements.map((row) => row.ratioMax)),
  } as const;
}

// Independent loss with coefficient λ·α. Unlike net gain, the integral
// of ion production must count collisions even if their electrons later escape.
export function survival(exponent: number, gamma: number, lossRatio: number) {
  if (![exponent, gamma, lossRatio].every(Number.isFinite) || exponent < 0 || gamma < 0 || lossRatio < 0)
    throw RangeError("손실 항 입력");
  const t = exponent * (1 - lossRatio);
  const ions = t === 0 ? exponent : (exponent * Math.expm1(t)) / t;
  return { ions, electrons: Math.exp(t), feedback: gamma * ions };
}

export function latency(rate: number, formation: number, timeout: number) {
  if (![rate, formation, timeout].every(Number.isFinite) || rate <= 0 || formation < 0 || timeout < 0)
    throw RangeError("대기시간 입력");
  return {
    chance: -Math.expm1((-rate * Math.max(0, timeout - formation)) / 1000),
    p95: formation + (1000 * Math.log(20)) / rate,
  };
}
