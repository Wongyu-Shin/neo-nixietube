import columns from "./columns.json";

export type Channel = 0 | 1;
export type Table = {
  axis: number[];
  values: Float32Array;
  group: Uint8Array;
  site: Float64Array;
  count: number;
  channel: Channel;
};
export function table(buffer: ArrayBuffer, channel: Channel, nominal = false): Table {
  const meta = columns.channels[channel];
  const n = meta.sites.length;
  const size = n * meta.blocks.length;
  if (buffer.byteLength !== 4 * size * columns.x.length)
    throw Error("전기장 계수 파일의 크기가 맞지 않습니다.");
  const count = nominal ? n : size;
  const view = new DataView(buffer);
  const values = new Float32Array(count * columns.x.length);
  for (let j = 0; j < values.length; j++) {
    const z = view.getFloat32(4 * j, true);
    if (!Number.isFinite(z) || Math.abs(z) > 4) throw Error("전기장 계수가 범위를 벗어났습니다.");
    values[j] = z;
  }
  const [a, b] = meta.blocks[0].count;
  return {
    axis: columns.x,
    values,
    count,
    channel,
    group: Uint8Array.from({ length: count }, (_, j) => (j % n < a ? 0 : j % n < a + b ? 1 : 2)),
    site: Float64Array.from({ length: count }, (_, j) => meta.sites[j % n]),
  };
}
export type Bounds = readonly [number, number, number];
export const defaults: Bounds = [400, 200, 100];
export type Goal = "required" | "low" | "high" | "pos" | "neg";
export type Atom = { group: number; location: number; caseIndex: number; amount: number };
export type Certificate = {
  bound: number;
  gap: number;
  residual: number;
  weights: number[];
  used: number[];
  sites: Atom[];
  iterations: number;
};
export type Verdict = {
  required: Certificate;
  low?: Certificate;
  high?: Certificate;
  pos?: Certificate;
  neg?: Certificate;
};
const EPS = 2e-9;
function fail(): never {
  throw Error("경계를 검산하지 못했습니다. 원자료와 Python 판독기를 대조하세요.");
}

/** Revised simplex with a common slack. Its first objective is the greatest
 * error margin left after matching all readings. Thereafter this slack is
 * nonnegative and redundant. Constraints represent both signs of each
 * observation and three upper bounds on total absolute source strengths.
 * Result bounds are recomputed directly from the unmodified observations
 * and coefficients, never from the tableau objective.
 */
