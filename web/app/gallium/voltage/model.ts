import trials from "../rim-hidden.json";
import voltage from "../rim-voltage.json";
import maps from "../rim-maps.json";

export const windows: Record<string, string> = {
  thin: "0.10 mm · 기본",
  fast: "0.05 mm · 빠른 판독",
  sheet: "0.025 mm · 바깥 고리",
};
export const signs: Record<string, string> = {
  lower: "아래만 −",
  opposite: "아래 − / 위 +",
  both: "양쪽 모두 −",
};
export const schemes: Record<string, string> = {
  full: "24곳 · 48개",
  both: "두 곳 · 4개",
  pair: "두 곳 · 2개",
  late: "마지막 한 곳 · 2개",
};
export const stops: Record<string, string> = {
  outside: "전극을 뗀 뒤 · 뒤쪽 5 mm",
  closed: "뒷면에서 전기장이 안 나갈 때",
  short: "뒷면 전체를 접지",
};
export const steps = voltage.distance;
export const { ion, exc } = voltage;
export const gaps = trials.gaps;
export const clock = (travel: number | null, v: number) => (travel === null ? null : travel / v);
export const choose = (mask: string) => {
  const p = voltage.channels.find((r) => r.label === mask);
  if (!p) throw RangeError("mask");
  return p;
};
export function evaluate(mask: string, mode: string, back: string, j: number, size: number) {
  const k = voltage.modes.indexOf(mode);
  const b = ["short", "closed", "outside"].indexOf(back);
  if (
    k < 0 ||
    b < 0 ||
    !Number.isInteger(j) ||
    j < 0 ||
    j >= steps.length ||
    !(Number.isFinite(size) && size >= 0)
  )
    throw RangeError("case");
  const f = size / 6;
  return choose(mask).poses.map((p) => {
    const [lo, hi, u] = p.values[b][k][j];
    const [low, upper] = p.q[j];
    return {
      h: p.h,
      lo: lo * f,
      hi: hi * f,
      span: (hi - lo) * f,
      energy: u * f * f,
      low: -low * f,
      upper: upper * f * (mode === "lower" ? 0 : mode === "opposite" ? 1 : -1),
    };
  });
}
export const bounds = (mask: string, plan: string, budget: number, noise: number) => {
  const z = trials.examples.find(
    (r) => r.mask === mask && r.plan === plan && r.budget === budget && r.noise === noise,
  );
  if (!z) throw RangeError("observation");
  return z;
};
export function readpoints(mask: string, plan: string) {
  if (!Object.hasOwn(trials.pairs, mask) || !Object.hasOwn(schemes, plan)) throw RangeError("readout");
  const pts = trials.pairs[mask as keyof typeof trials.pairs];
  return gaps.flatMap((h) =>
    [0, 1]
      .filter(
        (j) =>
          plan === "full" ||
          (plan === "late"
            ? h === gaps.at(-1)
            : pts.some(([g, q]) => g === h && (plan === "both" || j === q))),
      )
      .map((j) => [h, j]),
  );
}
export const table = trials;
export const metadata = maps;
type Row = (typeof maps.rows)[number];
export function boundary(row: Row, z: number) {
  const path = row.boundary;
  if (z <= 0) return path[0][0];
  if (z >= row.gap) return path.at(-1)![0];
  let a = 0,
    b = path.length - 1;
  while (b - a > 1) {
    const c = (a + b) >> 1;
    if (path[c][1] < z) a = c;
    else b = c;
  }
  return path[a][0] + ((path[b][0] - path[a][0]) * (z - path[a][1])) / (path[b][1] - path[a][1]);
}
export function raster(bytes: ArrayBuffer, pose: number, step: number, sign: string, size: number) {
  const { nx, ny, rows, reach, step: dx } = maps;
  const row = rows[pose],
    n = nx * ny,
    N = steps.length;
  if (
    !row ||
    bytes.byteLength !== n * N * 4 ||
    !Number.isInteger(step) ||
    step < 0 ||
    step >= N ||
    !Object.hasOwn(signs, sign) ||
    !Number.isFinite(size) ||
    size < 0
  )
    throw RangeError("voltage grid");
  const le = new DataView(bytes);
  const grid = new Float32Array(n);
  const lo = (row.peak[step] * size) / (6 * 32767),
    hi = ((row.peak[step + N] * size) / (6 * 32767)) * (sign === "lower" ? 0 : sign === "opposite" ? -1 : 1);
  for (let i = 0; i < n; i++)
    grid[i] = le.getInt16(2 * (step * n + i), true) * lo + le.getInt16(2 * ((step + N) * n + i), true) * hi;
  const den = (nx - 1) / Math.log1p(reach / dx);
  return (r: number, z: number): number | null => {
    const x = r - boundary(row, z);
    if (x < 0 || x > reach || z < 0 || z > row.gap) return null;
    const u = Math.log1p(x / dx) * den,
      a = (2 * z) / row.gap - 1;
    const v = (ny - 1) * 0.5 * (1 + Math.sign(a) * (1 - Math.cbrt(1 - Math.abs(a))));
    const j = Math.min(ny - 2, Math.floor(v)),
      k = Math.min(nx - 2, Math.floor(u)),
      p = j * nx + k;
    const t = u - k,
      q = v - j;
    return (
      ((1 - t) * grid[p] + t * grid[p + 1]) * (1 - q) + ((1 - t) * grid[p + nx] + t * grid[p + nx + 1]) * q
    );
  };
}
