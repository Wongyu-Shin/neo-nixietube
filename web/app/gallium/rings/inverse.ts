// Voltage on each test conductor is specified relative to the other conductors.
// Order is lower reference, lower ring, upper reference, upper ring.
// Charges in pC, signed Maxwell coefficients in pF, kappa in pF/mm².
export type Reading = {
  q: number[];
  mutual: number[];
  lower: number[];
  upper: number[];
  wet: number[];
  kappa: number;
};
type Limits = { q: number; fF: number; gain: number };
export const nominalLimits: Limits = { q: 0.05, fF: 0.5, gain: 0.01 };
type Pair = [number, number];
type Wall = [number, number, number]; // signed numerator, lower and upper columns in pF
type Result =
  | { ok: false; reason: string }
  | { ok: true; alpha: Pair; net: Pair; area: [Pair, Pair]; sigma: Pair; bounds: [Pair, Pair] };

const vertex = (v: number, e: number): Pair => [v - e, v + e];
const combinations = (v: number[], e: number, j: number, k: number): Pair => {
  const x = vertex(v[j], e),
    y = vertex(v[k], e);
  const r = x.flatMap((a) => y.map((b) => a / b));
  return [Math.max(0, Math.min(...r)), Math.max(0, Math.max(...r))];
};
function valid(read: Reading, limits: Limits) {
  return (
    read &&
    limits &&
    read.q?.length === 4 &&
    read.mutual?.length === 3 &&
    read.lower?.length === 4 &&
    read.upper?.length === 4 &&
    read.wet?.length === 4 &&
    [
      ...read.q,
      ...read.mutual,
      ...read.lower,
      ...read.upper,
      ...read.wet,
      read.kappa,
      limits.q,
      limits.fF,
      limits.gain,
    ].every((v) => Number.isFinite(v) && Math.abs(v) <= 1e9) &&
    read.kappa > 0 &&
    limits.q >= 0 &&
    limits.fF >= 0 &&
    limits.gain >= 0 &&
    limits.gain < 1
  );
}

function combine(
  i: number,
  a: number,
  qa: number,
  qb: number,
  wa: number,
  wb: number,
  ca: number,
  cb: number,
): Wall {
  const p = wb - a * wa,
    c = cb - a * ca;
  return [a * qa - qb, (i === 0 ? p : 0) - c, (i === 1 ? p : 0) + c];
}