export function inspect(t: Table, y: number[], error: number, near = 5, budgets: Bounds = defaults): Verdict {
  const { axis, values, count, group, site } = t;
  const n = axis.length,
    m = 2 * n + 3,
    S = 2 * count,
    T = S + m;
  if (
    budgets.length !== 3 ||
    !budgets.every((v) => Number.isFinite(v) && v >= 0 && v <= 1e5) ||
    y.length !== n ||
    !y.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e6) ||
    !(error >= 0 && error <= 1e5) ||
    !(near >= 0 && near <= 26)
  )
    throw Error("관측값과 허용 범위를 확인하세요.");
  const rhs = Float64Array.from([...y.map((z) => z + error), ...y.map((z) => error - z), ...budgets]);
  const basis = Int32Array.from({ length: m }, (_, i) => S + i);
  const inv = Array.from({ length: m }, (_, j) => {
    const row = new Float64Array(m);
    row[j] = 1;
    return row;
  });
  const x = rhs.slice(),
    d = new Float64Array(m),
    u = new Float64Array(m);
  const p = new Float64Array(n);
  const active = new Uint8Array(T + 1);
  const cost = new Float64Array(T + 1);
  for (const j of basis) active[j] = 1;
  function weight(j: number, w: Float64Array) {
    let v = 0;
    const o = n * j;
    for (let k = 0; k < n; k++) v += w[k] * values[o + k];
    return v;
  }
  function price(goal: Goal) {
    u.fill(0);
    for (let i = 0; i < m; i++) {
      const c = cost[basis[i]];
      if (!c) continue;
      const a = inv[i];
      for (let k = 0; k < m; k++) u[k] += c * a[k];
    }
    let max = EPS,
      enter = -1;
    for (let k = 0; k < m; k++) {
      if (!active[S + k] && -u[k] > max) {
        max = -u[k];
        enter = S + k;
      }
    }
    for (let k = 0; k < n; k++) p[k] = u[k] - u[n + k];
    // No need to price the common slack once phase one has ended.
    if (goal === "required" && !active[T]) return fail();
    for (let j = 0; j < count; j++) {
      const f = weight(j, p),
        g = u[2 * n + group[j]];
      const a = cost[j] - f - g;
      if (!active[j] && a > max) {
        max = a;
        enter = j;
      }
      const b = cost[j + count] + f - g;
      if (!active[j + count] && b > max) {
        max = b;
        enter = j + count;
      }
    }
    return enter;
  }
  function direction(col: number) {
    if (col === T) {
      for (let i = 0; i < m; i++) d[i] = i < 2 * n ? 1 : 0;
    } else if (col >= S) {
      for (let i = 0; i < m; i++) d[i] = inv[i][col - S];
    } else {
      const j = col % count;
      const a = col < count ? 1 : -1;
      const off = n * j;
      const g = 2 * n + group[j];
      for (let i = 0; i < m; i++) {
        let v = 0;
        const row = inv[i];
        for (let k = 0; k < n; k++) v += (row[k] - row[n + k]) * values[off + k];
        d[i] = a * v + row[g];
      }
    }
  }
  function pivot(i: number, j: number) {
    const den = d[i];
    if (Math.abs(den) < 1e-12) return fail();
    const a = inv[i];
    for (let k = 0; k < m; k++) a[k] /= den;
    x[i] /= den;
    for (let r = 0; r < m; r++)
      if (r !== i) {
        const f = d[r];
        if (!f) continue;
        x[r] -= f * x[i];
        const z = inv[r];
        for (let k = 0; k < m; k++) z[k] -= f * a[k];
      }
    active[basis[i]] = 0;
    active[j] = 1;
    basis[i] = j;
  }
  function objective(goal: Goal) {
    cost.fill(0);
    if (goal === "required") {
      cost[T] = 1;
      return;
    }
    for (let j = 0; j < count; j++) {
      const h = group[j] === 0;
      const local = h || (group[j] === 1 && site[j] < near);
      if (h && (goal === "low" || goal === "high")) {
        cost[j] = goal === "low" ? -1 : 1;
        cost[j + count] = -cost[j];
      } else if (local && (goal === "pos" || goal === "neg")) cost[j + (goal === "neg" ? count : 0)] = -1;
    }
  }
  function certify(goal: Goal, iterations: number): Certificate {
    const used = [0, 0, 0],
      sites: Atom[] = [];
    let objective = 0;
    const fit = new Float64Array(n);
    for (let i = 0; i < m; i++) {
      const a = basis[i];
      if (a >= S) continue;
      const j = a % count,
        c = Math.max(0, x[i]),
        v = a < count ? c : -c;
      used[group[j]] += c;
      objective += c * cost[a];
      for (let k = 0; k < n; k++) fit[k] += v * values[n * j + k];
      if (c > 1e-7)
        sites.push({
          group: group[j],
          location: site[j],
          caseIndex: Math.floor(j / columns.channels[t.channel].sites.length),
          amount: v,
        });
    }
    let residual = 0,
      gain = 0,
      measured = 0;
    for (let i = 0; i < n; i++) {
      gain += Math.abs(p[i]);
      measured += p[i] * y[i];
      residual = Math.max(residual, Math.abs(y[i] - fit[i]));
    }
    const multiplier = [0, 0, 0];
    for (let j = 0; j < count; j++) {
      const v = weight(j, p);
      const h = group[j];
      multiplier[h] = Math.max(multiplier[h], cost[j] - v, cost[j + count] + v);
    }
    const charge = multiplier.reduce((z, v, i) => z + v * budgets[i], 0);
    const upper = measured + error * gain + charge;
    const bound =
      goal === "required"
        ? Math.max(0, (-measured - charge) / Math.max(1, gain))
        : goal === "high"
          ? upper
          : -upper;
    const gap = goal === "required" ? residual - bound : upper - objective;
    if (
      !(gap >= -2e-5 && gap < 0.001 && Number.isFinite(bound)) ||
      used.some((z, i) => z > budgets[i] + 1e-4) ||
      (goal !== "required" && residual > error + 1e-4)
    )
      return fail();
    return { bound, gap, residual, weights: Array.from(p), used, sites, iterations };
  }
  function solve(goal: Goal) {
    objective(goal);
    for (let step = 0; step <= 1800; step++) {
      // The discrepancy is nonnegative. Once it is already zero, the
      // identically zero dual certificate avoids a degenerate phase one.
      if (goal === "required" && x[basis.indexOf(T)] >= error - 1e-8) {
        p.fill(0);
        return certify(goal, step);
      }
      const col = price(goal);
      if (col < 0) return certify(goal, step);
      direction(col);
      let limit = Infinity;
      // Two-pass ratio test, preferring a larger pivot on a near tie.
      for (let i = 0; i < m; i++)
        if (d[i] > EPS && (goal !== "required" || basis[i] !== T)) {
          limit = Math.min(limit, (Math.max(0, x[i]) + 2e-9) / d[i]);
        }
      let r = -1;
      for (let i = 0; i < m; i++)
        if (
          d[i] > EPS &&
          (goal !== "required" || basis[i] !== T) &&
          x[i] <= limit * d[i] + 1e-12 &&
          (r < 0 || d[i] > d[r])
        )
          r = i;
      if (r < 0 || !Number.isFinite(limit)) return fail();
      pivot(r, col);
    }
    return fail();
  }
  let start = 0;
  for (let i = 1; i < 2 * n; i++) if (rhs[i] < rhs[start]) start = i;
  direction(T);
  pivot(start, T);
  const required = solve("required");
  if (required.bound > error + 1e-6) return { required };
  if (required.residual > error + 1e-6) return fail();
  return { required, low: solve("low"), high: solve("high"), pos: solve("pos"), neg: solve("neg") };
}
