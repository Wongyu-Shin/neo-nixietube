import plate from "./round.json";
import cuts from "./cuts.json";

export type Scope = "set" | "loose" | "all";
export type Reference = { stop: number; focus: number; gap: number; scale: number; values: number[] };
export function library(stop: number, focus: number, mode: Scope) {
  const rows: Reference[] = [];
  for (const [i, ap] of plate.stops.entries()) {
    if (mode !== "all" && ap !== stop) continue;
    for (const [j, f] of plate.focus.entries()) {
      if (mode === "set" && f !== focus) continue;
      for (const [k, gap] of plate.h.entries()) {
        for (const scale of plate.scales) {
          if (mode === "set" && scale !== 1) continue;
          const ids = plate.sites.map((site) => plate.x.findIndex((x) => Math.abs(x - site * scale) < 1e-6));
          if (ids.includes(-1)) throw Error("밝기 기준표의 위치가 맞지 않습니다.");
          const values = ids.map((id) => plate.cube[i][j][k][id]);
          rows.push({ stop: ap, focus: f, gap, scale, values });
        }
      }
    }
  }
  return rows;
}
export const profile = (name: string, stop: number, focus: number) => {
  const row = cuts.rows.find((r) => r.case === name && r.stop === stop && r.focus === focus);
  if (!row) throw Error("관찰 조건을 찾지 못했습니다.");
  return row.profile.map((v) => v[2]);
};
function positive(x: number) {
  return Math.max(0, x);
}
export function dot(a: number[], b: number[]) {
  return a.reduce((sum, z, i) => sum + z * b[i], 0);
}
function fail(): never {
  throw Error("두 계산 결과가 일치하지 않습니다. 원자료와 판독 조건을 확인하세요.");
}
export type Witness = ReturnType<typeof contrast>;
/** Minimum L-infinity distance to the convex hull of sampled rigid profiles,
 * with uncertain gain and offset. The nonnegative weights except the first
 * sum to at most one. Slack variables are the initial basis. The final
 * witness and mixture are checked directly against the original data. */
export function contrast(rows: Reference[], y: number[], gain: number, black: number) {
  const n = y.length;
  if (
    !rows.length ||
    n !== 6 ||
    !y.every((x) => Number.isFinite(x) && Math.abs(x) < 2000) ||
    !(gain >= 0 && gain <= 0.5) ||
    !(black >= 0 && black <= 100)
  )
    throw Error("여섯 곳의 밝기와 허용 오차를 확인하세요.");
  const vertices = rows.flatMap((row, i) =>
    (gain ? [1 - gain, 1 + gain] : [1]).flatMap((s) =>
      (black ? [-black, black] : [0]).map((b) => ({ i, s, b, values: row.values.map((z) => s * z + b) })),
    ),
  );
  const first = vertices[0].values;
  const bound = Math.max(...y.map((v, i) => Math.abs(first[i] - v))) + 1;
  const m = 2 * n + 1,
    size = vertices.length,
    zIndex = size - 1,
    total = m + size;
  const rhs = Float64Array.from([
    ...y.map((v, i) => bound + v - first[i]),
    ...y.map((v, i) => bound + first[i] - v),
    1,
  ]);
  const basis = Int32Array.from({ length: m }, (_, j) => size + j);
  const basic = new Uint8Array(total);
  const inv = Array.from({ length: m }, (_, i) => {
    const a = new Float64Array(m);
    a[i] = 1;
    basic[basis[i]] = 1;
    return a;
  });
  const col = new Float64Array(m);
  function fill(j: number) {
    col.fill(0);
    if (j >= size) col[j - size] = 1;
    else if (j === zIndex) col.fill(1, 0, 2 * n);
    else {
      for (let k = 0; k < n; k++) {
        col[k] = vertices[j + 1].values[k] - first[k];
        col[k + n] = -col[k];
      }
      col[2 * n] = 1;
    }
  }
  const x = rhs.slice(),
    d = new Float64Array(m);
  for (let iteration = 0; iteration < 1000; iteration++) {
    const k = basis.indexOf(zIndex);
    let best = -2e-10,
      enter = -1;
    for (let j = 0; j < total; j++) {
      if (basic[j]) continue;
      let price = j === zIndex ? -1 : 0;
      if (k >= 0) {
        const dual = inv[k];
        if (j >= size) price += dual[j - size];
        else {
          price += dual[2 * n];
          for (let t = 0; t < n; t++)
            price += (dual[t] - dual[t + n]) * (vertices[j + 1].values[t] - first[t]);
        }
      }
      if (price < best) {
        best = price;
        enter = j;
        if (iteration >= 80) break;
      }
    }
    if (enter < 0) {
      if (k < 0) fail();
      const w = y.map((_, i) => inv[k][n + i] - inv[k][i]);
      const weights = new Float64Array(size);
      let left = 1;
      for (let i = 0; i < m; i++) {
        if (x[i] < -1e-6) fail();
        if (basis[i] < zIndex) {
          weights[basis[i] + 1] = positive(x[i]);
          left -= positive(x[i]);
        }
      }
      if (left < -1e-6) fail();
      weights[0] = positive(left);
      const values = y.map(() => 0);
      const parts = new Map<number, number>();
      let power = 0,
        offset = 0;
      for (const [i, v] of vertices.entries()) {
        if (!weights[i]) continue;
        const amount = weights[i] * v.s;
        for (let j = 0; j < n; j++) values[j] += weights[i] * v.values[j];
        parts.set(v.i, (parts.get(v.i) ?? 0) + amount);
        power += amount;
        offset += weights[i] * v.b;
      }
      const score = dot(w, y);
      const edge = Math.max(...rows.map((row) => dot(w, row.values)));
      const maximum = edge + gain * Math.abs(edge) + black * Math.abs(w.reduce((s, v) => s + v, 0));
      const error = Math.max(...values.map((a, i) => Math.abs(a - y[i])));
      if (
        !Number.isFinite(error + maximum + score) ||
        Math.abs(error - score + maximum) > 3e-6 ||
        Math.abs(bound - x[k] - error) > 3e-6 ||
        Math.abs(power - 1) > gain + 1e-7 ||
        Math.abs(offset) > black + 1e-7 ||
        w.reduce((s, v) => s + Math.abs(v), 0) > 1 + 1e-7
      )
        fail();
      const atoms = Array.from(parts, ([i, q]) => ({ ...rows[i], weight: q / power })).sort(
        (a, b) => b.weight - a.weight,
      );
      return { power, offset, values, error, score, maximum, w, atoms, iteration };
    }
    fill(enter);
    let out = -1,
      limit = Infinity;
    for (let i = 0; i < m; i++) {
      let u = 0;
      for (let j = 0; j < m; j++) u += inv[i][j] * col[j];
      d[i] = u;
      if (u <= 2e-10) continue;
      const candidate = positive(x[i]) / u;
      if (
        candidate < limit - 1e-11 ||
        (Math.abs(candidate - limit) < 1e-11 && (out < 0 || basis[i] < basis[out]))
      ) {
        out = i;
        limit = candidate;
      }
    }
    if (out < 0) fail();
    const row = inv[out];
    for (let j = 0; j < m; j++) row[j] /= d[out];
    for (let i = 0; i < m; i++) {
      if (i !== out) for (let j = 0; j < m; j++) inv[i][j] -= row[j] * d[i];
      x[i] = 0;
      for (let j = 0; j < m; j++) x[i] += inv[i][j] * rhs[j];
    }
    basic[basis[out]] = 0;
    basis[out] = enter;
    basic[enter] = 1;
  }
  fail();
}
