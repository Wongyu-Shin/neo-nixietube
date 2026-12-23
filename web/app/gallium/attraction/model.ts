import dataset from "../turn-charge.json";
import run from "../orbit-turn.json";

export const info = dataset;
export const gravity = run.scale.force * 1e6;
export const compareGap = 0.56059;
export const widths = [0, 1, 2].map((k) => info.data.find((d) => d.ring === k)!.width);
export const initial = info.static.filter((x) => x.scale === 5);
export const summary = (ring: number, q: number, leak: boolean) => {
  const i = info.data.findIndex((d) => d.name === "q" + q + "-" + ring + "-" + Number(leak));
  if (i < 0 || !info.traces[i]) throw new Error("계산하지 않은 조건");
  return { row: info.data[i], trace: info.traces[i] };
};
const eps = 8.8541878188e-3 * 2.76;
const nu = (4.6 - 2.76) / (4.6 + 2.76);
export function uniform(amount: number, width: number, gap: number, fixedDensity = false) {
  if (!(gap > 0 && width > 0 && width < 2000 * info.r && amount >= 0 && Number.isFinite(amount)))
    throw new Error("전하 또는 길이");
  const area = 2 * Math.PI * info.r * width * 0.001;
  const q = fixedDensity ? (amount * width) / widths[0] : amount;
  const density = q / area;
  let fraction = 0;
  for (let i = 1; i <= 25; i++) {
    const x = (2 * i * gap) / width;
    fraction += i * nu ** (i - 1) * (Math.atan(1 / x) - 0.5 * x * Math.log1p(1 / (x * x)));
  }
  fraction *= (2 * (1 - nu) ** 2) / Math.PI;
  const sheet = (0.001 * density ** 2 * area) / (2 * eps);
  const bound = (q * q * (1 - nu)) / (8 * Math.PI ** 2 * info.r * eps * gap);
  return { q, density, area, sheet, fraction, bound, force: sheet * fraction };
}
export function field(x: number, h: number, w: number) {
  let y = 0;
  for (let n = 0; n < 16; n++) {
    const a = (2 * n + 1) * h;
    y += nu ** n * Math.atan2(a * w, x * x - (w * w) / 4 + a * a);
  }
  return (y * (1 - nu)) / Math.PI;
}
export function decay(q: number, seconds: number, tau = info.tau) {
  return q * Math.exp(-seconds / tau);
}
export const stressField = (density: number) => density / (eps * 1000);
