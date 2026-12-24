import scan from "./fraction.json";
import { check, testWindow, type Material } from "./tolerance";

export type Case = Material & { ratio: number; peakDensity: number };
export function limit(t: Case, k: number) {
  const state = check(t, 0, k);
  if (!state || !state.usable || state.tied >= 0 || state.open <= 0 || t.g == null || t.c == null)
    return null;
  const critical = (-t.g * t.g) / state.tied - t.c;
  return critical > 0 ? critical : null;
}
export const ratios = scan.ratios;
export const retest = scan.checks;
export const profiles: Case[] = scan.values;
export function select(q: number, glass: number, sd: number, cap: number, k: number) {
  const rows = profiles.filter((t) => t.q === q && t.glass === glass && t.sd === sd && t.order === 36);
  if (rows.length !== ratios.length || rows.some((t, i) => t.ratio !== ratios[i]))
    throw Error("일치하는 조건을 선택해 주세요.");
  return rows.map((t) => ({ raw: t, cap: limit(t, k), state: check(t, cap, k) }));
}
export function envelope(ratio: number, cap: number, k: number, pool = false) {
  const rows = profiles.filter(
    (t) => (pool ? t.ratio >= -1 && t.ratio <= ratio : t.ratio === ratio) && t.order === 36 && t.q >= 80,
  );
  const out = testWindow(rows, cap, k);
  const { complete, high, low } = out;
  const best = complete && high !== null && low !== null ? Math.max(0, (high + low) / 2) : null;
  const reserve = best !== null && high !== null && low !== null ? Math.min(high - best, best - low) : null;
  return { ...out, best, reserve };
}
export function threshold(ratio: number, k: number) {
  const r = envelope(ratio, 0, k, true);
  const edges = r.data.map((t) => limit(t.raw as Case, k));
  return edges.length && edges.every((v) => v !== null) ? Math.min(...(edges as number[])) : null;
}
