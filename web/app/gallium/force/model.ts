// Distance in mm, charge in pC. One mg here means 9.80665 µN.
// The measured positive sign is minus the induced charge on the grounded head.
export const eps = 8.8541878188;
export const gravity = 9.80665;
export const scale = 2 * eps * gravity;
export const radius = 8;
export const support = 4;
export type Layers = { t: number; er: number; d: number };
export const layers: Layers[] = [
  { t: 0.5, er: 6, d: 0 },
  { t: 0.1, er: 6, d: 4 },
  { t: 0.1, er: 6, d: 6 },
  { t: 0.5, er: 6, d: 6 },
];
export const cellNames = [
  "앞면 · 유리 500 µm",
  "밀봉창 100 µm · 안쪽 4 mm",
  "밀봉창 100 µm · 안쪽 6 mm",
  "밀봉창 500 µm · 안쪽 6 mm",
];
export const zero = (h: number, { t, er, d }: Layers) => (d ? d / (d + t / er + h) : t / (t + er * h));
export const length = (h: number, { t, er, d }: Layers) => d + t / er + h;
export const blank = (h: number, l: Layers, v: number) =>
  (Math.PI * radius ** 2 * ((eps * 1e-3 * v) / length(h, l)) ** 2) / scale;
export const drag = (h: number, speed: number, r = radius) =>
  (1.5 * Math.PI * 1.82e-5 * r ** 4 * speed) / h ** 3 / gravity;

export function w(k: number, h: number, { t, er, d }: Layers) {
  if (!k) return zero(h, { t, er, d });
  const u = -Math.expm1(-2 * k * h);
  if (!d) return (2 * Math.exp(-k * h)) / (2 - u + (er * u) / Math.tanh(k * t));
  const a = -Math.expm1(-2 * k * t);
  return (
    (4 * Math.exp(-k * (t + h))) /
    ((2 - a) * (2 - u) + er * a * u + ((a * (2 - u)) / er + (2 - a) * u) / Math.tanh(k * d))
  );
}
export const wave = (h: number, pitch: number, density: number, l: Layers) =>
  (32 * (density * w((2 * Math.PI) / pitch, h, l)) ** 2) / scale;
export const jumpEquivalent = (pitch: number, l: Layers) => {
  const k = (2 * Math.PI) / pitch;
  return eps * 0.001 * k * (l.d ? 1 / Math.tanh(k * l.d) : l.er / Math.tanh(k * l.t));
};
export type GapBox = { h: number; dh: number; t: number; dt: number; er: number; de: number; d: number; dd: number };
export function exact(h: number, l: Layers): GapBox {
  return { ...l, h, dh: 0, dt: 0, de: 0, dd: 0 };
}

// Monotone parameter envelopes. For a sealed window, terms er and 1/er
// enter separately with positive signs. Using opposite interval ends
// is unnecessary. We use physical corner curves for the quadrature,
// then account for the reciprocal term by an enclosing scalar factor.
function corners(box: GapBox) {
  const { h, dh, t, dt, er, de, d, dd } = box;
  if (
    ![h, dh, t, dt, er, de, d, dd].every(Number.isFinite) ||
    Math.min(dh, dt, de, dd) < 0 ||
    h <= dh ||
    t <= dt ||
    er - de < 1 ||
    (d === 0 ? dd !== 0 : d <= dd)
  )
    throw Error("유리와 간격의 오차 범위를 확인하세요.");
  const low = { h: h - dh, t: t - dt, er: er - de, d: d - dd };
  const high = { h: h + dh, t: t + dt, er: er + de, d: d + dd };
  return { low, high };
}

export function integral(h: number, l: Layers, n = 4096) {
  // x=(k*ell)^2. The response squared is convex in x (Laplace transform).
  // Midpoint and trapezoid bracket the integral. Bound the discarded tail
  // by sech²(k*ell) <= 4 exp(-2*k*ell). Include a numerical guard digit.
  const ell = h + (l.d ? l.t : 0),
    top = 16;
  const c = 1 / (4 * Math.PI * ell * ell);
  let y = zero(h, l) ** 2,
    lo = 0,
    hi = 0;
  for (let i = 0; i < n; i++) {
    const a = ((i * top) / n) ** 2,
      b = (((i + 1) * top) / n) ** 2;
    const mid = w(Math.sqrt((a + b) / 2) / ell, h, l) ** 2;
    const next = w(((i + 1) * top) / n / ell, h, l) ** 2;
    hi += ((b - a) * (next + y)) / 2;
    lo += (b - a) * mid;
    y = next;
  }
  return { lo: c * lo * (1 - 1e-9), hi: c * (hi + (4 * top + 2) * Math.exp(-2 * top)) * (1 + 1e-9) };
}

