import water from "./water.json";
export type Pt = { x: number; y: number };
export type Box = { width: number; height: number };
const diff = (a: Pt, b: Pt) => ({ x: a.x - b.x, y: a.y - b.y });
const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
export const distance = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
export const between = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
export function measure(pts: Pt[], diameter = 2) {
  if (pts.length !== 6 || !pts.every((p) => Number.isFinite(p.x + p.y))) return;
  const [a, b, c, d, l, r] = pts;
  const u = diff(b, a),
    len = distance(b, a);
  if (len < 8 || u.x <= 0 || Math.abs(u.y) > 0.35 * u.x || !(diameter > 0)) return;
  const h = { x: u.x / len, y: u.y / len };
  const v = { x: h.y, y: -h.x };
  const base = dot(diff(a, c), v);
  const L = dot(diff(r, l), h),
    H = dot(diff(d, a), v);
  if (base < 6 || L < 1 || H < 1 || dot(diff(d, l), h) < 0 || dot(diff(r, d), h) < 0) return;
  return {
    base,
    mm: diameter / base,
    w: (diameter * L) / base,
    h: (diameter * H) / base,
    slope: (Math.atan2(u.y, u.x) * 180) / Math.PI,
  };
}

export function spacing(outer: number, gap: number, diameter = 2) {
  // The average visible diameter is half of outer span less the gap.
  if (!(gap >= 0 && outer > gap && diameter > 0)) return;
  return (diameter * (outer + gap)) / (outer - gap);
}

export function sag(span = 30, young = 496, density = 2.2, ul = 28) {
  const I = (Math.PI * (2 ** 4 - 1)) / 64;
  const q = ((3 * Math.PI) / 4) * density * 1e-6 * 9.80665;
  const F = (ul * 0.0009982 * 9.80665) / 2000;
  return { self: (5 * q * span ** 4) / (384 * young * I), water: (F * span ** 3) / (48 * young * I) };
}

type Item = (typeof water.data)[number];
type Triple = [number, number, number];
const triple = (a: number, b: number, c: number): Triple => [a, b, c];
const val = (d: Item) => triple(d.p, d.w, d.h);
const product = (x: Triple, y: Triple) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
const cross = (x: Triple, y: Triple) =>
  triple(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]);
