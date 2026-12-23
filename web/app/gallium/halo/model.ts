import prism from "../orbit-prism.json";
export const { angles, ext, factor, designs, levels, scenes, close, view, alias, scan, step, err, rel } =
  prism;
export const area = view * view;
export const names = designs.map((q) => q.map((i) => angles[i] + "°").join(" · "));
export const choices = (a: (string | number)[]) => Object.fromEntries(a.map((x, i) => [i, String(x)]));
export const scenesText = scenes.map((c) => (c.key ? "자유" : "고정") + " · " + c.t / 3600 + "시간");
export const F = (x: number, d = 3) => x.toFixed(d);
export const pct = (p: number, d = 3) => F(p * 100, d) + "%";

export function reading(angle: number, nm: number) {
  const x = Math.max(0, Math.min(scan[angle].length - 1, nm / step));
  const i = Math.floor(x);
  return 1 - (scan[angle][i] * (1 - (x - i)) + (scan[angle][i + 1] ?? 0) * (x - i));
}
export function prismRay(i: number, leg = 25, offset = 0) {
  // Right-isosceles prism, origin at the top centre, vertical downward.
  const radians = (n: number) => (n * Math.PI) / 180;
  const half = leg / Math.SQRT2;
  const theta = radians(angles[i]);
  const y = (half - offset) / (1 + Math.tan(theta)),
    x = half - y;
  const slope = radians(ext[i] + 45);
  const d = 10;
  return {
    half,
    x,
    y,
    path: Math.hypot(x - offset, y),
    side: Math.SQRT2 * y,
    outerX: x + d * Math.sin(slope),
    outerY: y + d * Math.cos(slope),
  };
}

type Formula = {
  wide: boolean;
  scene: number;
  option: number;
  level: number;
  sign: number;
  b: number;
  w: number[];
};
const library: Formula[] = prism.bounds.map((r) => ({
  wide: !!r[0],
  scene: +r[1],
  option: +r[2],
  level: +r[3],
  sign: +r[4],
  b: +r[5],
  w: r.slice(6).map(Number),
}));
export function lossOf(power: number) {
  return area * (1 - power);
}
export function measured(scene: number) {
  return scenes[scene].loss.map((v) => 100 * (1 - v / area));
}
export function optBound(
  loss: number[],
  option: number,
  wide: boolean,
  level: number,
  absolute = err,
  relative = rel,
) {
  if (
    !Number.isFinite(absolute + relative) ||
    Math.min(absolute, relative) < 0 ||
    loss.length !== angles.length ||
    designs[option].some((i) => !Number.isFinite(loss[i]) || loss[i] < 0 || loss[i] > area)
  )
    return null;
  const candidates = library.filter((z) => z.wide === wide && z.option === option && z.level === level);
  const runs = candidates.map((q) => {
    const products = q.w.map((v, i) => (v ? v * loss[i] : 0));
    const noise = q.w
      .map((v, i) => (v ? Math.abs(v) * (absolute + relative * loss[i]) : 0))
      .reduce((m, x) => m + x, 0);
    const raw = q.sign * (q.b * area + products.reduce((m, x) => m + x, 0) + noise);
    return { ...q, products, raw, noise };
  });
  const top = runs.filter((z) => z.sign > 0).sort((a, b) => a.raw - b.raw)[0];
  const base = runs.filter((z) => z.sign < 0).sort((a, b) => b.raw - a.raw)[0];
  if (!top || !base) return null;
  const lo = Math.max(0, base.raw),
    hi = Math.min(area, top.raw);
  return { top, base, lo, hi, invalid: lo > hi + 1e-9 };
}

export function chargeCeiling(squareMm: number, density: number) {
  return squareMm * density;
}
export function chargeDensity(picocoulombs: number, squareMm: number) {
  return squareMm > 0 ? Math.abs(picocoulombs) / squareMm : null;
}

export function photons(ratio: number, errorMm: number, z = 3) {
  const tau = errorMm / area;
  return (z * z * ratio * (1 + ratio)) / (tau * tau);
}

export function example(scene: number, option: number) {
  return alias.find((x) => x.scene === scene && x.choice === option);
}
