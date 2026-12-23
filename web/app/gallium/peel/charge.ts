import samples from "./samples.json";
import electrical from "./electrical.json";
import { linearMax, type Plane } from "./linear";
export const cells = {
  hold: "분리 직후 60초 정지",
  moving: "멈추지 않음",
  thick: "1 mm 유리",
  offset: "중심이 0.10 mm 빗나감",
  void: "25 µm 공기층",
  compact: "작은 전극 · 276번 정지",
  split: "두 구역용 · 280번 정지",
};
export type Cell = keyof typeof cells;
export type Sample = typeof samples.hold;
export const series: Record<Cell, Sample> = samples;
export const grid = electrical.grid.map((v) => (v === "infinite" ? Infinity : Number(v)));
export const timeLabel = (v: number) => (Number.isFinite(v) ? Number(v.toFixed(2)) + "초" : "손실 없음");
export const headers = "frame,s,a_pc,b_pc,c_pc";

export function readCsv(file: string, s: Sample) {
  const lines = file
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  if (lines.shift()?.trim() !== headers) throw Error("첫 줄의 열 이름이 예제와 다릅니다.");
  if (lines.length !== s.t.length) throw Error("선택한 동작은 " + s.t.length + "개 시점이 필요합니다.");
  return lines.map((row, i) => {
    const fields = row.split(",").map((x) => x.trim());
    if (
      fields.length !== 5 ||
      fields.some(
        (x) => !/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(x) || !Number.isFinite(Number(x)),
      )
    )
      throw Error(i + 2 + "행에서 유한한 숫자 다섯 개를 찾지 못했습니다.");
    const [frame, t, ...values] = fields.map(Number);
    if (frame !== s.i[i] || Math.abs(s.t[i] - t) > 0.0001)
      throw Error(i + 2 + "행의 프레임 또는 시각이 다릅니다.");
    return values;
  });
}
export function csv(y: number[][], s: Sample) {
  return [headers, ...s.t.map((t, i) => [s.i[i], t, ...y[i]].join(","))].join("\n") + "\n";
}
export function zones(s: Sample, tau: number) {
  if (!(tau > 0)) throw Error("시간은 양수여야 합니다.");
  const square = s.radius.map((r) => r * r),
    half = square[0] / 2;
  const total = s.t.map(() => [0, 0, 0]),
    inner = s.t.map(() => [0, 0, 0]);
  for (let i = 0; i < s.t.length; i++) {
    const d = s.basis[s.pose[i]];
    for (let j = 0; j < d.length; j++) {
      const age = s.t[i] - s.epoch[j];
      if (age < -1e-8) continue;
      const u = s.dt[j] / tau;
      const survive = Math.exp(-Math.max(0, age) / tau) * (u === 0 ? 1 : -Math.expm1(-u) / u);
      const area = square[j] - square[j + 1];
      const fraction = area > 0 ? Math.max(0, Math.min(1, (half - square[j + 1]) / area)) : 0;
      for (let k = 0; k < 3; k++) {
        const v = d[j][k] * survive;
        total[i][k] += v;
        inner[i][k] += v * fraction;
      }
    }
  }
  const outer = total.map((row, i) => row.map((v, k) => v - inner[i][k]));
  return { total, inner, outer };
}
export function synth(s: Sample, tau: number, a: number, b: number, disturbance = true) {
  const { inner, outer } = zones(s, tau);
  return s.t.map((t, i) =>
    s.c[i].map(
      (v, k) =>
        a * inner[i][k] +
        b * outer[i][k] +
        (disturbance
          ? v * (Math.sin(0.03 * t) + 0.12 * Math.cos(0.61 * t)) + 0.002 * Math.sin((t + 1) * (k + 1))
          : 0),
    ),
  );
}

/** At each frame the three individual inequalities give three intervals
 * for the unknown metal voltage. In one dimension their common intersection
 * is non-empty exactly when each pair intersects. This removes a different
 * unknown at every instant without assuming identical successive voltages.
 */
