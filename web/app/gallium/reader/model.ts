import reader from "../reader.json";
import controls from "../reader-check.json";

export const cases = controls;
export const modes = { one: [2], fit: [0, 2], three: [0, 2, 4], all: [0, 1, 2, 3, 4] };
export type Mode = keyof typeof modes;
export const shifts = [0, -0.2, 0.2];
export const times = reader.moving.rows.filter((v) => v.x === 0 && v.contact === 0).map((v) => v.t);
export const contacts = ["0 mm", "0.5 mm", "개방"];
export type Interval = [number, number];
type Vec = number[];
type Data = { n: Vec; v: number; e: number };
type Group = { t: number; edge: number; dx: number; rows: typeof reader.moving.rows; si: number };
export const depths = { moving: 6, medium: 3, near: 2, thin: 1.4 };
export type Depth = keyof typeof depths;
export type Setup = {
  depth: Depth;
  mode: Mode;
  shift: number | null;
  sign: 1 | -1;
  t: number | null;
  edge: number | null;
};
export const nominal: Setup = { depth: "moving", mode: "three", shift: 0, sign: 1, t: null, edge: null };

const bank = (Object.keys(depths) as Depth[]).flatMap((depth) =>
  reader[depth].rows
    .filter((v) => v.x === 0)
    .flatMap((v) => {
      const rows = reader[depth].rows
        .filter((w) => w.contact === v.contact && w.t === v.t)
        .sort((a, b) => a.x - b.x);
      return shifts.map((dx, si) => ({ depth, t: v.t, edge: v.contact, dx, rows, si }));
    }),
);

function crossed([a, b, c]: Vec, [d, e, f]: Vec) {
  return [b * f - c * e, c * d - a * f, a * e - b * d];
}
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: Vec) => Math.hypot(...a);

// A bounded polyhedron in the three physical charges. All measurement rows
// are independent strips. The last face M=0 contributes one planar boundary.
// The first three rows at a pose must span R^3 before any hull is reported.
export function vertices(rows: Data[]) {
  const clip = { n: [1, 0, 0], v: 0, e: 0 };
  const planes = [...rows, clip];
  const vertices: Vec[] = [];
  let rank = false;
  for (let i = 0; i < planes.length - 2; i++) {
    const a = planes[i];
    for (let j = i + 1; j < planes.length - 1; j++) {
      const b = planes[j],
        az = crossed(a.n, b.n);
      for (let k = j + 1; k < planes.length; k++) {
        const c = planes[k],
          det = dot(c.n, az);
        if (Math.abs(det) <= 1e-12 * norm(a.n) * norm(b.n) * norm(c.n)) continue;
        if (c !== clip) rank = true;
        const ax = crossed(b.n, c.n),
          ay = crossed(c.n, a.n);
        for (let mask = 0; mask < (c.e === 0 ? 4 : 8); mask++) {
          const x = (a.v + (mask & 1 ? a.e : -a.e)) / det;
          const y = (b.v + (mask & 2 ? b.e : -b.e)) / det;
          const z = (c.v + (mask & 4 ? c.e : -c.e)) / det;
          const v = [
            ax[0] * x + ay[0] * y + az[0] * z,
            ax[1] * x + ay[1] * y + az[1] * z,
            ax[2] * x + ay[2] * y + az[2] * z,
          ];
          if (v[0] < -1e-8) continue;
          if (c === clip || v[0] < 1e-9) v[0] = 0;
          let ok = true;
          for (const p of rows) {
            if (Math.abs(dot(p.n, v) - p.v) > p.e + 1e-9) {
              ok = false;
              break;
            }
          }
          if (ok) vertices.push(v);
        }
      }
    }
  }
  if (!rank) throw RangeError("independent channels required");
  return vertices;
}

function span(points: Vec[], f: (q: Vec) => number): Interval {
  let lo = Infinity,
    hi = -Infinity;
  for (const q of points) {
    const v = f(q);
    lo = Math.min(lo, v);
    hi = Math.max(hi, v);
  }
  return [lo, hi];
}

export function ratio(points: Vec[]): Interval | null {
  // H/M is monotone or constant on each edge for M>0.
  const positive = points.filter(([m]) => m > 0);
  if (!positive.length) return null;
  const range = span(positive, ([m, h]) => h / m);
  for (const [m, h] of points)
    if (m === 0) {
      if (h < -1e-9) range[0] = -Infinity;
      if (h > 1e-9) range[1] = Infinity;
    }
  return range;
}
export function joinIntervals(pieces: Interval[]) {
  const result: Interval[] = [];
  for (const [a, b] of [...pieces].sort(([x], [y]) => x - y)) {
    const last = result.at(-1);
    if (last && a <= last[1] + 1e-9) last[1] = Math.max(last[1], b);
    else result.push([a, b]);
  }
  return result;
}

