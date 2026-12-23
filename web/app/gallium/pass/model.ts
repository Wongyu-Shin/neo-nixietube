import data from "../orbit-gate.json";

export const gate = data;
export const profiles = ["일정한 속도", "양끝에서 느리게", "출발할 때 더 느리게"];
export const methods = ["세 높이", "채널별 보정", "누설 1차 보정", "윗면도 제외", "위치 오차 반영"];
export const choices = ["세 높이 · 시각 보정", "33점 · 고정 가중치", "33점 · 시각별 가중치"];
export const scenarios = [
  [0, 0],
  [0, 2],
  [2, 0],
  [1, 1],
  [3, 3],
];
export const durations = [0.1, 0.5, 1, 2, 5, 10, 20, 40];
const cal = data.calibration,
  n = cal.z.length;
const sum = (x: number[]) => x.reduce((a, b) => a + b, 0);
const dot = (a: number[], b: number[]) => sum(a.map((x, i) => x * b[i]));
export const levels = [2.5, 4.5, 6.5];
export function project(v: number[], r: number[], fraction: number) {
  const w = [-(1 - fraction), 1, -fraction];
  const first = dot(v, w),
    second = dot(r, w);
  return [first, second];
}

export function chord(fraction: number) {
  if (!Number.isFinite(fraction) || fraction <= 0 || fraction >= 1) return null;
  const raw = data.curve.array;
  const cols = [0, 1, 2, 3].map((i) =>
    project(
      raw.map((q) => q[0][i]),
      raw.map((q) => q[1][i]),
      fraction,
    ),
  );
  const [m, g] = cols;
  const den = m[0] * g[1] - m[1] * g[0];
  if (Math.abs(den) < 1e-10) return null;
  const weights = [-m[1] / den, m[0] / den];
  return {
    weights,
    top: dot(weights, cols[2]),
    disk: dot(weights, cols[3]),
    limit: 2 * data.read * sum(weights.map(Math.abs)),
    cols,
  };
}

export function sample(fraction: number, m: number, b: number, t: number, disk = false) {
  const model = chord(fraction)!;
  const q = [m, disk ? 0 : b, t, disk ? b : 0];
  const array = data.curve.array.map((v) => v.map((w) => dot(q, w)));
  const d = project(
    array.map((x) => x[0]),
    array.map((x) => x[1]),
    fraction,
  );
  return { model, array, d, classic: dot(d, data.curve.weights), found: dot(d, model.weights) };
}

