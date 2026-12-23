/** Small two-phase linear programme for the signed peel coefficients.
 * A row encodes x_basic = rhs - sum(a[j] x_nonbasic[j]).
 * Each unbounded coefficient is x[j]-x[common], both nonnegative.
 */
export type Plane = { a: number[]; b: number };
export class Unbounded extends Error {}
const EPS = 2e-10;
export function linearMax(constraints: Plane[], objective: number[]): number | null {
  const n = objective.length,
    m = constraints.length;
  if (!n || !m || objective.some((x) => !Number.isFinite(x))) throw Error("목적식 오류");
  const aux = n + 1,
    rhs = n + 2;
  const non = Array.from({ length: rhs }, (_, i) => i);
  const basic = Array.from({ length: m }, (_, i) => rhs + i);
  const row = (x: number[], y: number, z: number) => {
    if (x.length !== n || !Number.isFinite(z) || !x.every(Number.isFinite)) throw Error("계수 오류");
    return Float64Array.from([...x, -x.reduce((s, v) => s + v, 0), y, z]);
  };
  const rows = constraints.map(({ a, b }) => row(a, -1, b));
  rows.push(
    row(
      objective.map((v) => -v),
      0,
      0,
    ),
    row(
      objective.map(() => 0),
      1,
      0,
    ),
  );
  function pivot(i: number, j: number) {
    const line = rows[i],
      d = line[j];
    if (Math.abs(d) < EPS) throw Error("제약식이 퇴화했습니다.");
    line[j] = 1;
    for (let k = 0; k <= rhs; k++) line[k] /= d;
    for (const other of rows)
      if (other !== line) {
        const a = other[j];
        if (a === 0) continue;
        other[j] = 0;
        for (let k = 0; k <= rhs; k++) other[k] -= a * line[k];
      }
    const tmp = non[j];
    non[j] = basic[i];
    basic[i] = tmp;
  }
  function optimize(goal: number) {
    for (let iter = 0; iter < 4000; iter++) {
      let j = -1;
      for (let k = 0; k < rhs; k++) {
        if (non[k] === aux || rows[goal][k] >= -EPS) continue;
        if (j < 0 || non[k] < non[j]) j = k;
      }
      if (j < 0) return;
      let i = -1,
        limit = Infinity;
      for (let k = 0; k < m; k++) {
        const a = rows[k][j];
        if (a <= EPS) continue;
        const ratio = rows[k][rhs] / a;
        if (ratio < limit - EPS || (Math.abs(ratio - limit) <= EPS && basic[k] < basic[i])) {
          i = k;
          limit = ratio;
        }
      }
      if (i < 0) throw new Unbounded("주어진 측정값으로 전하의 범위를 제한할 수 없습니다.");
      pivot(i, j);
    }
    throw Error("반복 한도에 도달했습니다. Python 판독기로 검산하세요.");
  }
  let start = 0;
  for (let i = 1; i < m; i++) if (rows[i][rhs] < rows[start][rhs]) start = i;
  if (rows[start][rhs] < 0) {
    pivot(start, aux);
    optimize(m + 1);
    if (rows[m + 1][rhs] < -2e-8) return null;
    const a = basic.indexOf(aux);
    if (a >= 0) {
      const j = non.findIndex((_, k) => Math.abs(rows[a][k]) > EPS);
      if (j >= 0) pivot(a, j);
    }
  }
  optimize(m);
  const x = new Float64Array(n + 1);
  basic.forEach((k, i) => {
    if (k <= n) x[k] = rows[i][rhs];
  });
  const solution = Array.from(x.slice(0, n), (v) => v - x[n]);
  // Never return a density unless the vertex closes the original inequalities.
  if (
    !solution.every(Number.isFinite) ||
    constraints.some(({ a, b }) => a.reduce((s, v, i) => s + v * solution[i], 0) > b + 5e-8)
  )
    throw Error("수치 오차가 큽니다. Python 판독기로 검산하세요.");
  return objective.reduce((s, v, i) => s + v * solution[i], 0);
}