export function interval(s: Sample, y: number[][], tau: number, fc: number, two: boolean) {
  if (
    !Number.isFinite(fc) ||
    fc < 0 ||
    s.t.length !== y.length ||
    y.some((row) => row.length !== 3 || row.some((x) => !Number.isFinite(x)))
  )
    throw Error("입력값과 오차 한도를 확인하세요.");
  const { total, inner, outer } = zones(s, tau);
  const count = two ? 2 : 1,
    all: Plane[] = [];
  for (let i = 0; i < y.length; i++) {
    const t = s.t[i] / s.t[s.t.length - 1];
    const col = y[i].map((_, j) => {
      const a = Array(6 + count).fill(0) as number[];
      a[j] = 1;
      a[j + 3] = t;
      a[6] = two ? inner[i][j] : total[i][j];
      if (two) a[7] = outer[i][j];
      return a;
    });
    const c = s.c[i];
    if (c.some((x) => Math.abs(x) < 1e-9)) throw Error("금속과 결합이 너무 약합니다.");
    for (let j = 0; j < 3; j++) {
      const k = (j + 1) % 3;
      const d = Math.abs(c[j]) + Math.abs(c[k]);
      const a = col[j].map((v, l) => (c[k] * v - c[j] * col[k][l]) / d);
      const b = (c[k] * y[i][j] - c[j] * y[i][k]) / d;
      all.push({ a, b: b + fc / 1000 }, { a: a.map((v) => -v), b: -b + fc / 1000 });
    }
  }
  const target = [0, 0, 0, 0, 0, 0, ...(two ? [0.5, 0.5] : [1])];
  const high = linearMax(all, target);
  if (high === null) return null;
  const low = linearMax(
    all,
    target.map((v) => -v),
  );
  if (low === null || -low > high + 1e-6) throw Error("수치 해가 일치하지 않습니다.");
  return { tau, low: -low, high };
}

export function limits(s: Sample, y: number[][], fc: number, two: boolean, clock = grid) {
  const valid = clock.flatMap((tau) => {
    const row = interval(s, y, tau, fc, two);
    return row ? [row] : [];
  });
  if (!valid.length) return null;
  return {
    valid,
    lo: Math.min(...valid.map((v) => v.low)),
    hi: Math.max(...valid.map((v) => v.high)),
    zero: valid.some((v) => v.low <= 1e-8 && v.high >= -1e-8),
  };
}
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
export function fit(s: Sample, y: number[][], tau: number, two: boolean) {
  const { total, inner, outer } = zones(s, tau);
  const basis: number[][] = [];
  function reject(v: number[]) {
    const r = v.slice();
    for (let pass = 0; pass < 2; pass++)
      for (const u of basis) {
        const f = dot(u, r);
        for (let i = 0; i < r.length; i++) r[i] -= u[i] * f;
      }
    return r;
  }
  function add(a: number[]) {
    const q = reject(a),
      n = Math.sqrt(dot(q, q));
    if (n > 1e-10) basis.push(q.map((v) => v / n));
  }
  for (let j = 0; j < 3; j++) {
    add(s.t.flatMap(() => [0, 1, 2].map((k) => Number(k === j))));
    add(s.t.flatMap((t) => [0, 1, 2].map((k) => (k === j ? t : 0))));
  }
  for (let j = 0; j < s.t.length; j++) add(s.c.flatMap((u, i) => (i === j ? u : [0, 0, 0])));
  const x = reject((two ? inner : total).flat()),
    z = reject(outer.flat()),
    v = reject(y.flat());
  const xx = dot(x, x),
    zz = dot(z, z),
    xz = dot(x, z),
    xy = dot(x, v),
    zy = dot(z, v);
  const det = xx * zz - xz * xz;
  if (xx < 1e-16 || (two && det < 1e-16)) throw Error("현재 조건에서는 밀도를 분리할 수 없습니다.");
  const a = two ? (zz * xy - xz * zy) / det : xy / xx;
  const b = two ? (xx * zy - xz * xy) / det : a;
  const rest = v.map((q, i) => q - x[i] * a - (two ? z[i] * b : 0));
  return { inner: a, outer: b, mean: (a + b) / 2, err: 1000 * Math.sqrt(dot(rest, rest)), remaining: v };
}
