import data from "../edge.json";
import { conditions, history } from "../board/model";
export const { axes, radii, sets, physics, metal, plane, spans, twins, clock, bends, errors } = data;
export const labels: Record<string, string> = {
  near: "틈 0~3 · 막 3 nm",
  skin: "틈 0~3 · 막 2~4 nm",
  wide: "틈 0~10 · 막 3 nm",
  far: "틈 0~20 · 막 3 nm",
};
export const cells = radii.length - 1;
export const words = 2 * axes.length * cells;
export const samples = clock.filter((z) => z.age === 0).map((z) => z.exposure);
export type Spot = { q: number; u: number };
export type Band = { lo: number; hi: number; count: number; clipped: boolean };
export type Frame = Spot & { age: number };
export function decode(buff: ArrayBuffer) {
  if (buff.byteLength !== words * 4) throw RangeError("광학 표의 크기가 다릅니다.");
  const a = new DataView(buff);
  const d = Int32Array.from({ length: words }, (_, j) => a.getInt32(4 * j, true));
  for (let k = 0; k < d.length; k += 2 * cells)
    for (let i = k; i < k + cells; i++) {
      if (d[i] > d[i + cells] || Math.abs(d[i]) > 2e6 || Math.abs(d[i + cells]) > 2e6)
        throw RangeError("편광 구간이 손상되었습니다.");
    }
  return d;
}
export function stokes(a: number[]) {
  if (a.length !== 4 || a.some((v) => !Number.isFinite(v) || v < 0) || !(a[0] + a[2] > 0 && a[1] + a[3] > 0))
    throw RangeError(
      "보정한 네 광량을 양수 또는 0으로 입력하세요. 마주 보는 두 채널의 합은 양수여야 합니다.",
    );
  return { q: (a[0] - a[2]) / (a[0] + a[2]), u: (a[1] - a[3]) / (a[1] + a[3]) };
}
export function analyzers(s: Spot) {
  return [1 + s.q, 1 + s.u, 1 - s.q, 1 - s.u].map((x) => Math.round(x * 500000));
}
// Each exposure is an intensity-weighted mixture over the entire shutter.
// Min and max over swept cells are necessary in every projection. A point
// reconstructed from the two time averages need not lie on a static curve.
export function estimate(d: Int32Array, { q, u }: Spot, error: number, blur = 0): Band | null {
  if (d.length !== words || ![q, u, error, blur].every(Number.isFinite) || error < 0 || blur < 0)
    throw RangeError("편광 표 또는 입력 범위가 올바르지 않습니다.");
  return envelope(
    d,
    axes.map(([x, y]) => (x * q + y * u) * 100),
    error,
    blur,
  );
}
export function envelope(d: Int32Array, line: number[], error: number, blur: number): Band | null {
  if (
    !line.length ||
    d.length !== 2 * cells * line.length ||
    !line.every(Number.isFinite) ||
    ![error, blur].every((v) => Number.isFinite(v) && v >= 0)
  )
    throw RangeError("투영값과 표가 일치하지 않습니다.");
  const extend = Math.ceil(blur / (radii[1] - radii[0]));
  let lo = Infinity,
    hi = -Infinity,
    count = 0;
  outer: for (let i = 0; i < cells; i++) {
    const a = Math.max(0, i - extend),
      b = Math.min(cells - 1, i + extend);
    for (let k = 0; k < line.length; k++) {
      const p = k * 2 * cells;
      let min = d[p + a],
        max = d[p + cells + a];
      for (let j = a + 1; j <= b; j++) {
        min = Math.min(min, d[p + j]);
        max = Math.max(max, d[p + cells + j]);
      }
      if (line[k] + error * 1e6 < min - 1e-6 || line[k] - error * 1e6 > max + 1e-6) continue outer;
    }
    count++;
    lo = Math.min(lo, radii[i]);
    hi = Math.max(hi, radii[i + 1]);
  }
  return count ? { lo, hi, count, clipped: lo - blur <= radii[0] || hi + blur >= radii[cells] } : null;
}
export function both(a: Band | null, b: Band | null) {
  if (!a || !b || a.clipped || b.clipped) return null;
  return {
    lo: (a.lo + b.lo) / 2,
    hi: (a.hi + b.hi) / 2,
    minCenter: (a.lo - b.hi) / 2,
    maxCenter: (a.hi - b.lo) / 2,
  };
}
export function schedule(
  d: Int32Array,
  error: number,
  exposure: number,
  speed: number,
  input: Frame[],
  lag = 0,
  project = estimate,
) {
  if (
    ![exposure, speed, lag].every((x) => Number.isFinite(x) && x >= 0) ||
    input.length < 2 ||
    input[0].age !== 0 ||
    input.length > 301
  )
    throw RangeError("첫 점은 현재이며 이전 기록이 한 점 이상 필요합니다.");
  const frames = input.map((z, j) => {
    if (!Number.isFinite(z.age) || (j && z.age <= input[j - 1].age))
      throw RangeError("시간은 현재부터 과거 순으로 늘어나야 합니다.");
    const band = project(d, z, error, (exposure * speed) / 2000);
    if (!band || band.clipped)
      throw RangeError(z.age + " µs에서 일치하는 구간이 없거나 계산한 반지름을 벗어납니다.");
    return { ...z, ...band };
  });
  const ref = frames[0];
  // First tighten each interval with adjacent bounds, then propagate the
  // later observations back to the present. Only one-way recession allowed.
  for (let j = 1; j < frames.length; j++) {
    const b = frames[j],
      a = frames[j - 1];
    b.lo = Math.max(b.lo, a.lo);
    b.hi = Math.min(b.hi, a.hi + (speed * (b.age - a.age)) / 1000);
  }
  for (let j = frames.length - 1; j > 0; j--) {
    const b = frames[j],
      a = frames[j - 1];
    a.lo = Math.max(a.lo, b.lo - (speed * (b.age - a.age)) / 1000);
    a.hi = Math.min(a.hi, b.hi);
  }
  if (frames.some((z) => z.lo > z.hi))
    throw RangeError("허용한 속도와 단조 후퇴 조건으로 이어지지 않는 구간입니다.");
  const profile = frames.slice(1).map((z) => ({ age: z.age, travel: Math.max(0, z.lo - ref.hi) }));
  const family = conditions(20);
  const compare = history(family, profile, 0, 100, lag, 0.25, 3);
  const subset = family.filter(
    (z) =>
      z.thickness === 0.17 &&
      1000 * z.r0 >= ref.lo &&
      1000 * z.r0 <= ref.hi &&
      1000 * z.old >= frames[frames.length - 1].lo,
  );
  const local = subset.length ? history(subset, profile, 0, 100, lag, 0.25, 3) : null;
  return { frames, profile, compare, local };
}
export function photons(error: number, exposure: number, efficiency = 0.4) {
  if (![error, exposure, efficiency].every((x) => Number.isFinite(x) && x > 0) || efficiency > 1)
    throw RangeError("광량");
  const electrons = (3 / error) ** 2;
  const microwatt =
    ((2 * electrons * 6.62607015e-34 * 299792458) / (633e-9 * efficiency * exposure * 1e-6)) * 1e6;
  return { electrons, microwatt };
}
