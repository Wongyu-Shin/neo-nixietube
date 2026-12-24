export const EPS = 8.8541878188;
const v = (l: number) => (2 * Math.PI * EPS) / l;
const even = (v: number) => 2 * Math.ceil(v / 2);
function lead(L: number, D: number, a: number) {
  const n = even(Math.min(112, Math.max(6, L / (0.84 * a))));
  const b = L / 2;
  // More intervals near the ends.
  const c = Array.from(
    { length: n + 1 },
    (_, i) => b * (1 - (0.62 * ((2 * i) / n - 1) + 0.38 * Math.sin(Math.PI * (i / n - 0.5)))),
  );
  const h = c.slice(0, n).map((z, i) => z - c[i + 1]);
  const nodes = h.map((w, i) => c[i] - 0.5 * w);
  function kern(dx: number, r: number) {
    return Math.asinh(dx / r);
  }
  function primitive(dx: number) {
    return kern(dx, a) - kern(dx, D - a);
  }
  function item(i: number, z: number) {
    return (primitive(z - c[i + 1]) - primitive(z - c[i])) / h[i];
  }
  const matrix = nodes.map((y, i) => {
    const z = i === 0 ? L : i === n - 1 ? 0 : y;
    return Float64Array.from(nodes, (_, j) => item(j, z));
  });
  let q = Float64Array.from(h, (w) => w / L);
  const buf = q.slice();
  for (let k = 0; k < 50; k++) {
    let sum = 0;
    for (let i = 0; i < n; ++i) {
      let value = 0;
      for (let j = 0; j < n; ++j) value += matrix[i][j] * q[j];
      buf[i] = q[i] / value;
      sum += buf[i];
    }
    for (let i = 0; i < n; ++i) q[i] = buf[i] / sum;
  }
  const zones = 2048;
  let lowest = Infinity,
    at = 0;
  for (let z = 0; z < zones; z++) {
    const lo = (z * L) / zones,
      hi = ((z + 1) * L) / zones;
    let m = 0;
    for (let i = 0; i < n; i++) {
      m += q[i] * item(i, nodes[i] < (lo + hi) / 2 ? hi : lo);
    }
    if (m < lowest) {
      lowest = m;
      at = lo;
    }
  }
  return { limit: v(lowest), at, n, weights: Array.from(q), nodes, h };
}
export function wires(L: number, D: number, a: number) {
  if (
    ![L, D, a].every(Number.isFinite) ||
    L < 0.5 ||
    L > 40 ||
    a < 0.01 ||
    a > 0.16 ||
    D <= 2 * a ||
    D > 25 ||
    D < 0.4
  )
    throw Error("전선 길이와 간격을 확인하세요.");
  const F = (2 / L) * (Math.asinh(L / D) - L / (Math.hypot(D, L) + D));
  const A = (2 / L) * (Math.log((2 * L) / a) - 1 + (4 * a) / (Math.PI * L));
  const low = v(A - F);
  const long = (Math.PI * EPS * L) / Math.acosh(D / 2 / a);
  const axis = lead(L, D, a);
  return { low, high: axis.limit, long, axis };
}
