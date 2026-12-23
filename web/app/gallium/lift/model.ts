import sweep from "../meridian.json";
import surface from "../meridian-floor.json";

export const { rows, pressures, charges, heights, prints, gamma, matrices } = sweep;
export const { items } = surface;
export const options: Record<string, string> = { bare: "차폐만", all: "가까운 전극", pair: "옆면 두 띠" };
export const chips: Record<string, string> = { ...options, back: "먼 기판" };
export const scenarios: Record<string, string> = {
  patch: "자국만",
  core: "자국과 빈 중심",
  outer: "자국과 바깥쪽",
  quarter: "주변은 ¼배",
  half: "주변은 ½배",
  floor: "바닥 전체 동일",
  extra: "주변은 1.5배",
  double: "주변은 2배",
};
export const axes = {
  charge: { unit: "pC", values: charges, standard: 40, key: "q", title: "총전하의 크기" },
  pressure: { unit: "Torr", values: pressures, standard: 20, key: "p", title: "네온 압력" },
  lift: { unit: "mm", values: heights, standard: 2, key: "d", title: "방울 중심 높이" },
} as const;
export type Axis = keyof typeof axes;
export type Trial = (typeof rows)[number];
export const conditions = Object.keys(options);
export function scan(name: string, sign: number, axis: Axis) {
  const property = axes[axis];
  const set = rows.filter(
    (t) => t.name === name && Math.sign(t.q) === sign && (t.family === axis || t.family === "main"),
  );
  return property.values.map((v) => {
    const r = set.find((t) => Math.abs(t[property.key]) === v);
    if (!r) throw Error("계산한 조건을 확인하세요.");
    return r;
  });
}
export function variant(name: string, sign: number, disk: number, inner: number) {
  const key = disk === 1.56 && inner === 0 ? "main" : "patch";
  const r = rows.find(
    (t) => t.name === name && t.q === 40 * sign && t.family === key && t.inner === inner && t.disk === disk,
  );
  if (!r) throw Error("자국의 안팎 반지름을 확인하세요.");
  return r;
}
export const print = (name: string, ring: boolean, version = "main") => {
  const item = items.find((t) => t.name === name && t.inner === (ring ? 1.4 : 0) && t.variant === version);
  if (!item) throw RangeError("계산된 유리 조건을 선택하세요.");
  return item;
};
export function feedback(name: string, ring: boolean, key: string, k: number, variant = "main") {
  const item = print(name, ring, variant);
  const v = item.rows.find((a) => a.case === key),
    g = gamma[k];
  if (!v || !g) throw RangeError("계산된 방출 조건을 선택하세요.");
  return { ...v, ratio: g * v.rho, low: g * v.lo, high: g * v.hi, cutoff: 1 / v.rho, six: v.alive[k] };
}
export const average = (a: number[]) => a.reduce((t, x) => t + x, 0) / a.length;
export function families(t: Trial, k: number, site = -1) {
  const m = matrices.find((z) => z.i === t.i);
  if (!m || !(k in gamma) || !Number.isInteger(site) || site < -1 || site >= m.a.length)
    throw RangeError("그룹을 확인하세요.");
  const prob = m.survival[k];
  const get = (v: number[]) => (site === -1 ? average(v) : v[site]);
  const start = m.a.map((_, i) => (site === -1 ? 1 / m.a.length : Number(i === site)));
  let v = start;
  const levels = Array.from({ length: 6 }, (_, n) => {
    const q = m.a.map((_, j) => v.reduce((w, x, i) => w + x * m.a[i][j] * gamma[k], 0));
    v = q;
    return { alive: get(prob.map((r) => r[n])), expected: q.reduce((u, x) => u + x, 0) };
  });
  return { levels, first: get(m.light), landings: m.a.map((_, j) => get(m.a.map((r) => r[j]))), matrix: m.a };
}
// Physical coordinates of a launch interval. The arc is indexed by height
// because the area of a spherical zone is proportional to its height.
export function band(t: Trial, site: number) {
  if (!Number.isInteger(site) || site < 0 || site >= t.rings) throw RangeError("구역 번호");
  const bound = (u: number) =>
    t.q > 0 ? Math.sqrt(t.inner ** 2 + u * (t.disk ** 2 - t.inner ** 2)) : t.d + 0.98 * (2 * u - 1);
  return [bound(site / t.rings), bound((site + 1) / t.rings)];
}