export function bounds(box: GapBox, r = radius, track = support, n = 4096) {
  const { low, high } = corners(box);
  const { h, t, er, d } = high;
  const margin = r - track;
  if (!(margin > 0 && track > 0 && Number.isFinite(r))) throw Error("감지 원판이 자국보다 커야 합니다.");
  const front = !box.d;
  const left = front ? { t, er: low.er, d: 0 } : { t: low.t, er: low.er, d };
  const right = front ? { t: low.t, er, d: 0 } : { t, er, d: low.d };
  // Exterior k-mode contains a term times 1/er. In the large-w corner
  // that term is <=1/(1+er*tanh(k*d)/tanh(k*t)) of its total denominator
  // for d>=t, hence <=1/(1+er). The mirrored corner has the same bound.
  const inv = front ? 0 : 1 / (1 + low.er * Math.min(1, low.d / t));
  const ratio = er / low.er;
  const jl = integral(h, right, n).lo / (1 + inv * (ratio - 1)) ** 2;
  const ju = integral(low.h, left, n).hi / (1 - inv * (1 - 1 / ratio)) ** 2;
  const wlo = front ? low.t / (low.t + er * h) : low.d / (low.d + t / low.er + h);
  const den = front ? 1 + (low.er * low.h) / t : 1 + (low.h + low.t / er) / d;
  // Componentwise upper bounds on D2/D0 and -D4/D0 in w^-1(k).
  const a = front
    ? ((h * h) / 2 + er * (h ** 3 / (6 * low.t) + (t * h) / 3)) / den
    : ((t * t + h * h) / 2 +
        er * t * h +
        ((t ** 3 / 6 + (t * h * h) / 2) / low.er + h ** 3 / 6 + (t * t * h) / 2) / low.d +
        (d * (h + t / low.er)) / 3) /
      den;
  const b = front ? (er * h * t ** 3) / (45 * den) : (d ** 3 * (h + t / low.er)) / (45 * den);
  const u = (4 * a) / margin ** 2,
    v = (32 * (a * a + b)) / margin ** 4;
  const eta = Math.min(u / Math.E, (4 * v) / Math.E ** 2);
  const peak = Math.min(1 / Math.E, (4 * u) / Math.E ** 2, (27 * v) / Math.E ** 3);
  const correction = eta < 1 ? 1 + eta * peak * (r / (margin * (1 - eta))) ** 2 : Infinity;
  return { jl, ju, eta, correction, wlo, length: h + t / low.er + d };
}

export type Coeff = ReturnType<typeof bounds>;
export type Observation = { mg: number; error: number; background: number };
export function interval({ mg, error, background }: Observation) {
  if (![mg, error, background].every(Number.isFinite) || error < 0 || background < 0 || mg + error + background < 0)
    throw Error("힘의 차와 배경 상한이 양립하지 않습니다.");
  // mg = post minus pre. Bound the unknown cross term in the square
  // of a field, rather than subtracting a putative blank force twice.
  const low = Math.max(0, Math.sqrt(Math.max(0, mg - error + background)) - Math.sqrt(background)) ** 2;
  const high = (Math.sqrt(Math.max(0, mg + error + background)) + Math.sqrt(background)) ** 2;
  return { low, high };
}

export function judge(near: Observation, far: Observation, N: Coeff, F: Coeff, qBound?: number) {
  if (qBound != null && (!Number.isFinite(qBound) || qBound < 0)) throw Error("포착 전하의 상한을 확인하세요.");
  const a = interval(near),
    b = interval(far);
  const ratio = (F.correction * N.ju) / F.jl;
  const residual = Number.isFinite(ratio) ? a.low - ratio * b.high : -Infinity;
  const difference = Math.sqrt((2 * scale * Math.max(0, residual)) / (F.correction * N.ju));
  const floor = Math.sqrt((scale * a.low) / N.ju);
  const signed = qBound == null || N.eta >= 1 ? null : Math.max(0, ((1 - N.eta) * floor - qBound / N.wlo) / 2);
  const maxQ = (1 - N.eta) * N.wlo * floor;
  return {
    a,
    b,
    ratio,
    residual,
    difference,
    floor,
    signed,
    maxQ,
    mixed: residual > 0 || !!signed,
    byForce: residual > 0,
    byCharge: !!signed,
  };
}
export const inferredQ = (plus: number, minus: number, v: number, ell: number) =>
  ((plus - minus) * gravity * 1000 * ell) / (2 * v);
export const z = (x: number, k = 2) =>
  Number.isFinite(x) ? (Math.abs(x) < 0.5 * 10 ** -k ? 0 : x).toFixed(k).replace("-", "−") : "—";
export const small = (x: number, digits = 3) =>
  !Number.isFinite(x)
    ? "—"
    : x !== 0 && Math.abs(x) < 10 ** -digits
      ? x.toExponential(2).replace("-", "−")
      : z(x, digits);
