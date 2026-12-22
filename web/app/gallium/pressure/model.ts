export const recommendation = 220;

export function reading(n: number, digits = 2) {
  if (n === 0) return "0";
  const abs = Math.abs(n);
  if (abs < Math.pow(10, -digits)) return n.toExponential(2).replace("e-", "e−");
  return n.toFixed(digits);
}

export function fluxMicroLumens(energyNJ: number, rate: number, percent: number) {
  return (0.683 * energyNJ * rate * percent) / 100;
}

type Geometry = { radius: number; thickness: number; gap: number; tension: number; air: number };
export const airNames = ["공통 내부 공간 · 압력 일정", "틈만 밀폐", "등가 높이 10 mm", "등가 높이 30 mm"];
export function reservoir(row: Geometry) {
  return row.air === 0 ? 0 : row.air < 1 ? 1 : row.air === 10 ? 2 : 3;
}
export function description(r: Geometry) {
  return [r.radius * 2 + " mm", r.thickness + " µm", r.tension + " N/m", r.gap + " µm"].join(" · ");
}
export function planKey(d: Geometry, air = reservoir(d)) {
  const i = [3.5, 4, 4.5, 5, 5.5].indexOf(d.radius);
  const j = [12.5, 25, 50].indexOf(d.thickness);
  const k = [25, 50, 75, 100].indexOf(d.gap);
  const l = [1, 2, 5, 10].indexOf(d.tension);
  if ([i, j, k, l, air].some((n) => n < 0) || air > 3) throw RangeError("Unknown geometry");
  return (((i * 3 + j) * 4 + k) * 4 + l) * 4 + air;
}
export function mechanicalChecks(row: {
  contact: number;
  force: number;
  tension_min: number;
  slope: number;
  remaining: number;
}) {
  return [
    [row.contact >= 2, "접촉 면적 2 mm² 이상"],
    [row.force >= 1, "유리가 받은 힘 1 mN 이상"],
    [row.tension_min > 0.2, "최소 장력 0.2 N/m 초과"],
    [row.slope < 0.12, "기울기 0.12 미만"],
    [row.remaining > -0.15, "계산상 겹침 0.15 µm 미만"],
  ] as const;
}
export function firstMaximum<T>(series: T[], measure: (v: T) => number) {
  return series.reduce((a, b) => (measure(a) >= measure(b) ? a : b));
}
