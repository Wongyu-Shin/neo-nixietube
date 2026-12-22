import { rows, curves } from "../liner-contact.json";
export { rows, curves };
export const diameter = (area: number) => 2 * Math.sqrt(area / Math.PI);
export const labels: Record<string, string> = {
  clean: "유리 중간값 · 134.15°",
  advance: "유리 전진각 · 146.8°",
  recede: "유리 후퇴각 · 121.5°",
  af: "AF 중간값 · 152.8°",
};
export const pressures = [-10, -2, 0, 2, 10];
export function find(h = 0.1, T = 0, dp = 0, name = "clean", n = 23, gap = 3, x = 2) {
  const i = rows.findIndex(
    (z) =>
      z.h === h && z.T === T && z.dp === dp && z.name === name && z.n === n && z.gap === gap && z.x === x,
  );
  if (i < 0) throw RangeError([h, T, dp, name, n, gap, x].join("/"));
  return { z: rows[i], curve: curves[i] };
}
export function span(z: (typeof rows)[number]) {
  return Math.min(diameter(z.bottom), diameter(z.top));
}
