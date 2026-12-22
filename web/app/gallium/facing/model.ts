import { table, models, maps, trace } from "../facing.json";
export { table, models, maps, trace };
export type Row = (typeof table)[number];
export type Mode = keyof typeof maps;
export type Trace = keyof typeof trace;
export function fixed(x: number, n = 2) {
  return x.toFixed(n).replace("-", "−");
}
export const group = (tag: string, key = "base") => table.filter((t) => t.tag === tag && t.case === key);
export function entry(tag: string, key = "base", q = 70, r = 1, p = 20) {
  const a = group(tag, key).find((t) => Math.abs(t.lower + q) < 1e-5 && t.ratio === r && t.pressure === p);
  if (!a) throw RangeError([tag, key, q, r, p].join(" / "));
  return a;
}
export function interval(t: Row, g = 0.03) {
  return t.low === null || t.high === null ? "—" : fixed(t.low * g, 3) + " ~ " + fixed(t.high * g, 3);
}
export function redraw(t: Row, key: Mode) {
  const m = maps[key],
    v = m.vm[0] * t.lower + m.vm[1] * t.upper;
  const potential = m.a[0].map((a, k) => a.map((x, i) => (x * t.lower + m.a[1][k][i] * t.upper) / 1e4 - v));
  return { potential, dc: v, mask: m.mask, x: m.x, h: m.step };
}
export function tint(v: number, full = 270) {
  const m = Math.min(1, Math.abs(v) / full) ** 0.78;
  return [21, 32, 40].map((a, i) =>
    Math.round(a * (1 - m) + m * (v < 0 ? [72, 186, 235] : [254, 156, 82])[i]),
  );
}
export function next(groups: number[], matrix: number[][], gamma: number) {
  return groups.map((_, j) => groups.reduce((z, a, i) => z + matrix[i][j] * a * gamma, 0));
}
export function perGeneration(key: Trace, gamma: number) {
  const { groups, matrix } = trace[key];
  return groups.map((v, i) => {
    const a = v.map((s) => s * gamma ** i);
    const b = next(a, matrix, gamma);
    const sum = a.reduce((y, z) => y + z, 0);
    return { a, sum, rate: sum > 0 ? b.reduce((y, z) => y + z, 0) / sum : 0 };
  });
}
export const thickness = [150, 250, 400, 600, 800, 1000, 1500, 2000];
export const pane = (v: number) => "pane" + v;
export const pressures = [8, 12, 16, 20, 25, 30, 40, 60];
export const charges = [45, 50, 55, 60, 65, 70];
