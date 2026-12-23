import data from "../orbit-memory.json";

export const base = data;
export const F = (x: number, n = 2) =>
  Number.isFinite(x) ? (Math.abs(x) < 0.5 * 10 ** -n ? 0 : x).toFixed(n) : "—";
export const options = (s: string[]) => Object.fromEntries(s.map((x, i) => [i, x]));
export const time = (s: number) =>
  !s
    ? "시작"
    : s >= 3600 && s % 3600 === 0
      ? s / 3600 + "시간"
      : s >= 60 && s % 60 === 0
        ? s / 60 + "분"
        : s + "초";
export const times = [data.tau, 100 * data.tau, 10000 * data.tau, Infinity];
export const names = ["24.44초", "40.73분", "67.88시간", "누설 없음"];
export const electrodes = ["A · 가운데 원판", "B · 안쪽 고리", "C · 바깥 고리"];
export const ringArea = Math.PI * (0.96281465 ** 2 - 0.88617418 ** 2);
export const stress = (pC: number, mm2: number) => ((pC * 1e-6) / mm2) ** 2 / (2 * 2.76 * 8.8541878188e-12);
export const charts = [data.series, data.balls, data.floors];
export const sample = (mode: number, i: number) => charts[mode][i];
export function reading(mode: number, i: number, metal: number, amount: number, patch: boolean) {
  const r = sample(mode, i);
  const rim = patch ? r.pair : r.disk;
  const flat = r.metal.map((w, k) => -1000 * w * metal);
  const diff = rim.map((x) => 1000 * amount * x);
  const net = flat.map((x, k) => x + diff[k]);
  return { r, flat, diff, net };
}
export function memory(fixed: boolean, i: number, j: number, port: number, initial: number) {
  const comb = (fixed ? data.still : data.moving).find((r) => r.oil === i && r.glass === j)!;
  return comb.data.map((r) => {
    const m = initial * Math.exp(-r.time / times[i]),
      total = initial * Math.exp(-r.time / times[j]);
    const scale = initial * 1000;
    return {
      t: r.time,
      m,
      wall: total - m,
      total,
      charge: r.delta[port] * scale,
      passed: r.passed[port] * scale,
      net: r.signal[port] * scale,
      sensitivity: Math.abs(scale) * r.change,
    };
  });
}
