import { linearMax, Unbounded, type Plane } from "./linear";
import { interval, type Sample } from "./charge";

type Family = { a: number[]; b: number; poly: Float64Array[] };
type Window = { l: number; r: number; depth: number };
type Band = { l: number; r: number; low: number; high: number };
const step = (q: number) => (q === 1 ? 1 : -Math.log(q) / (1 - q));
export const lifetime = (q: number, d: number) => (q === 1 ? Infinity : -d / Math.log(q));

/** After eliminating the metal potential, equal cadence makes each row a
 * polynomial in q=exp(-dt/tau) times the average retained at birth. */
export function polynomials(s: Sample, y: number[][], two: boolean): Family[] {
  const result: Family[] = [],
    step = s.dt[0],
    n = two ? 2 : 1;
  if (
    !step ||
    s.dt.some((t) => Math.abs(t - step) > 1e-8) ||
    s.t.length !== y.length ||
    y.some((row) => row.length !== 3 || !row.every(Number.isFinite))
  )
    throw Error("시각과 전하 형식을 확인하세요.");
  const r = s.radius.map((v) => v * v);
  const part = r.slice(1).map((x, i) => {
    const u = r[i] - x;
    return u > 0 ? Math.min(1, Math.max(0, (r[0] / 2 - x) / u)) : 0;
  });
  for (let i = 0; i < s.t.length; i++) {
    const c = s.c[i],
      t = s.t[i] / s.t[s.t.length - 1],
      d = s.basis[s.pose[i]];
    for (let j = 0; j < 3; j++) {
      const k = (j + 1) % 3,
        a = Array(6).fill(0),
        scale = Math.abs(c[j]) + Math.abs(c[k]);
      if (Math.min(Math.abs(c[j]), Math.abs(c[k])) < 1e-9) throw Error("금속 전압을 구분할 수 없습니다.");
      a[j] = c[k] / scale;
      a[k] = -c[j] / scale;
      a[3 + j] = t * a[j];
      a[3 + k] = t * a[k];
      const b = y[i][j] * a[j] + y[i][k] * a[k];
      const deg = Math.ceil(s.t[i] / step + 1);
      const poly = Array.from({ length: n }, () => new Float64Array(deg));
      for (let l = 0; l < d.length; l++) {
        const age = (s.t[i] - s.epoch[l]) / step;
        if (age < -1e-8) continue;
        const g = Math.round(age);
        if (g >= deg || Math.abs(g - age) > 1e-8) throw Error("같은 시간 간격이 필요합니다.");
        const v = a[j] * d[l][j] + a[k] * d[l][k];
        poly[0][g] += two ? v * part[l] : v;
        if (two) poly[1][g] += v * (1 - part[l]);
      }
      result.push({ a, b, poly });
    }
  }
  return result;
}

function extrema(rows: Family[], l: number, r: number, delta: number) {
  const n = rows[0].poly.length;
  const co = rows.map(({ poly }) => {
    const u: number[] = [],
      v: number[] = [],
      e: number[] = [];
    for (const p of poly) {
      let a = 0,
        b = 0,
        w = 0;
      for (let j = p.length - 1; j >= 0; j--) {
        a = a * l + p[j];
        b = b * r + p[j];
        if (j >= 2) w = w * r + j * (j - 1) * Math.abs(p[j]);
      }
      u.push(a);
      v.push(b);
      e.push((w * (r - l) ** 2) / 8);
    }
    return { x: [...u, ...v], err: [...e, ...e] };
  });
  const signs =
    n === 1
      ? [[1], [-1]]
      : [
          [1, 1],
          [-1, 1],
          [1, -1],
          [-1, -1],
        ];
  let low = Infinity,
    high = -Infinity;
  for (const sign of signs) {
    const dir = sign.concat(sign);
    const c: Plane[] = dir.map((_, j) => ({
      a: Array.from({ length: 6 + 2 * n }, (_, i) => (i === 6 + j ? -1 : 0)),
      b: 0,
    }));
    const q = [0, 0, 0, 0, 0, 0, ...dir.map((x) => x / n)];
    for (let i = 0; i < rows.length; i++) {
      const { a, b } = rows[i],
        { x, err } = co[i];
      c.push({ a: [...a, ...x.map((t, j) => dir[j] * t - err[j])], b: b + delta });
      c.push({ a: [...a.map((k) => -k), ...x.map((t, j) => -dir[j] * t - err[j])], b: -b + delta });
    }
    function max(objective: number[]) {
      try {
        return linearMax(c, objective);
      } catch (e) {
        if (e instanceof Unbounded) return Infinity;
        throw e;
      }
    }
    const hi = max(q);
    if (hi === null) continue;
    const neg = max(q.map((v) => -v));
    if (neg === null) throw Error("양 끝의 해가 일치하지 않습니다.");
    low = Math.min(low, -neg);
    high = Math.max(high, hi);
  }
  return { low, high };
}

export function* enclose(s: Sample, y: number[][], fc: number, two: boolean, tolerance = 0.002, max = 450) {
  if (!(fc > 0.0002) || !Number.isFinite(fc) || !(tolerance > 0)) throw Error("오차 한도가 너무 작습니다.");
  const rows = polynomials(s, y, two);
  const d = s.dt[0],
    delta = fc / 1000;
  const tail = extrema(rows, 0, 0, delta - 1e-7);
  const parts: Band[] = [];
  let count = 1,
    min = Infinity,
    maxSeen = -Infinity,
    outerMin = Infinity,
    outerMax = -Infinity;
  if (tail.low < -1e-6 && tail.high > 1e-6 && Number.isFinite(tail.low) && Number.isFinite(tail.high))
    return {
      kind: "both" as const,
      count,
      min: -Infinity,
      max: Infinity,
      lo: -Infinity,
      hi: Infinity,
      parts,
    };
  function feasible(q: number) {
    if (!q) return;
    const w = interval(s, y, lifetime(q, d), fc, two);
    if (w) {
      min = Math.min(min, w.low);
      maxSeen = Math.max(maxSeen, w.high);
    }
  }
  const split = [0, 0.1, 0.25, 0.45, 0.6, 0.75, 0.83, 0.9, 0.94, 0.96, 0.975, 0.99, 0.995, 0.998, 1];
  split.forEach(feasible);
  const work: Window[] = split.slice(1).map((r, j) => ({ l: split[j], r, depth: 0 }));
  let closed = true;
  while (work.length) {
    const { l, r, depth } = work.pop()!;
    const z = extrema(rows, l, r, delta + 2e-9);
    if (++count % 5 === 0) yield count;
    if (z.low > z.high) continue;
    const mid = (l + r) / 2;
    feasible(mid);
    const low = z.low * step(z.low < 0 ? l : r),
      high = z.high * step(z.high > 0 ? l : r);
    const ready = Number.isFinite(min) && low >= min - tolerance && high <= maxSeen + tolerance;
    if (!ready && depth < 19 && count < max) {
      work.push({ l, r: mid, depth: depth + 1 }, { l: mid, r, depth: depth + 1 });
    } else {
      if (!ready) closed = false;
      parts.push({ l, r, low, high });
      outerMin = Math.min(outerMin, low);
      outerMax = Math.max(outerMax, high);
    }
  }
  if (outerMin > min + 2e-7 || outerMax < maxSeen - 2e-7) throw Error("수치 검산에 실패했습니다.");
  const kind = !parts.length ? "none" : closed ? "bounded" : "open";
  return { kind, count, min, max: maxSeen, lo: outerMin, hi: outerMax, parts };
}
export type Envelope = ReturnType<typeof enclose> extends Generator<number, infer T, unknown> ? T : never;
