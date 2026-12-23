import { eps, radius, scale, w, type Layers } from "./model";

export const pixels = 128;
export const extent = 8;
const pitch = extent / pixels;
const box = 512;
const offset = (box - pixels) / 2;
const coord = (i: number, n = pixels) => (i + 0.5 - n / 2) * pitch;
export const inside = (i: number, j: number) => Math.hypot(coord(i), coord(j)) <= 3.95;
export const patterns = {
  wide: "1 mm 띠",
  fine: "0.375 mm 띠",
  halves: "왼쪽과 오른쪽",
  single: "한 부호",
  speck: "가장자리 한 점",
  offset: "양전하가 더 많은 띠",
  ring: "고리 한 부호",
  rims: "고리 두 부호",
  trail: "지나간 길 두 줄",
  empty: "빈 유리",
};
export type Pattern = keyof typeof patterns;
export function make(mode: Pattern) {
  const p = new Float64Array(pixels * pixels);
  const { sqrt, hypot, sin, cos, exp, tanh, PI } = Math;
  for (let j = 0; j < pixels; j++)
    for (let i = 0; i < pixels; i++) {
      const x = coord(i),
        y = coord(j),
        r = hypot(x, y);
      if (r > 3.95) continue;
      const mask = (1 - cos(PI * Math.max(0, Math.min(1, (3.6 - r) / 0.8)))) / 2;
      const wave = sqrt(2) * sin(2 * PI * x);
      const ring = exp(-0.5 * ((r - 0.925) / 0.12) ** 2);
      const d = hypot(Math.max(Math.abs(x) - 1.8, 0), y);
      let v = 0;
      switch (mode) {
        case "wide":
          v = mask * wave;
          break;
        case "fine":
          v = mask * sqrt(2) * sin((2 * PI * x) / 0.375);
          break;
        case "halves":
          v = mask * tanh(x / 0.16);
          break;
        case "single":
          v = mask;
          break;
        case "speck":
          v = exp(-((x - 3.42) ** 2 + (y + 0.21) ** 2) / (2 * 0.12 ** 2));
          break;
        case "offset":
          v = mask * (wave + 0.2);
          break;
        case "ring":
          v = ring;
          break;
        case "rims":
          v = ring * tanh(x / 0.08);
          break;
        case "trail":
          v = exp(-0.5 * ((d - 0.925) / 0.12) ** 2) * tanh(y / 0.08);
          break;
      }
      p[j * pixels + i] = v;
    }
  return p;
}
export function stroke(p: Float64Array, x: number, y: number, a: number, b: number, r: number, value: number) {
  const dx = x - a,
    dy = y - b,
    s = dx * dx + dy * dy;
  for (let j = Math.max(0, Math.floor(Math.min(y, b) - r)); j < Math.min(pixels, Math.ceil(Math.max(y, b) + r)); j++) {
    for (
      let i = Math.max(0, Math.floor(Math.min(x, a) - r));
      i < Math.min(pixels, Math.ceil(Math.max(x, a) + r));
      i++
    ) {
      const u = i + 0.5 - a,
        v = j + 0.5 - b;
      const t = s === 0 ? 0 : Math.min(1, Math.max(0, (u * dx + v * dy) / s));
      if ((u - t * dx) ** 2 + (v - t * dy) ** 2 <= r * r && inside(i, j)) p[j * pixels + i] = value;
    }
  }
}

