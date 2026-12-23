import season from "../orbit-season.json";
import oil from "../orbit-oil.json";
import margin from "../orbit-oil-margin.json";
export const { temperatures, grid, summary, check } = season;
export const { heat, result } = oil;
export const { angles, curves } = margin;
export const grades = { 0: "순수 글리세롤", 1: "1,000 cSt", 10: "10,000 cSt" };
export type Grade = keyof typeof grades;
export type Row = (typeof summary)[number];
export function table(grade: Grade, auto: boolean) {
  return summary.filter((r) => r.oil === grade && r.adaptive === auto);
}
export function counts(row: Row) {
  return [row.T18, row.T20, row.T22, row.T24, row.T26, row.T28, row.T30];
}
export function plan(speed: number, adaptive: boolean) {
  if (!Number.isFinite(speed) || speed <= 0) throw new RangeError("침강 속도를 확인하세요.");
  const x = adaptive ? Math.min(12, Math.max(6, speed / 0.9)) : 8;
  const radius = Math.min(6, x - 1, 17 - x);
  return { x, radius, rpm: ((speed / x) * 30) / Math.PI };
}
export function gradeAt(grade: Grade, celsius: number) {
  const t = celsius;
  if (!Number.isFinite(t) || t < 18 || t > 30) throw new RangeError("18~30°C에서 비교합니다.");
  if (grade === 0) return { rho: 1277 - 0.654 * t, mu: 12.1 * Math.exp(((-1233 + t) * t) / (9900 + 70 * t)) };
  const high = grade === 10;
  const vol = 1 + (high ? 0.00094 : 0.022 / 25) * (t - 25);
  const rho = (high ? 975 : 970) / vol;
  const v = high ? [17500, 10000, 6370] : [1720, 1000, 633];
  const i = t < 25 ? 0 : 1,
    k = t / 25 - i;
  return { rho, mu: rho * Math.exp(Math.log(v[i]) * (1 - k) + Math.log(v[i + 1]) * k) * 1e-6 };
}
export function centerSpeed(grade: Grade, d: number, temperature: number, mobile: boolean) {
  const { rho, mu } = gradeAt(grade, temperature);
  const sample = grid.filter((r) => r.free === mobile && (grade === 10 ? r.d >= 3.5 : r.d <= 2.5));
  if (!Number.isFinite(d) || d < sample[0].d || d > sample[sample.length - 1].d)
    throw new RangeError("벽 보정표의 지름을 벗어났습니다.");
  const i = Math.max(
    1,
    sample.findIndex((p) => p.d >= d),
  );
  const a = sample[i - 1],
    b = sample[i];
  const ratio = a.factor + ((b.factor - a.factor) * (d - a.d)) / (b.d - a.d);
  return (d * d * (6280 - rho) * 9806.65e-6 * ratio) / (18 * mu);
}
export const audit = check
  .filter((x) => !x.mobile)
  .map((a) => {
    const b = check.find((q) => q.oil === a.oil && q.adaptive === a.adaptive && q.d === a.d && q.mobile)!;
    const sample = table(a.oil as Grade, a.adaptive).find((q) => q.d === a.d)!;
    return { ...sample, solid: a.ok, fluid: b.ok, ok: a.ok + b.ok, total: a.n + b.n, leave: a.left + b.left };
  });
