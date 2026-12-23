import { factor, scenes, view } from "./model";

function filter(row: Float64Array, sigma: number, position: number, n: number) {
  if (sigma === 0) return row.slice(position, position + n);
  const half = Math.ceil(4 * sigma);
  const weights = Float64Array.from({ length: half * 2 + 1 }, (_, i) =>
    Math.exp(-0.5 * ((i - half) / sigma) ** 2),
  );
  const norm = weights.reduce((a, b) => a + b);
  const result = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const start = position + i - half;
    for (let j = Math.max(0, -start); j <= Math.min(half * 2, row.length - 1 - start); j++)
      result[i] += row[start + j] * weights[j];
    result[i] /= norm;
  }
  return result;
}

// Blur light over the entire scene before the 3 mm field stop. A shift
// of the drop may remove light from the aperture even if flux is conserved.
export function capture(index: number, channel: number, um: number, offset: number, n = 384) {
  if (um < 0 || n < 4 || !Number.isInteger(n) || !Number.isFinite(um + offset))
    throw new Error("invalid lens or image");
  const q = scenes[index],
    power = q.image[channel],
    pixel = view / n;
  const vertical = um / 1000 / pixel,
    horizontal = vertical / factor[channel];
  const pad = Math.ceil(horizontal * 4),
    width = n + 2 * pad;
  const row = new Float64Array(width);
  const data = new Float64Array(n * n);
  for (let y = 0; y < n; y++) {
    const dy = (y + 0.5) * pixel - view / 2;
    for (let x = 0; x < width; x++) {
      const dx = (x - pad + 0.5) * pixel - view / 2 - offset;
      const i = (Math.hypot(dx, dy) - q.start) / q.dr;
      const j = Math.floor(i);
      row[x] = j < 0 || j >= power.length - 1 ? 0 : power[j] * (j + 1 - i) + power[j + 1] * (i - j);
    }
    data.set(filter(row, horizontal, pad, n), y * n);
  }
  const col = new Float64Array(n);
  let total = 0,
    peak = 0;
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) col[y] = data[y * n + x];
    const filtered = filter(col, vertical, 0, n);
    for (let y = 0; y < n; y++) {
      const value = filtered[y];
      data[y * n + x] = value;
      total += value;
      peak = Math.max(value, peak);
    }
  }
  return { data, n, loss: total * pixel ** 2, peak };
}
