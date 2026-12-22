import power from "../rim-power.json";
import masks from "../rim-options.json";
export const materials: Record<string, string> = {
  sheet: "25 µm · 5.3",
  af: "30 µm · 5.1",
  soda: "50 µm · 4.6",
};
export const slides: Record<string, string> = {
  thin: "100 µm · 기존 안쪽",
  fast: "50 µm · 기존 안쪽",
  ...materials,
};
export const { tracks, travel } = power;
export const { guard, sweep, heights, mv } = masks;
export const exponent = (a: number, k: number) => {
  if (!(a > 0 && a < 180 && Number.isFinite(k) && k >= 1)) throw RangeError("wedge");
  const g = Math.PI * (1 - a / 180);
  let lo = 0.5,
    hi = 1;
  for (let i = 0; i < 55; i++) {
    const j = (lo + hi) / 2;
    if (k / Math.tan(Math.PI * j) + 1 / Math.tan(g * j) > 0) lo = j;
    else hi = j;
  }
  return (lo + hi) / 2;
};
export function inspect(label: string, depth = 10) {
  const t = tracks.find((x) => x.label === label),
    rows = power.rows.filter((x) => x.label === label && x.depth === depth);
  if (!t || rows.length !== travel.length) throw RangeError("signal");
  return { t, rows };
}
export const bestBlock = (allowed: number[], length: number) => {
  if (
    !Number.isInteger(length) ||
    length < 1 ||
    length > allowed.length ||
    allowed.some((a) => !Number.isFinite(a))
  )
    throw RangeError("window");
  let min = -Infinity,
    idx = 0;
  for (let j = 0; j <= allowed.length - length; j++) {
    const e = Math.min(...allowed.slice(j, j + length));
    if (e > min) {
      idx = j;
      min = e;
    }
  }
  return { min, idx, end: idx + length - 1 };
};
export const rank = (material: string, len: number) =>
  sweep
    .filter((x) => x.label === material)
    .map((d) => ({ ...d, ...bestBlock(d.allowed, len) }))
    .sort((a, b) => b.min - a.min || a.width - b.width);
export const guardOrder = (label: string, index: number) => {
  if (!Number.isInteger(index) || index < 0 || index >= mv.length) throw RangeError("index");
  return guard.filter((x) => x.label === label).sort((a, b) => b.allowed[index] - a.allowed[index]);
};
export const maskid = (r: { width: number; reach: number; ref: number }) =>
  [r.width, r.reach, r.ref].join("-");
export const labelBox = (r: { width: number; reach: number; ref: number }) =>
  [r.width * 1000, r.reach * 1000, r.ref * 1000].map((x) => Math.round(x)).join(" / ") + " µm";
