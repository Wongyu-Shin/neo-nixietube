import { table } from "../liner.json";
import { table as rear } from "../rear-gap.json";
export { table, rear };
export type Row = (typeof table)[number];
export type Rear = (typeof rear)[number];
export const materials = { film: "0.10 mm · εᵣ 2.1", poly: "0.25 mm · εᵣ 2.1", glass: "0.25 mm · εᵣ 4.6" };
export const gaps = [0, 0.25, 0.5, 1, 1.5, 2, 3];
export const paths = {
  "film-s200": "0.10 mm · εᵣ 2.1 · 틈 2 mm",
  "poly-s200": "0.25 mm · εᵣ 2.1 · 틈 2 mm",
  "poly-s50": "0.25 mm · εᵣ 2.1 · 틈 0.5 mm",
  "glass-s200": "0.25 mm · 유리 · 틈 2 mm",
  "glass-s50": "0.25 mm · 유리 · 틈 0.5 mm",
  "glass-s0": "0.25 mm · 유리 · 밀착",
  glass2000: "단일 외장 · 유리 2 mm",
};
export function row(key: string, ratio = 0, tag = "linersameQ") {
  const d = table.find((t) => t.case === key && t.ratio === ratio && t.tag === tag);
  if (!d) throw RangeError([key, ratio, tag].join("/"));
  return d;
}
export function scan(key: string, ratio: number, kind: "charge" | "pressure" = "charge") {
  return table
    .filter(
      (t) =>
        t.case === key &&
        t.ratio === ratio &&
        (t.tag === "linersameQ" || t.tag === (kind === "charge" ? "linercurve" : "linerpressure")),
    )
    .sort((a, b) => (kind === "charge" ? b.lower - a.lower : a.pressure - b.pressure));
}
export function bracket(data: { rho: number; lower: number }[], gamma: number) {
  const i = data.findIndex((t) => t.rho * gamma >= 1);
  return i < 0
    ? { low: -data[data.length - 1].lower, high: null }
    : { low: i === 0 ? null : -data[i - 1].lower, high: -data[i].lower };
}
export function faces(k: string, r: number, q: number, tag = "base", p = 20) {
  return ["lower", "upper"].map((face) => {
    const t = rear.find(
      (z) => z.case === k && z.face === face && z.ratio === r && z.q === q && z.tag === tag && z.torr === p,
    );
    if (!t) throw RangeError([k, r, q, tag, face, p].join("/"));
    return t;
  });
}
export const interval = (t: { low: number | null; high: number | null }, g = 0.03) =>
  t.low === null || t.high === null ? "—" : (t.low * g).toFixed(3) + " ~ " + (t.high * g).toFixed(3);