const sn = Float64Array.from({ length: box / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / box));
const cs = Float64Array.from({ length: box / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / box));
const rev = Int32Array.from({ length: box }, (_, i) => {
  let n = 0;
  for (let p = 1; p < box; p *= 2) {
    n = 2 * n + (i & 1);
    i >>= 1;
  }
  return n;
});
function fft(x: Float64Array, y: Float64Array, inverse: boolean) {
  for (const step of [1, box]) {
    for (let line = 0; line < box; line++) {
      const start = step === 1 ? line * box : line;
      for (let i = 0; i < box; i++) {
        if (i >= rev[i]) continue;
        const a = start + i * step,
          b = start + rev[i] * step;
        let t = x[a];
        x[a] = x[b];
        x[b] = t;
        t = y[a];
        y[a] = y[b];
        y[b] = t;
      }
      for (let width = 2; width <= box; width *= 2) {
        const half = width >> 1;
        for (let j = 0; j < box; j += width) {
          for (let m = 0; m < half; m++) {
            const a = start + (j + m) * step,
              b = a + half * step;
            const f = m * (box / width),
              u = cs[f],
              v = inverse ? sn[f] : -sn[f];
            const rx = x[b] * u - y[b] * v,
              ry = x[b] * v + y[b] * u;
            x[b] = x[a] - rx;
            y[b] = y[a] - ry;
            x[a] += rx;
            y[a] += ry;
          }
        }
      }
    }
  }
}

export function solve(p: Float64Array, layer: Layers, gaps: number[]) {
  const u = new Float64Array(box * box),
    v = new Float64Array(box * box);
  let total = 0,
    signed = 0;
  for (let j = 0; j < pixels; j++)
    for (let i = 0; i < pixels; i++) {
      const q = p[j * pixels + i];
      total += Math.abs(q);
      signed += q;
      u[(j + offset) * box + i + offset] = q;
    }
  fft(u, v, false);
  const coefficient = (2 * Math.PI) / (pitch * box);
  const select = radius * radius;
  const points = gaps.map((h) => {
    const table = new Float64Array((box * box) / 2 + 1);
    const x = new Float64Array(box * box),
      y = new Float64Array(box * box);
    for (let j = 0; j < box; j++) {
      const b = Math.min(j, box - j) ** 2;
      for (let i = 0; i < box; i++) {
        const z = Math.min(i, box - i) ** 2 + b,
          idx = j * box + i;
        const c = table[z] || (table[z] = w(Math.sqrt(z) * coefficient, h, layer) / (box * box));
        x[idx] = u[idx] * c;
        y[idx] = v[idx] * c;
      }
    }
    fft(x, y, true);
    const image = new Float64Array(pixels * pixels);
    let sum = 0,
      energy = 0,
      max = 0;
    for (let j = 0; j < box; j++) {
      const yy = coord(j, box) ** 2;
      for (let i = 0; i < box; i++) {
        if (yy + coord(i, box) ** 2 > select) continue;
        const value = x[j * box + i];
        sum += value;
        energy += value * value;
        max = Math.max(max, Math.abs(value));
        if (j >= offset && j < offset + pixels && i >= offset && i < offset + pixels)
          image[(j - offset) * pixels + (i - offset)] = value;
      }
    }
    return { h, image, q: sum * pitch ** 2, mg: (energy * pitch ** 2) / scale, field: max / eps };
  });
  return { total: total * pitch ** 2, signed: signed * pitch ** 2, points };
}

export function formatMap(p: Float64Array, result: ReturnType<typeof solve>, layer: Layers, density: number) {
  const nums = (a: number[]) => a.map((n) => Number(n.toPrecision(10))).join(",");
  const [n, f] = result.points;
  const rows = [
    "x_mm,y_mm,sheet_pC_mm2,near_minus_induced_pC_mm2,far_minus_induced_pC_mm2,near_mm,far_mm,t_mm,er,back_mm",
  ];
  for (let j = 0; j < pixels; j++)
    for (let i = 0; i < pixels; i++) {
      const idx = j * pixels + i;
      rows.push(
        nums([
          coord(i),
          coord(j),
          p[idx] * density,
          n.image[idx] * density,
          f.image[idx] * density,
          n.h,
          f.h,
          layer.t,
          layer.er,
          layer.d,
        ]),
      );
    }
  return rows.join("\n") + "\n";
}