const less = (a: Triple, b: Triple) => a[0] <= b[0] && a[1] <= b[1] && a[2] <= b[2];
type Plane = [Triple, number];
type Cell = { nodes: Item[]; lo: Triple; hi: Triple; axes: Triple[]; first: Triple };
function cells(): Cell[] {
  const output: Cell[] = [];
  const lookup = new Map(water.data.map((d) => [[d.v, d.p.toFixed(1), d.a].join(), d]));
  const node = ([v, p, a]: number[]) => lookup.get([v, p.toFixed(1), a].join())!;
  // Kuhn triangulation. Sort the three normalised coordinates in every
  // possible order. Adjacent boxes share exactly the same face diagonal.
  for (let v = 20; v < 36; v += 2)
    for (let j = 0; j < 2; j++)
      for (let a = 100; a < 120; a += 4) {
        for (const order of [
          [0, 1, 2],
          [0, 2, 1],
          [1, 2, 0],
          [1, 0, 2],
          [2, 0, 1],
          [2, 1, 0],
        ]) {
          const at = [v, 2.6 + j * 0.1, a];
          const nodes = [node(at)];
          for (const i of order) {
            at[i] += [2, 0.1, 4][i];
            nodes.push(node(at));
          }
          const vs = nodes.map(val),
            first = vs[0],
            lo = triple(0, 0, 0),
            hi = triple(0, 0, 0);
          const axes = [0, 1, 2].map((i) => {
            lo[i] = Math.min(...vs.map((v) => v[i]));
            hi[i] = Math.max(...vs.map((v) => v[i]));
            return triple(vs[1][i] - first[i], vs[2][i] - first[i], vs[3][i] - first[i]);
          });
          output.push({ nodes, first, lo, hi, axes });
        }
      }
  return output;
}
const mesh = cells();
export function invert(width: number, height: number, pMin = 2.6, pMax = 2.8, error = 0.08) {
  if (
    !(width > 0 && height > 0 && pMin <= pMax && error >= 0) ||
    ![width, height, pMin, pMax, error].every(Number.isFinite)
  )
    return;
  const lower = triple(pMin, width - error, height - error),
    upper = triple(pMax, width + error, height + error);
  let parts = 0;
  const low = triple(Infinity, Infinity, Infinity),
    high = triple(-Infinity, -Infinity, -Infinity);
  for (const { nodes, first, lo, hi, axes } of mesh) {
    if (!less(lower, hi) || !less(lo, upper)) continue;
    // Lambda = [1-u-v-w,u,v,w]. Four simplex faces and six measurement
    // bounds. Every bounded linear extremum occurs at a vertex.
    const planes: Plane[] = [
      [[-1, 0, 0], 0],
      [[0, -1, 0], 0],
      [[0, 0, -1], 0],
      [[1, 1, 1], 1],
    ];
    axes.forEach((a, i) => planes.push([a, upper[i] - first[i]], [[-a[0], -a[1], -a[2]], first[i] - lower[i]]));
    let hit = false;
    for (let i = 0; i < 8; i++)
      for (let j = i + 1; j < 9; j++)
        for (let k = j + 1; k < 10; k++) {
          const [a, x] = planes[i],
            [b, y] = planes[j],
            [c, z] = planes[k];
          const u = cross(b, c),
            d = product(u, a);
          if (Math.abs(d) < 1e-12) continue;
          const v = cross(c, a),
            w = cross(a, b);
          const q = triple(0, 0, 0);
          for (let l = 0; l < 3; l++) q[l] = (x * u[l] + y * v[l] + z * w[l]) / d;
          if (!planes.every(([n, t]) => product(n, q) <= t + 1e-9)) continue;
          hit = true;
          const weights = [1 - q[0] - q[1] - q[2], ...q];
          (["v", "a", "p"] as const).forEach((name, i) => {
            const f = nodes.reduce((sum, r, m) => sum + weights[m] * r[name], 0);
            low[i] = Math.min(low[i], f);
            high[i] = Math.max(high[i], f);
          });
        }
    if (hit) parts++;
  }
  return parts
    ? { low, high, parts, edge: low[0] < 20.00001 || low[1] < 100.00001 || high[0] > 35.99999 || high[1] > 119.99999 }
    : undefined;
}

export function homeBill(items: number[], cap = 50000) {
  if (items.some((x) => !Number.isFinite(x) || x < 0 || x > 10000000) || items.length !== 5) return;
  const [tube, post, supplies, tools, print] = items;
  const net = tube ? Math.ceil(((tube + post) * 11) / 10) : 0;
  const start = net + supplies + tools + print;
  const total = Math.ceil((start * 115) / 100);
  return { net, start, total, left: cap - total };
}

export function perspective(distance: number, pMax = 2.8, halfSpan = 2.2) {
  if (distance === Infinity) return 0;
  if (!Number.isFinite(distance) || distance <= Math.max(halfSpan, 1 + pMax / 2)) return Infinity;
  // Pinhole camera on the horizontal plane tangent to the tube at its top.
  // The apparent diameter in focal-length units is 2d/(d²-1).
  const d = distance - pMax / 2;
  return (distance + halfSpan) / (d - 1 / d) - 1;
}
export function pitchBand(mode: string, outer: number, gap: number, pad: number) {
  if (mode === "unknown") return { low: 2.6, high: 2.8, p: undefined, edge: false };
  const p = spacing(outer, gap);
  if (p === undefined || !Number.isFinite(p) || !Number.isFinite(pad) || pad < 0) return;
  const low = Math.max(2.6, p - pad),
    high = Math.min(2.8, p + pad);
  if (low > high + 1e-8) return;
  return { low: Math.min(low, high), high, p, edge: p - pad < 2.6 - 1e-8 || p + pad > 2.8 + 1e-8 };
}
