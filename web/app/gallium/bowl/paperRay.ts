/** Perspective through two uncoated or front-silvered finite sheets.
 * Millimetres. t increases along the observation axis, z up the paper.
 * No cover glass. The only source is light scattered at the paper.
 */
export type Bench = {
  x: number;
  z: number;
  distance: number;
  width: number;
  length: number;
  gap: number;
  trim: number;
  open: number;
  right: number;
  left: number;
};
export const setup: Bench = {
  x: 0.8,
  z: 11,
  distance: 235,
  width: 26,
  length: 160,
  gap: 6,
  trim: 0.08,
  open: 60,
  right: 0,
  left: 0,
};
export const dark: Bench = { ...setup, x: 0, z: 8, distance: 256 };
export type Ray = { x: number; z: number; silver: number; black: number; hits: number };
const blocked = { x: 0, z: 0, silver: 0, black: 0, hits: -1 };
// Earliest root with negative derivative in clear space. The rational
// form avoids cancellation when curvature is almost zero.
function crossing(a: number, b: number, c: number) {
  if (a < -1e-8) return Infinity;
  const disc = b * b - 4 * a * c;
  if (disc <= 0) return Infinity;
  return b < 0
    ? (2 * Math.max(a, 0)) / (-b + Math.sqrt(disc))
    : c < 0
      ? (-b - Math.sqrt(disc)) / (2 * c)
      : Infinity;
}
export function projector(bench: Bench) {
  const { x: eyeX, z: eyeZ, distance, width, length, gap, trim, right, left, open } = bench;
  const c = Math.cos((open * Math.PI) / 360),
    s = Math.sin((open * Math.PI) / 360);
  const top = width * c;
  if (
    !Object.values(bench).every(Number.isFinite) ||
    width <= 0 ||
    length <= 0 ||
    gap < 0 ||
    distance <= gap + length ||
    trim < 0 ||
    trim >= width / 2 ||
    open <= 0 ||
    open >= 120
  )
    throw Error("눈 위치와 판의 길이, 폭, 벌어진 각도를 확인하세요.");
  const ar = (4 * right) / (length * length),
    al = (4 * left) / (length * length);
  return function cast(u: number, v: number): Ray {
    let dx = (u - eyeX) / distance,
      dz = (v - eyeZ) / distance;
    let x = eyeX + (distance - length - gap) * dx,
      z = eyeZ + (distance - length - gap) * dz;
    if (z > top || s * z < c * Math.abs(x)) return blocked;
    let rem = length;
    // Polarization covariance in the last reflected (S,P) basis.
    let ss = 0.5,
      pp = 0.5,
      sp = 0;
    let sx = 0,
      sz = 0,
      sy = 0,
      px = 0,
      pz = 0,
      py = 0;
    for (let j = 0; j < 16; j++) {
      const t = length - rem,
        old = t * rem,
        d = rem - t;
      const r = crossing(-c * x + s * z - ar * old, -c * dx + s * dz - ar * d, ar);
      const l = crossing(c * x + s * z - al * old, c * dx + s * dz - al * d, al);
      const step = Math.min(r, l, rem);
      x += step * dx;
      z += step * dz;
      rem -= step;
      if (z > top) return blocked;
      if (rem < 1e-8) return { x: x + gap * dx, z: z + gap * dz, black: ss + pp, silver: 0.9 ** j, hits: j };
      const side = r < l ? 1 : -1;
      const along = side * s * x + c * z;
      if (along < trim || along > width - trim) return blocked;
      const bend = (side === 1 ? ar : al) * (length - 2 * rem);
      const factor = 1 / Math.sqrt(1 + bend * bend),
        nx = -c * side * factor,
        nz = s * factor,
        ny = bend * factor;
      const kz0 = 1 / Math.sqrt(1 + dx * dx + dz * dz);
      let kx = dx * kz0,
        kz = dz * kz0,
        ky = kz0;
      const a = -(kx * nx + kz * nz + ky * ny);
      if (a <= 0 || a >= 1) return blocked;
      const magnitude = 1 / Math.sqrt(1 - a * a);
      const ax = (kz * ny - ky * nz) * magnitude,
        az = (ky * nx - kx * ny) * magnitude,
        ay = (kx * nz - kz * nx) * magnitude;
      if (j > 0) {
        const h = sx * ax + sz * az + sy * ay,
          i = px * ax + pz * az + py * ay;
        const f = h * h * ss + i * i * pp + 2 * h * i * sp,
          g = i * i * ss + h * h * pp - 2 * h * i * sp;
        sp = h * i * (pp - ss) + (h * h - i * i) * sp;
        ss = f;
        pp = g;
      }
      const index2 = 1.49 ** 2,
        b = Math.sqrt(index2 - 1 + a * a),
        rs = (a - b) / (a + b),
        rp = (index2 * a - b) / (index2 * a + b);
      ss *= rs * rs;
      pp *= rp * rp;
      sp *= rs * rp;
      kx += 2 * a * nx;
      kz += 2 * a * nz;
      ky += 2 * a * ny;
      if (ky <= 0) return blocked;
      dx = kx / ky;
      dz = kz / ky;
      sx = ax;
      sz = az;
      sy = ay;
      px = kz * sy - ky * sz;
      pz = ky * sx - kx * sy;
      py = kx * sz - kz * sx;
    }
    return blocked;
  };
}
export const targets = [
  ["A1", 0, 0],
  ["A2", 15, 0],
  ["A3", 27, 0],
  ["A4", 35, 0],
  ["B1", 15, 17.4],
  ["B2", 30, 17.4],
  ["B3", 44, 17.4],
  ["B4", 52, 17.4],
  ["C1", 0, 90],
  ["C2", 15, 90],
  ["C3", 30, 90],
  ["C4", 52, 90],
] as const;
export function plane(m: Bench, width: number, height: number, samples: number) {
  const cast = projector(m);
  const x = new Float32Array(width * height * samples),
    z = new Float32Array(x.length);
  const black = new Float32Array(x.length),
    silver = new Float32Array(x.length);
  const pitch = 15.2 / width;
  let k = 0;
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++)
      for (let t = 0; t < samples; t++) {
        const a = (t + 0.5) / samples,
          h = (((t * 3) % samples) + 0.5) / samples;
        const ray = cast((i + a - width / 2) * pitch, (height / 2 - j - h) * pitch);
        x[k] = ray.x;
        z[k] = ray.z;
        black[k] = ray.black;
        silver[k] = ray.silver;
        k++;
      }
  return { x, z, black, silver, width, height, samples };
}
function srgb(v: number) {
  return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
}
export function image(
  data: ReturnType<typeof plane>,
  material: "black" | "silver",
  x: number,
  z: number,
  diameter: number,
) {
  const { width, height, samples } = data;
  const bytes = new Uint8ClampedArray(width * height * 4);
  const denom = 1 / samples,
    d2 = (diameter * diameter) / 4;
  for (let j = 0, k = 0; j < bytes.length; j += 4) {
    let value = 0;
    for (let t = 0; t < samples; t++, k++) {
      const d = (data.x[k] - x) ** 2 + (data.z[k] - z) ** 2;
      value += data[material][k] * (d <= d2 ? 0.018 : 0.85);
    }
    const q = value * denom;
    bytes[j] = srgb(q);
    bytes[j + 1] = srgb(q * 0.986);
    bytes[j + 2] = srgb(q * 0.948);
    bytes[j + 3] = 255;
  }
  return bytes;
}
