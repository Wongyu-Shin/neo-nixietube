import catalog from "../split-gas.json";
import bins from "../split-bin.json";
import { plates, names, type Tag } from "../split/model";
export type Trial = (typeof catalog.trials)[number];
export const { trials, matrices } = catalog;
export const yieldValues = [0.01, 0.03, 0.05, 0.1];
export const labels = Object.fromEntries(yieldValues.map((g, i) => [String(i), g * 100 + "%"]));
export const pressures = [6, 10, 14, 18, 24, 30, 36, 44, 60];
export const models = { large: names.large, base: names.base, tall: names.tall, light: names.light };
export const detail = Object.fromEntries(Object.entries(models).filter(([key]) => key !== "base"));
export const greturn = (a: Trial, i: number) => [a.s1, a.survival6, a.s5, a.s10][i];
export function fixed(tag: Tag, torr: number) {
  const r = trials.find((z) => z.kind === "size" && z.tag === tag && z.torr === torr);
  if (!r) throw Error("missing sweep");
  return r;
}
export function column(tag: Tag, torr: number) {
  return [
    ...trials.filter((r) => r.tag === tag && r.torr === torr && r.kind === "loss"),
    fixed(tag, torr),
  ].sort((a, b) => a.f - b.f);
}
export function prob(r: Trial, i: number, launches = 1) {
  if (
    !Number.isSafeInteger(launches) ||
    launches < 0 ||
    !Number.isSafeInteger(i) ||
    i < 0 ||
    i >= yieldValues.length
  )
    throw Error("trial");
  if (launches === 0) return 0;
  return -Math.expm1(launches * Math.log1p(-greturn(r, i)));
}
export function feedback(tag: Tag, torr: number) {
  const a = matrices.find((z) => z.tag === tag && z.torr === torr);
  if (!a) throw Error("no matrix");
  return a;
}
export function binRows(h: number, cutoff: number, f: number) {
  const d = bins.filter((z) => z.h === h && z.cutoff === cutoff && z.f === f);
  if (d.length !== 6) throw Error("outside computed set");
  return d;
}
export const fractions = [0.5, 0.6, 0.65, 0.7, 0.725, 0.75, 0.775, 0.8, 0.85, 0.9, 1];
export const binsByF = (h: number, cutoff: number) => fractions.map((f) => binRows(h, cutoff, f)[5]);
export function firstPass(t: { low: number | null; f: number }[], gamma: number) {
  return t.find((q) => q.low !== null && q.low * gamma > 1)?.f;
}
export function fromCharge(tag: Tag, drive: number, fill: number) {
  if (drive < 0 || drive > 5 || fill < 0 || fill > 1) throw Error("scale");
  return (plates[tag].path[0].tm * drive * fill) / 2;
}
