import gas from "../comb-gas.json";

export type Beam = (typeof gas.index)[number];
export const digits = Array.from({ length: 10 }, (_, d) => d);
export const byKey = new Map(gas.index.map((r) => [r.key, r]));
export function run(key: string): Beam {
  const x = byKey.get(key);
  if (!x) throw new Error("Missing trajectory data " + key);
  return x;
}
export const crosses = digits.map((d) => run("cross-" + d));
export const projections = gas.angles.filter((r) => r.study === "cross");
export const pct = (x: number, digits = 1) => (x * 100).toFixed(digits) + "%";
export const fmt = (x: number, digits = 2) => x.toFixed(digits);
export function radiance(cd: number, transmission = 0.75, readMicroseconds = 18) {
  return (cd * transmission * readMicroseconds) / 20;
}
export function address(digit: number) {
  if (!Number.isInteger(digit) || digit < 0 || digit > 9) throw Error("digit");
  return { row: Math.floor(digit / 5), column: digit % 5, x: ((digit % 5) - 2) * 9.6, y: digit < 5 ? -8.6 : 8.6 };
}
export function measured(v: { match: number; covered: number; spill: number }) {
  return v.match >= 0.9 && v.covered >= 0.95 && v.spill <= 0.01;
}
export function range(a: number[], digits = 2) {
  return fmt(Math.min(...a), digits) + "~" + fmt(Math.max(...a), digits);
}
export function pointing(d: number, x: number, y: number) {
  const p = projections.find((r) => r.d === d && r.ax === x && r.ay === y);
  if (!p) throw Error("unmeasured projection");
  return p;
}