export function invert(read: Reading, limits: Limits = nominalLimits): Result {
  if (!valid(read, limits))
    return { ok: false, reason: "수치와 단위를 확인하세요. 면적당 정전용량은 양수여야 합니다." };
  const { q, mutual: m, wet: w, lower: l, upper: u, kappa } = read;
  const e = limits.fF * 0.001;
  if (m[0] >= -e)
    return {
      ok: false,
      reason: "두 기준 원판 사이의 결합을 0과 구분할 수 없습니다. 부호와 측정 분해능을 확인하세요.",
    };
  if (m.some((x) => x > e) || w.some((x) => x <= e))
    return {
      ok: false,
      reason: "전극 사이 계수는 음수, 전면 교정값은 양수여야 합니다. 전류 방향과 부호를 확인하세요.",
    };
  const c = l.map((x, i) => [Math.max(x, -u[i]) - e, Math.min(x, -u[i]) + e] as Pair);
  if (c.some(([a, b], i) => a > b + 1e-12 || (i < 2 ? b < 0 : a > 0)))
    return {
      ok: false,
      reason:
        "두 면의 공통 전압 응답이 맞지 않습니다. 기준 접지, 외함이나 배선으로 빠지는 신호를 확인하세요.",
    };
  const alpha: Pair = [Math.max(0, m[1] / m[0]), Math.max(0, m[2] / m[0])];
  function centre(i: number) {
    return combine(
      i,
      alpha[i],
      q[i * 2],
      q[i * 2 + 1],
      w[2 * i],
      w[2 * i + 1],
      (l[2 * i] - u[2 * i]) / 2,
      (l[2 * i + 1] - u[2 * i + 1]) / 2,
    );
  }
  const [y0, a, b] = centre(0),
    [y1, d, f] = centre(1);
  const det = a * f - b * d;
  const fail: Result = {
    ok: false,
    reason:
      "입력 오차 안에서 두 면을 분리할 수 없습니다. 더 드러난 위치에서 다시 측정하거나 기준 잡음을 낮추세요.",
  };
  if (!(a > 0 && f > 0 && det > 1e-13)) return fail;
  const sigma: Pair = [(kappa * (y0 * f - y1 * b)) / det, (kappa * (y1 * a - y0 * d)) / det];
  // For either wall, each input occurs only in that row. Each ratio of
  // determinants is fractional-linear in one variable with all others fixed.
  // If det>0 throughout, componentwise extrema lie on corners. Treating the
  // shared reference denominator as two intervals enlarges the feasible set.
  function corners(i: number) {
    const j = 2 * i,
      z: Wall[] = [];
    for (const t of combinations(m, e, i + 1, 0))
      for (const qa of vertex(q[j], limits.q))
        for (const qb of vertex(q[j + 1], limits.q))
          for (const wa of vertex(w[j], e))
            for (const wb of vertex(w[j + 1], e))
              for (const ca of c[j]) for (const cb of c[j + 1]) z.push(combine(i, t, qa, qb, wa, wb, ca, cb));
    return z;
  }
  const first = corners(0),
    last = corners(1);
  const low = [Infinity, Infinity],
    high = [-Infinity, -Infinity];
  for (const [y, h, g] of first)
    for (const [z, r, s] of last) {
      const delta = h * s - g * r;
      if (h <= 0 || s <= 0 || delta <= 1e-13) return fail;
      const v = (kappa * (y * s - g * z)) / delta,
        t = (kappa * (h * z - r * y)) / delta;
      low[0] = Math.min(low[0], v);
      high[0] = Math.max(high[0], v);
      low[1] = Math.min(low[1], t);
      high[1] = Math.max(high[1], t);
    }
  function span(i: number): Pair {
    return [low[i] - limits.gain * Math.abs(low[i]), high[i] + limits.gain * Math.abs(high[i])];
  }
  return {
    ok: true,
    alpha,
    net: [y0, y1],
    area: [
      [a / kappa, b / kappa],
      [d / kappa, f / kappa],
    ],
    sigma,
    bounds: [span(0), span(1)],
  };
}

type Shape = {
  common: number[];
  full: number[];
  measured: number[];
  kappa: number;
  sheets: number[][];
  pre: number[];
};
export function synthesize(z: Shape, s0: number, s1: number, p: number, zero?: Shape): Reading {
  return {
    q: z.sheets.map(([lo, hi, m], i) => lo * s0 + hi * s1 + m * p + (zero?.pre[i] ?? 0) * p),
    mutual: z.measured,
    lower: z.common,
    upper: z.common.map((x) => -x),
    wet: z.full,
    kappa: z.kappa,
  };
}

const leads = ["L_REF", "L_RING", "U_REF", "U_RING"];
export const columns = [
  "kappa_pF_mm2",
  "F_ref_ref",
  "F_ring_ref",
  "F_ref_ring",
  ...["q", "lower", "upper", "wet"].flatMap((s) => leads.map((l) => s + "_" + l)),
];
export const template = (r: Reading) =>
  columns.join(",") +
  "\n" +
  [r.kappa, ...r.mutual, ...r.q, ...r.lower, ...r.upper, ...r.wet].map((v) => +v.toPrecision(10)).join(",");
export function decode(source: string): Reading | null {
  const [head, row, extra] = source.trim().split(/\r?\n/);
  if (
    !row ||
    extra !== undefined ||
    head
      .split(",")
      .map((s) => s.trim())
      .join(",") !== columns.join(",")
  )
    return null;
  const numbers = row
    .replaceAll("−", "-")
    .split(",")
    .map((s) => s.trim());
  if (
    numbers.length !== columns.length ||
    numbers.some((s) => !/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(s) || !Number.isFinite(+s))
  )
    return null;
  const r = numbers.map(Number);
  return {
    kappa: r[0],
    mutual: r.slice(1, 4),
    q: r.slice(4, 8),
    lower: r.slice(8, 12),
    upper: r.slice(12, 16),
    wet: r.slice(16, 20),
  };
}
