import data from "./strip.json";
export const widths = [0, 2.5, 3, 3.75, 5, 6, 7.5, 10, 15, 30];
export const positions = widths.map((pitch) =>
  data.rows
    .filter(([v]) => v === pitch)
    .map(([, x, b, o, g, m, r]) => {
      const area = b + o + g,
        fractions = [b / area, o / area, g / area];
      const index = x < -15 ? 0 : x < 15 ? 1 : 2;
      return { x, area, fractions, match: fractions[index], index, m, r };
    }),
);
export const choices = widths.map((pitch) => {
  const rays = data.metrics.filter((d) => d.step === pitch);
  return {
    pitch,
    match: Math.min(...rays.map((d) => d.match)),
    core: Math.min(...rays.map((d) => d.core)),
    area: Math.min(...rays.map((d) => d.minimum)),
    peak: Math.max(...rays.map((d) => d.ratio)),
  };
});
export function rank(all: number, core: number) {
  return choices.filter((r) => 100 * r.match >= all && 100 * r.core >= core).sort((a, b) => b.area - a.area);
}