function reduce(g: Group, values: number[][], e: number, o: Setup) {
  const planes = modes[o.mode].flatMap((x) =>
    g.rows[x].pads[g.si].map((n, i) => ({ n, v: values[x][i] * o.sign, e })),
  );
  const v = vertices(planes);
  if (!v.length) return null;
  const predict = (n: Vec) => span(v, (q) => dot(n, q) * o.sign);
  return {
    time: g.t,
    edge: g.edge,
    dx: g.dx,
    m: span(v, (q) => q[0]),
    h: span(v, (q) => q[1]),
    d: span(v, (q) => q[2] * o.sign),
    f: ratio(v),
    forecast: g.rows[4].pads[g.si].map(predict),
    remaining: span(v, (q) => dot(g.rows[2].Q, q)),
    patch: span(v, (q) => dot(g.rows[2].local, q)),
  };
}

export function infer(v: number[][], e: number, opt: Setup = nominal) {
  if (
    !Number.isFinite(e) ||
    e < 0 ||
    v.length !== 5 ||
    !(opt.mode in modes) ||
    ![1, -1].includes(opt.sign) ||
    modes[opt.mode].some((x) => v[x]?.length !== 3 || !v[x].every(Number.isFinite))
  )
    throw RangeError("pC");
  const selected = bank.filter(
    (g) =>
      g.depth === opt.depth &&
      (opt.t === null || opt.t === g.t) &&
      (opt.edge === null || opt.edge === g.edge) &&
      (opt.shift === null || opt.shift === g.dx),
  );
  if (!selected.length) throw RangeError("calibration");
  const fits = selected.map((g) => reduce(g, v, e, opt)).filter((g) => g !== null);
  const ranges = joinIntervals(fits.flatMap((r) => (r.f ? [r.f] : [])));
  const unite = (f: (v: (typeof fits)[number]) => Interval) => joinIntervals(fits.map(f));
  return {
    fits,
    ranges,
    n: selected.length,
    zero: fits.some((q) => q.m[0] === 0),
    m: unite((q) => q.m),
    h: unite((q) => q.h),
    d: unite((q) => q.d),
    forecast: [0, 1, 2].map((i) => unite((q) => q.forecast[i])),
    left: unite((q) => q.remaining),
    local: unite((q) => q.patch),
  };
}

export function exportFit(result: ReturnType<typeof infer>, v: number[][], e: number, o: Setup) {
  const header = [
    "mode",
    "depth_mm",
    "first_wall",
    "input_dx",
    "input_t",
    "input_edge",
    "abs_error_pC",
    ...modes[o.mode].flatMap((x) => ["A", "B", "C"].map((p) => p + "_" + x + "mm_pC")),
    "dx_mm",
    "scaled_ms_per_mm",
    "edge_mm",
    "M_low",
    "M_high",
    "H_low",
    "H_high",
    "D_low",
    "D_high",
    "f_min",
    "f_max",
    "M_zero_possible",
    "A4_low",
    "A4_high",
    "B4_low",
    "B4_high",
    "C4_low",
    "C4_high",
  ];
  const input = [
    o.mode,
    depths[o.depth],
    o.sign === 1 ? "negative" : "positive",
    o.shift ?? "all",
    o.t ?? "all",
    o.edge === null ? "all" : [0, 0.5, "open"][o.edge],
    e,
    ...modes[o.mode].flatMap((x) => v[x]),
  ];
  const body = result.fits.map((r) => [
    ...input,
    r.dx,
    r.time,
    [0, 0.5, "open"][r.edge],
    ...r.m,
    ...r.h,
    ...r.d,
    ...(r.f ?? ["", ""]),
    r.m[0] === 0,
    ...r.forecast.flat(),
  ]);
  return (
    [
      header,
      ...(body.length ? body : [[...input, "no_fit", ...Array(header.length - input.length - 1).fill("")]]),
    ]
      .map((a) => a.join(","))
      .join("\r\n") + "\r\n"
  );
}

import audit from "../reader-audit.json";
export const delayed = (name: Depth, kind: string) => {
  const r = audit.find((a) => a.depth_mm === depths[name] && a.case === kind);
  if (!r) throw RangeError("unknown case");
  return [
    [r.A0, r.B0, r.C0],
    [r.A1, r.B1, r.C1],
    [r.A2, r.B2, r.C2],
    [r.A3, r.B3, r.C3],
    [r.A4, r.B4, r.C4],
  ];
};
