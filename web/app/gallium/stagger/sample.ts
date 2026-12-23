import { readPair, type Point } from "../core/capture";
export const sampling = { end: 600, gap: 5, ca: 47, cb: 47, ra: 1, rb: 1 };
export const budget = {
  lsb: 31.25,
  curvature: 2000,
  aperture: 1.163,
  add: 15,
  input: 5,
  cap: 70,
  leak: 0.02,
  tol: 0.1,
  extra: 0.1,
};
export type Setup = typeof sampling;
export type Budget = typeof budget;
export function decode(raw: string, p: Setup = sampling) {
  if (
    !Object.values(p).every((q) => Number.isFinite(q) && q > 0) ||
    p.end > 120000 ||
    p.gap > 20 ||
    Math.max(p.ca, p.cb) > 1000 ||
    Math.min(p.ra, p.rb) < 0.01 ||
    Math.max(p.ra, p.rb) > 100
  )
    throw Error("시각과 저항·용량을 확인하세요.");
  const channels = readPair(raw, "A", "B");
  function parse(points: Point[], cf: number, r: number, ch: string) {
    const zero = points.filter((a) => a.t <= -0.005);
    if (zero.length < 5 || points.at(-1)!.t < p.end / 1000)
      throw Error(ch + "의 출발 5 ms 전까지 정지 표본 5개 이상과 도착까지의 기록이 필요합니다.");
    const mean = zero.reduce((s, x) => s + x.v, 0) / zero.length;
    const peak = zero.reduce((m, x) => Math.max(m, Math.abs(x.v - mean)), 0);
    const spread = zero.reduce((a, v) => [Math.min(a[0], v.v), Math.max(a[1], v.v)], [Infinity, -Infinity]);
    let area = 0,
      maxGap = 0,
      last = zero.at(-1)!,
      z = mean - last.v;
    const first = last.t;
    const curve = [[first, cf * z]];
    let stop = zero.length - 1;
    for (let j = zero.length; j < points.length; j++) {
      stop = j;
      if (points[j].t >= p.end / 1000) break;
    }
    // Integrate the very last fraction of an interval using linear v(t).
    for (let i = zero.length; i <= stop; i++) {
      const row = points[i],
        h = row.t - last.t;
      maxGap = Math.max(maxGap, h * 1000);
      if (maxGap > p.gap + 1e-8)
        throw Error(ch + "의 표본 사이가 " + maxGap.toFixed(2) + " ms까지 벌어집니다.");
      const end = Math.min(row.t, p.end / 1000);
      const current = mean - (last.v + ((row.v - last.v) * (end - last.t)) / h);
      area += ((end - last.t) * (z + current)) / 2;
      z = current;
      curve.push([end, cf * z + (1000 / r) * area]);
      if (row.t >= p.end / 1000) break;
      last = row;
    }
    const capacitive = cf * z,
      resistive = (1000 / r) * area;
    const y = capacitive + resistive;
    if (!Number.isFinite(y) || Math.abs(y) > 1e5) throw Error("판독 범위를 벗어났습니다.");
    return {
      cf,
      r,
      mean,
      peak,
      spread: spread[1] - spread[0],
      duration: p.end / 1000 - first,
      maxGap,
      capacitive,
      resistive,
      y,
      curve,
      samples: points.slice(0, stop + 1),
    };
  }
  const a = parse(channels[0], p.ca, p.ra, "A"),
    b = parse(channels[1], p.cb, p.rb, "B");
  return { a, b, y: [a.y, b.y] };
}
type Output = ReturnType<typeof decode>["a"];
export function errorBound(r: Output, b: Budget = budget) {
  if (
    !Object.values(b).every((x) => Number.isFinite(x) && x >= 0) ||
    b.tol > 100 ||
    b.aperture > 100 ||
    Math.max(...Object.values(b)) > 1e9
  )
    throw Error("오차는 0 이상, 상대 오차는 100% 이하여야 합니다.");
  const G = 1000 / r.r;
  const h = r.maxGap / 1000,
    t = b.aperture / 1000,
    T = r.duration;
  // Two independent offsets, a flat pre-roll and centred rectangular aperture.
  const voltage = 2 * (b.lsb + b.add) * 1e-6 + b.curvature * ((h * h) / 8 + (t * t) / 24);
  const tol = b.tol / 100;
  const measurement = (r.cf + G * T) * voltage * (1 + tol);
  const coefficients = (Math.abs(r.capacitive) + Math.abs(r.resistive)) * tol;
  const virtual = (b.cap + (1 + tol) * (r.cf + G * T)) * b.input * 1e-6;
  const leakage = b.leak * T;
  const total = measurement + coefficients + virtual + leakage + b.extra;
  // A centred, translation-invariant box average inherits the same curvature bound.
  // Secant slopes of three samples give a *necessary*, never sufficient, check.
  const eta = (b.lsb + b.add) * 1e-6;
  if (r.spread > 2 * eta + 1e-12)
    throw Error("정지 구간의 최대·최소 차이가 한 표본 오차의 두 배를 넘습니다.");
  if (t > 0.01) throw Error("노출 폭이 정지 기준과 출발을 분리할 수 없을 만큼 깁니다.");
  let needed = 0;
  for (let i = 2; i < r.samples.length; i++) {
    const u = r.samples[i - 2],
      v = r.samples[i - 1],
      w = r.samples[i];
    const l = v.t - u.t,
      h = w.t - v.t;
    const d = Math.abs((w.v - v.v) * l - (v.v - u.v) * h);
    const lower = ((d / (l + h) - 2 * eta) * 2) / (l * h);
    needed = Math.max(needed, lower);
  }
  if (!Number.isFinite(needed) || !Number.isFinite(total))
    throw Error("표본 간격과 보정 계수 범위를 확인하세요.");
  return {
    voltage,
    measurement,
    coefficients,
    virtual,
    leakage,
    total,
    needed,
    consistent: b.curvature + 1e-6 >= needed,
  };
}
