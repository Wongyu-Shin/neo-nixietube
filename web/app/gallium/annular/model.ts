import grid from "../annular-audit.json";
import coarse from "../annular.json";
export { coarse };
import pair from "../annular-pair.json";
export const { rows, count } = grid;
export const { base, cases, readings, radii, gamma, gas } = pair;
export const boards: Record<string, string> = {
  nominal: "공칭 · 두 격자 합침",
  verify: "공칭 · 세밀한 격자만",
  small: "두 경계 −0.05 mm",
  large: "두 경계 +0.05 mm",
  narrow: "틈 0.15 mm",
  wide: "틈 0.25 mm",
  thin: "층 간격 0.7 mm · εᵣ 3.8",
  thick: "층 간격 0.9 mm · εᵣ 4.8",
  all: "모든 변형에 계수 하나",
};
export const labels = ["중앙 R", "고리 Q", "옆면 S"];
export const defaults = {
  refined: true,
  board: "nominal",
  dx: 0.25,
  wide: true,
  q: 40,
  prior: 0.12,
  old: 1,
  bias: 1,
  cal: 0.5,
  noise: 10,
};
export type Setting = typeof defaults;
export const row = (s: Setting) => {
  const v = (s.refined ? rows : coarse.rows).find(
    (t) => t.board === s.board && t.dx === s.dx && t.wide === s.wide,
  );
  if (!v) throw new RangeError("기판과 가로 이동 범위를 선택하세요.");
  return v;
};
export function separate(s: Setting, fixed?: number) {
  if (fixed !== undefined && (!Number.isFinite(fixed) || fixed < 0))
    throw new RangeError("계수를 확인하세요.");
  const b = row(s),
    g = s.cal * 0.01;
  if (![s.prior, s.q, s.noise, s.bias, s.old, g].every((x) => Number.isFinite(x) && x >= 0) || g >= 1)
    throw new RangeError("오차 범위를 확인하세요.");
  const error = b.memory.map(
    (prev, i) =>
      (prev * s.old + b.approach[i] * s.prior + b.offset[i] * 0.001 * s.bias) * (1 + g) + s.noise * 0.001,
  );
  // Shared drop state for R and Q. Opposite channel gain errors give the worst slope.
  const disk = b.diskJoint.map(([x, y]) => [x * (1 - g), y * (1 + g)]);
  const ring = b.ringJoint.map(([x, y]) => [x * (1 + g), y * (1 - g)]);
  const bound = (k: number) => {
    const lo = Math.min(...disk.map(([x, y]) => x - k * y)),
      hi = Math.min(...ring.map(([x, y]) => k * y - x));
    return { lo, hi };
  };
  let a = 0,
    z = 2;
  for (let i = 0; i < 56; i++) {
    const k = (a + z) / 2,
      { lo, hi } = bound(k);
    if (lo > hi) a = k;
    else z = k;
  }
  const k = fixed ?? (a + z) / 2,
    { lo, hi } = bound(k);
  const slope = Math.min(lo, hi) / (1 + k);
  const err = (error[0] + k * error[1]) / (1 + k);
  const gap = s.q * slope - err;
  const pass = gap > 0;
  const minQ = slope > 0 ? err / slope : null;
  return { disk, ring, error, err, k, slope, gap, pass, minQ };
}
export const fine = readings.filter((t) => t.flip);
export const comparison = (i: number, noise: number) => {
  const t = fine[i];
  if (!t || !Number.isFinite(noise) || noise < 0) throw new RangeError("높이와 오차 한도를 확인하세요.");
  const m = Math.max(...t.delta.map(Math.abs));
  return { t, largest: m, channel: t.delta.findIndex((x) => Math.abs(x) === m), pass: m > 2 * noise };
};
export const variants = ["0.07 mm · 국소 3단계", "0.05 mm · 국소 4단계", "0.07 mm · 방출 구역 2배"];
export function loop(variant: number, sign: number, all: boolean, index: number) {
  if (!(index in gamma) || !(variant in variants)) throw new RangeError("격자와 방출 확률을 선택하세요.");
  const group = gas.filter(
    (t) =>
      t.q === 40 * sign &&
      (variant === 1 ? t.levels === 4 : variant === 2 ? t.sub === 2 : t.levels === 3 && t.sub === 1),
  );
  if (group.length !== 2) throw new RangeError("방울 전하 부호를 확인하세요.");
  return group.map((t) => {
    const v = t.variants[Number(all)],
      g = gamma[index];
    return {
      side: t.side,
      axis: t.axis,
      ratio: v.rho * g,
      low: v.lo * g,
      high: v.hi * g,
      p: v.alive[index],
      cut: 1 / v.rho,
    };
  });
}
