import atlas from "../orbit-rest.json";

export const { cases, times, levels } = atlas;
export type Surface = (typeof cases)[number]["profiles"][number];
export const conditions = [
  "4 mm · 기준 25°C",
  "4 mm · 자유 표면",
  "4 mm · 18°C",
  "4 mm · 30°C",
  "4 mm · 0.30 N/m",
  "4 mm · 0.68 N/m",
  "4 mm · 1,000 cSt",
  "2 mm · 10,000 cSt",
  "2 mm · 글리세롤",
  "2 mm · 글리세롤 · 자유",
];

export const F = (x: number, n = 2) => x.toFixed(n);
export function duration(q: number | null) {
  if (q === null) return "24시간 내 미도달";
  if (q < 60) return Number(F(q, q < 10 ? 2 : 1)) + "초";
  const seconds = Math.round(q);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((a, i) => (a ? a + ["시간", "분", "초"][i] : ""))
    .filter(Boolean)
    .join(" ");
}

export function filmArea(p: Surface, levelIndex: number) {
  return p.bands[levelIndex].reduce((a, [lo, hi]) => a + Math.PI * (hi * hi - lo * lo), 0);
}

export function outline(p: Surface) {
  const half = [
    [0, p.center / 1000],
    ...p.lower.map(([r, h]) => [r, h / 1000]),
    ...p.upper.slice().reverse(),
  ];
  return [
    ...half,
    ...half
      .slice()
      .reverse()
      .map(([r, h]) => [-r, h]),
  ];
}

export function stiffAt(seconds: number, trial: (typeof cases)[number]) {
  const factor = trial.mobile ? 4 : 1;
  return 0.025 * trial.d * 1000 * Math.exp((-factor * seconds * trial.speed) / trial.a);
}
