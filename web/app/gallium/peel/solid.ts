export type Trace = { height: number; base: number; mid: number; r: number[]; x: number[] };
export type Profile = { r: number[]; x: number[]; z: number[]; b: number[] };
export const volume = (a: number[], b: number[], z: number[]) =>
  a
    .slice(1)
    .reduce(
      (sum, r, i) =>
        sum +
        (Math.PI / 6) * (z[i + 1] - z[i]) * (2 * r * b[i + 1] + r * b[i] + a[i] * b[i + 1] + 2 * a[i] * b[i]),
      0,
    );
function polish(raw: number[]) {
  let a = raw.slice();
  for (let n = 0; n < 4; n++) {
    const g = (i: number) => a[Math.min(a.length - 1, Math.max(0, i))];
    a = a.map((r, i) =>
      i === 0 || i === a.length - 1 ? r : (g(i - 2) + 4 * g(i - 1) + 6 * r + 4 * g(i + 1) + g(i + 2)) / 16,
    );
  }
  return a;
}
export function profile(shape: Trace, smooth: boolean, tilt = 0, volumeTarget?: number): Profile {
  if (
    Math.abs(tilt) >= 1 ||
    shape.r.length < 2 ||
    shape.x.length !== shape.r.length ||
    shape.height <= shape.base
  )
    throw Error("입체 형상 범위를 확인하세요.");
  const a = shape.r.map((v) => v / 1000),
    shift = shape.x.map((v) => v / 1000 + shape.mid);
  const z = a.map((_, j) => shape.base + ((shape.height - shape.base) * j) / (a.length - 1));
  const target = volume(a, a, z);
  let r = smooth ? polish(a) : a;
  if (smooth)
    for (let j = 0; j < 5; j++) {
      const ratio = Math.sqrt(target / volume(r, r, z));
      r = r.map((v, i) => (!i || i === r.length - 1 ? v : v * ratio));
    }
  const b0 = r.map((v, i) => v * (1 + tilt * ((2 * i) / (r.length - 1) - 1)));
  const k = (volumeTarget ?? target) / volume(r, b0, z);
  return { z, r, b: b0.map((v) => v * k), x: smooth ? polish(shift) : shift };
}

/** Watertight ring grid. y is height in Three, z is signed depth. */
export function solid(p: Profile, n = 96) {
  const v: number[] = [],
    tri: number[] = [];
  let last = -1;
  const add = (x: number, y: number, z: number) => v.push(x, y, z) / 3 - 1;
  const bottom = add(p.x[0], p.z[0], 0);
  const offset = p.r[0] === 0 ? 1 : 0;
  for (let i = offset; i < p.r.length; i++) {
    const first = v.length / 3;
    for (let j = 0; j < n; j++) {
      const angle = (Math.PI * 2 * j) / n;
      add(p.x[i] + p.r[i] * Math.cos(angle), p.z[i], -p.b[i] * Math.sin(angle));
      const k = (j + 1) % n;
      if (i === offset) tri.push(bottom, first + k, first + j);
      else tri.push(last + j, last + k, first + k, last + j, first + k, first + j);
    }
    last = first;
  }
  const top = add(p.x[p.x.length - 1], p.z[p.z.length - 1], 0);
  for (let j = 0; j < n; j++) tri.push(top, last + j, last + ((j + 1) % n));
  return { v, tri };
}

export function reflectance(lambdaNm: number) {
  const e = 1239.841984332 / lambdaNm;
  const real = 1.08 - 13.5 ** 2 / (e * e + 1.05 ** 2);
  const imaginary = (13.5 ** 2 * 1.05) / (e * (e * e + 1.05 ** 2));
  const rho = Math.hypot(real, imaginary);
  const n = Math.sqrt((rho + real) / 2);
  return (rho + 1 - 2 * n) / (rho + 1 + 2 * n);
}
