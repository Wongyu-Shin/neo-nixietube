import trial from "../rings-clock.json";

export const choices = { fast: "빠른 판독 · 0.05 mm", thin: "기본 · 0.10 mm", cover: "비교 · 0.17 mm" };
export const cases: Record<string, string> = {
  slow: "5 mm/s 한 속도",
  one: "20 mm/s 한 속도",
  two: "5와 20 mm/s",
  three: "5, 20, 50 mm/s",
  late: "세 속도 · 2.85 mm 이후만",
  noisy: "세 속도 · 큰 오차",
  short: "강하게 생겨 0.1 ms 만에 급감",
  weak: "처음부터 작고 천천히 소실",
  none: "유리 전하 없음",
  mismatch: "빠른 시험에서 처음 전하가 두 배",
};
export function apparatus(mask: string) {
  const item = trial.experiments.find((z) => z.mask === mask);
  if (!item) throw RangeError("mask");
  return item;
}
export function envelope(mask: string, name: string) {
  const item = apparatus(mask).examples.find((t) => t.name === name);
  if (!item) throw RangeError("duration");
  return item;
}
// During one time constant, 1 mm/s * 1 ms is 1 µm. At each plate spacing,
// interpolate the integral of exp(-age/tau), never the inferred charge.
export function response(mask: string, speed: number, tau: number, density: number) {
  const m = apparatus(mask),
    dist = speed * tau;
  const g = m.travel_um;
  if (!(speed > 0 && tau > 0 && dist >= g[0] && dist <= g[g.length - 1] && Number.isFinite(density)))
    throw RangeError("travel");
  const j = Math.max(
    1,
    g.findIndex((x) => x >= dist),
  );
  const t = Math.log(dist / g[j - 1]) / Math.log(g[j] / g[j - 1]);
  return m.age.map((r) => {
    const signal = density * Math.exp(Math.log(r.weight[j - 1]) * (1 - t) + Math.log(r.weight[j]) * t);
    return {
      gap: r.gap,
      avg: r.mean / speed,
      q: r.percentiles.map((x) => x / speed),
      area: r.area,
      signal,
      apparent: signal / r.area,
    };
  });
}