type Matrix = number[][];
function lowerTriangle(a: Matrix) {
  const l = a.map((r) => r.map(() => 0));
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j <= i; j++) {
      let v = a[i][j];
      for (let k = 0; k < j; k++) v -= l[i][k] * l[j][k];
      if (i === j && v <= 0) throw new Error("오차 행렬을 분해할 수 없습니다.");
      l[i][j] = i === j ? Math.sqrt(v) : v / l[j][j];
    }
  return l;
}
function solve(l: Matrix, y: number[], reverse = false) {
  const a = y.slice();
  for (let k = 0; k < l.length; k++) {
    const i = reverse ? l.length - k - 1 : k;
    if (reverse) {
      for (let j = i + 1; j < l.length; j++) a[i] -= l[j][i] * a[j];
    } else {
      for (let j = 0; j < i; j++) a[i] -= l[i][j] * a[j];
    }
    a[i] /= l[i][i];
  }
  return a;
}
function subtract(y: number[], basis: Matrix) {
  const v = y.slice();
  for (let pass = 0; pass < 2; pass++)
    for (const column of basis) {
      const a = dot(v, column);
      for (let j = 0; j < v.length; j++) v[j] -= a * column[j];
    }
  return v;
}
const flat = (i: number) => cal.ext.flatMap((r) => r.map((a) => a[i]));
// Same covariance and derivatives as sim/oil_filter.py. Two passes of
// modified Gram–Schmidt remove the nuisance columns in whitened space.
export function dynamic(t: number[]) {
  if (t.length !== n || t.some((x, i) => !Number.isFinite(x) || (i > 0 && x <= t[i - 1])))
    throw new Error("33개 시각이 증가해야 합니다.");
  const dt = t.slice(1).map((x, i) => (x - t[i]) / (t[n - 1] - t[0]));
  const K = cal.kernel.map((k) => k.flatMap((f) => f.map((row) => dot(row, dt))));
  const m = flat(0),
    g = flat(1);
  const dx = cal.dx.flat();
  const error = m.map((p, i) =>
    m.map((q, j) => {
      const a = i >> 1,
        b = j >> 1;
      let v = i === j ? data.read ** 2 : 0;
      if (a === b) v += 0.01 ** 2 * (40 ** 2 * dx[i][0] * dx[j][0] + dx[i][1] * dx[j][1]);
      if (i % 2 === j % 2) v += (40 * data.gain) ** 2 * p * q + 0.002 ** 2 * t[a] * t[b];
      return v;
    }),
  );
  const L = lowerTriangle(error);
  const basis: Matrix = [];
  for (const c of [m.map((_, i) => 1 - (i % 2)), m.map((_, i) => i % 2), m, ...K]) {
    const v = subtract(solve(L, c), basis);
    const norm = Math.hypot(...v);
    if (norm < 1e-8) throw new Error("이 시각 배열에서는 누설과 위치의 영향을 구별하기 어렵습니다.");
    basis.push(v.map((x) => x / norm));
  }
  const residual = subtract(solve(L, g), basis);
  const v = solve(L, residual, true),
    den = dot(v, g);
  if (!(den > 1e-8)) throw new Error("두 전극이 주는 정보를 분리할 수 없습니다.");
  return v.map((x) => x / den);
}
export function parse(input: string) {
  const lines = input
    .trim()
    .split(/\r?\n/)
    .filter((v) => v.trim());
  if (lines[0]?.trim() === "t_s,B_pC,T_pC") lines.shift();
  if (lines.length !== n) return { error: "머리글을 제외하고 정확히 33행이 필요합니다." };
  const a = lines.map((v) =>
    v
      .trim()
      .split(/[,\t]/)
      .map((x) => (x.trim() ? Number(x) : NaN)),
  );
  if (a.some((v) => v.length !== 3 || v.some((x) => !Number.isFinite(x) || Math.abs(x) > 1e7)))
    return {
      error: "각 행에 초, 아래 판 pC, 위 판 pC를 쉼표나 탭으로 나눠 입력하세요. 절댓값은 10⁷ 이내입니다.",
    };
  if (a.some((v, i) => i > 0 && a[i - 1][0] >= v[0]))
    return { error: "첫 열의 시간이 모두 증가해야 합니다." };
  const t = a.map((v) => v[0]),
    T = t[n - 1] - t[0],
    u = t.map((x) => (x - t[0]) / T);
  const w3 = chord(u[16]);
  if (!w3) return { error: "세 위치가 주는 신호를 분리할 수 없습니다." };
  let w: number[];
  try {
    w = dynamic(u);
  } catch (e) {
    return { error: (e as Error).message };
  }
  const simple = w.map((_, i) => {
    const k = i >> 1;
    return w3.weights[i % 2] * (k === 0 ? u[16] - 1 : k === 16 ? 1 : k === 32 ? -u[16] : 0);
  });
  const y = a.flatMap((r) => r.slice(1));
  const weights = [simple, gate.methods[4].weights.flat(), w];
  const summary = weights.map((v) => ({
    amount: dot(y, v),
    error: data.read * sum(v.map(Math.abs)),
    top: dot(flat(2), v),
    metal: dot(flat(0), v),
    ring: dot(flat(1), v),
    drift:
      T *
      0.001 *
      sum(
        [0, 1].map((c) =>
          Math.abs(
            dot(
              u,
              u.map((_, j) => v[2 * j + c]),
            ),
          ),
        ),
      ),
  }));
  if (summary.some((d) => !Number.isFinite(d.amount))) return { error: "유효한 숫자를 입력하세요." };
  return { result: { a, t, T, u, summary, weights } };
}
export const example = (i: number) => {
  const r = gate.examples[i];
  return ["t_s,B_pC,T_pC", ...r.t.map((t, j) => [t, ...r.measured[j]].join(","))].join("\n");
};
export function selection(i: number, T: number, drift: number, z: number, p: number) {
  const [o, g] = scenarios[i];
  return gate.joint.filter(
    (r) =>
      r.oil === o &&
      r.glass === g &&
      r.duration === T &&
      r.jitter === z &&
      r.residual === drift &&
      r.profile === p,
  );
}
export const design = (radius: number, glass: number) =>
  gate.screen.find((r) => r.radius === radius && r.thickness === glass)!;
