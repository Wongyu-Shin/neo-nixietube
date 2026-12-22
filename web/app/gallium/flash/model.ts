import { table, images, powers, models, probes, matrix, lifetime } from "../flash.json";
export { table, images, powers, models, probes, matrix, lifetime };
export const views = table.slice(0, images.length);
export const cases: Record<string, string> = {
  "pulse-one0": "한 면 · 경로 1",
  "pulse-one1": "한 면 · 경로 2",
  "pulse-one2": "한 면 · 경로 3",
  "pulse-lifted": "다수 출발 · 이동 후",
  "pulse-original": "다수 출발 · 이동 전",
  "pair-pair-0": "양면 · 세 번째",
  "pair-pair-1": "양면 · 다섯 번째",
  "pair-pair-2": "양면 · 일곱 번째",
  "pair-thin14-0": "얇은 판 · 경로 1",
  "pair-thin14-1": "얇은 판 · 경로 2",
  "pair-thin14-2": "얇은 판 · 경로 3",
};
export const labels = {
  reference: "준위 이동 포함",
  no_mix: "이동 무시",
  low: "모든 이동률 하한",
  high: "모든 이동률 상한",
};
export const W = 200,
  H = 140,
  dx = 0.16,
  bytes = W * H;
export const u = (x: number) => x / dx + W / 2,
  v = (y: number) => H / 2 - y / dx;
export const diameter = (d: number, arcminutes = 10) => 2 * d * Math.tan((Math.PI * arcminutes) / 21600);
export function decode(b: Uint8Array, index: number) {
  const start = bytes * index;
  if (b.length !== bytes * images.length || !Number.isInteger(index) || !images[index])
    throw RangeError("view");
  return Float64Array.from(b.subarray(start, start + bytes), (z) => (z / 255) ** 4 * images[index].scale);
}
export function aperture(vals: Float64Array, x: number, y: number, d: number) {
  const r = d / 2 / dx,
    cx = u(x),
    cy = v(y),
    n = 12;
  let value = 0;
  for (let i = Math.max(0, Math.floor(cy - r)); i < Math.min(H, cy + r); i++) {
    for (let j = Math.max(0, Math.floor(cx - r)); j < Math.min(W, cx + r); j++) {
      const a = vals[i * W + j];
      if (!a) continue;
      let count = 0;
      for (let s = 0; s < n; s++)
        for (let t = 0; t < n; t++) {
          if ((j + (s + 0.5) / n - cx) ** 2 + (i + (t + 0.5) / n - cy) ** 2 < r * r) count++;
        }
      value += (a * count) / n / n;
    }
  }
  return value;
}
export function lookup(dist: number, elevation: number, bearing: number, glass: number) {
  const k = views.findIndex(
    (z) =>
      z.distance === dist &&
      z.angle === elevation &&
      z.azimuth === (elevation === 90 ? -90 : bearing) &&
      z.glass === glass,
  );
  if (k < 0) throw RangeError("look");
  return k;
}
