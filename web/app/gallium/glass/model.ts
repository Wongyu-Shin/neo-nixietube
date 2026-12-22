export type Material = {
  rho: number;
  area: number;
  release: number;
  opposite: number;
  age: number;
  life: number;
  gain: number;
};
export const start: Material = {
  rho: 20,
  area: 10,
  release: 1,
  opposite: 0,
  age: 1,
  life: 1 / Math.log(10),
  gain: 1,
};
export const trials: Record<string, Partial<Material>> = {
  slow: {},
  weak: { rho: 2, age: 0 },
  film: { release: 0.1, age: 0 },
  mixed: { opposite: 0.45, age: 0 },
  hidden: { gain: 0.1, age: 0 },
};
export function current(v: Material, t = v.age) {
  const { rho, area, release, opposite, life, gain } = v;
  if (
    ![rho, area, release, opposite, life, gain, t].every(Number.isFinite) ||
    rho < 0 ||
    area <= 0 ||
    life <= 0 ||
    t < 0 ||
    [release, opposite, gain].some((x) => x < 0 || x > 1)
  )
    throw Error("물리 범위를 벗어났습니다.");
  const created = rho * area * release,
    net = created * (1 - 2 * opposite),
    survived = net * Math.exp(-t / life);
  return { created, net, survived, read: survived * gain };
}
export const stress = [0, 0.01, 0.05, 0.1, 0.5, 1, 5, 10];
// Require a non-negative lower bound on each independently determined factor.
export function upper(e: number, a: number, k: number, t: number, life: number) {
  if (![a, k, e, t, life].every(Number.isFinite) || e < 0 || a < 0 || k < 0 || k > 1 || t < 0 || life < 0)
    throw Error("범위를 확인하세요.");
  if (!a || !k || (!life && t)) return null;
  const z = (e / (a * k)) * Math.exp(t ? t / life : 0);
  return Number.isFinite(z) ? z : null;
}
