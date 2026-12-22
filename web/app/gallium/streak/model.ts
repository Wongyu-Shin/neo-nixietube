import { maps, table } from "../streak.json";
export { maps, table };
export type Key = keyof typeof maps;
export type Entry = (typeof table)[number];
export const widths = [4, 8, 16, 20];
export function samples(key: string, density = false) {
  const data = table
    .filter(
      (z) => z.name === key && !z.check && Math.abs(z.nominal_pC - 95 * (density ? z.area / 16 : 1)) < 0.001,
    )
    .sort((a, b) => a.alpha - b.alpha);
  if (!data.length) throw RangeError(key);
  return data;
}
export function snapshot(key: Key, alpha: number, density = false) {
  if (!Number.isFinite(alpha) || alpha < 0 || alpha > 1) throw RangeError("alpha");
  const seq = samples(key, density);
  const a = seq[0],
    b = seq[seq.length - 1];
  const z = maps[key] as {
    0: { wall: number[][]; section: number[][] };
    1?: { wall: number[][]; section: number[][] };
  };
  function plane(k: "wall" | "section") {
    const p = z[0][k],
      q = z[1]?.[k] ?? p;
    return p.map((r, j) => r.map((v, i) => ((v + alpha * (q[j][i] - v)) * a.nominal_pC) / 10000));
  }
  return {
    wall: plane("wall"),
    cut: plane("section"),
    q: a.nominal_pC,
    plate: a.area,
    peak: Math.max(
      ...plane("wall")
        .flat()
        .map((v) => -v),
    ),
    transfer: b.transferred * alpha,
    V: a.difference * (1 - alpha),
    cap: a.cap,
    initial: a.energy,
    heat: (a.energy - b.energy) * alpha * (2 - alpha),
  };
}
export function clock(cap: number, ohm: number, timeUs: number) {
  if (cap <= 0 || ohm <= 0 || timeUs < 0 || ![cap, ohm, timeUs].every(Number.isFinite))
    throw RangeError("RC");
  const tau = cap * ohm * 1e-6;
  return { tau, alpha: -Math.expm1(-timeUs / tau) };
}
export function resistance(cap: number, alpha: number, timeUs: number) {
  if (cap <= 0 || alpha <= 0 || alpha >= 1 || timeUs < 0) throw RangeError("resistance");
  return (timeUs * 1e6) / (cap * -Math.log1p(-alpha));
}
export function surrounding(a: Entry[], v: number) {
  return [a.filter((z) => z.alpha <= v + 1e-9).at(-1)!, a.find((z) => z.alpha >= v - 1e-9)!];
}
