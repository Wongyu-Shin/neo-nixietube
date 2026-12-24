const here = [0.8, -235, 11];
const basis = Math.hypot(here[0], here[1]),
  focal = Math.hypot(...here);
const h = Math.sqrt(0.75);
const radians = Math.PI / 180;
const geometry = [
  [0, -0.2, 0],
  [1.629598902, 1.027451905, 55],
  [-1.629598902, 1.027451905, -55],
];
const mirror = [
  [1, 0, 0, 1],
  [-0.5, h, h, 0.5],
  [-0.5, -h, h, -0.5],
  [1, 0, 0, -1],
  [-0.5, h, -h, -0.5],
  [-0.5, -h, -h, 0.5],
];
type Frame = { width: number; height: number; data: Uint8ClampedArray };
export type Sector = { x: number; y: number; axis: number; side: number; rate: number };
export type Maps = Sector[][];
export function location(x: number, z: number, direction: number, eye: number) {
  const a = direction * 30 * radians,
    c = Math.cos(a),
    s = Math.sin(a);
  const p = x * c + z * s,
    q = 4.3 - x * s + z * c;
  const [l, m, n, b] = mirror[eye],
    rx = l * p + m * q - 0.8,
    rz = n * p + b * q - 11;
  let path = 237.6;
  for (let j = 0; j < 4; j++)
    path = 235.5 + 2.1 / Math.sqrt(1.49 ** 2 + ((1.49 ** 2 - 1) * (rx * rx + rz * rz)) / (path * path));
  const dx = rx / path,
    dz = rz / path;
  const zf = (235 - 0.8 * dx - 11 * dz) / focal;
  const right = (235 * dx + 0.8) / basis;
  const up = (-11 * 0.8 * dx + 11 * 235 + basis * basis * dz) / basis / focal;
  return { x: (right * focal) / (13.3 * zf), y: (-up * focal) / (13.3 * zf) };
}
export function markRing(axis: number, sign: number, eye: number) {
  const [cx, cz, angle] = geometry[axis],
    a = angle * radians;
  return Array.from({ length: 72 }, (_, j) => {
    const u = (j * Math.PI) / 36,
      l = Math.cos(u) * 0.2,
      r = Math.sin(u) * 0.7;
    return location(
      cx + l * Math.cos(a) - r * Math.sin(a),
      cz + l * Math.sin(a) + r * Math.cos(a),
      sign,
      eye,
    );
  });
}
export function readMarks(image: Frame, sign: number, cut: number) {
  const { width: w, height: h, data } = image;
  if (
    Math.abs(w / h - 1.36) > 0.01 ||
    w < 300 ||
    data.length !== w * h * 4 ||
    Math.abs(sign) !== 1 ||
    !Number.isFinite(cut) ||
    cut <= 0 ||
    cut > 255
  )
    throw Error("관찰 장면을 확인하세요.");
  return geometry.map(([cx, cz, angle], index) => {
    const u = angle * radians,
      c = Math.cos(u),
      s = Math.sin(u);
    return mirror.map((_, j) => {
      const a = location(cx, cz, sign, j);
      let ready = 0,
        all = 0;
      for (let t = -19; t <= 19; t++)
        for (let v = -57; v <= 57; v++) {
          const l = t / 19,
            r = v / 57;
          if (l * l + r * r > 1) continue;
          const p = location(cx + l * 0.2 * c - r * 0.7 * s, cz + l * 0.2 * s + r * 0.7 * c, sign, j);
          const x = Math.floor(w * 0.5 + h * p.x),
            y = Math.floor(h * (0.5 + p.y));
          if (x >= w || x < 0 || y >= h || y < 0) continue;
          const k = 4 * (y * w + x);
          const g = data[k + 1],
            r1 = data[k],
            b = data[k + 2];
          const ok = index === 0 ? g - Math.max(r1, b) : Math.min(r1, b) - g;
          if (ok >= cut) ready++;
          all++;
        }
      return { x: w * 0.5 + a.x * h, y: h * (0.5 + a.y), axis: index, side: j, rate: all ? ready / all : 0 };
    });
  });
}
export function visibleRatio(current: Maps, ref: Maps, sign: number) {
  const unused = sign > 0 ? 2 : 1,
    opposite = 3 - unused;
  const total = (set: Maps, i: number) => set[i].reduce((a, b) => a + b.rate, 0) / 6;
  const [green, pink, extra] = [0, opposite, unused].map((i) =>
    total(ref, i) > 0.05 ? total(current, i) / total(ref, i) : null,
  );
  return {
    green,
    pink,
    extra,
    delta: green !== null && pink !== null ? green - pink : null,
    minimum: Math.min(...ref.map((_, j) => total(ref, j))),
  };
}
