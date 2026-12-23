import clock from "../../comb-clock.json";
import repeated from "../../comb-repeat.json";

export const hot = clock.lookup[0][1];
export const early = repeated.early[0][1];
export const hold = 7.762901069717649;
function locate(table: number[][], off: number) {
  const i = table.findIndex((r) => r[0] >= off);
  if (i < 0) return table[table.length - 1][3];
  if (!i) return table[i][3];
  const a = table[i - 1],
    b = table[i];
  return a[3] + ((b[3] - a[3]) * (off - a[0])) / (b[0] - a[0]);
}
export function compensate(off: number, last: number) {
  if (!Number.isFinite(off) || off < 0 || !Number.isFinite(last) || last <= 0) throw Error("invalid thermal history");
  const useEarly = Math.min(1, Math.max(0, (last - hot) / (early - hot)));
  const steady = locate(clock.lookup, off),
    first = locate(repeated.early, off);
  const delta = steady + useEarly * (first - steady);
  return { delta, steady, first, useEarly, threshold: hot * (1 + delta) };
}
export function pulse(ms: number, delta: number, supply = 11) {
  if (
    !Number.isFinite(ms) ||
    ms < 0 ||
    !Number.isFinite(delta) ||
    delta < 0 ||
    delta > 0.04 ||
    !Number.isFinite(supply) ||
    supply < 10 ||
    supply > 12
  )
    throw Error("outside timing model");
  const rms = hold * (1 + delta * Math.exp(-ms / 30));
  const w = clock.period * (rms / supply) ** 2 + 150 / 3;
  const q = w / clock.step,
    base = Math.floor(q);
  const rounded = q - base === 0.5 ? base + (base % 2) : Math.round(q);
  const ticks = Math.min(rounded, clock.limit / clock.step),
    width = ticks * clock.step;
  return { width, ticks, rms, dead: (clock.period - clock.read - width) * 0.5, clipped: width < rounded * clock.step };
}
export const trials = new Map(clock.trials.map((t) => [t.name, t]));
export function sequence(ms: number, mode: string, test = "base", pieces = 1) {
  const rows = repeated.rows.filter((r) => r.ms === ms && r.mode === mode && r.test === test && r.pieces === pieces);
  if (!rows.length) throw Error("No switching series");
  const evaluated = rows.map((r) => ({ ...r, passed: r.lo >= 0.95 && r.hi <= 1.05 && r.ghost <= 0.01 }));
  return {
    rows: evaluated,
    count: evaluated.filter((r) => r.passed).length,
    min: Math.min(...rows.map((r) => r.lo)),
    max: Math.max(...rows.map((r) => r.hi)),
    mean: rows.reduce((s, r) => s + r.power, 0) / rows.length,
    ghost: Math.max(...rows.map((r) => r.ghost)),
    lit: (ms - 8) / ms,
  };
}
