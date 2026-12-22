export const releases = [0.01, 0.03, 0.05, 0.1] as const;
export const multipliers = [1, 1.3, 1.38, 1.45] as const;
export const patterns = ["clear", "half", "heavy"] as const;
export const labels = ["깨끗한 유리", "연결막 50%", "연결막 75%"];
export function total(y: number[]) {
  return y.reduce((s, v) => s + v, 0);
}
export function start(seeds: number[], cell: number) {
  const n = total(seeds);
  if (n <= 0 || cell < -1 || cell >= seeds.length) throw RangeError("check source");
  return seeds.map((v, i) => (cell < 0 ? v / n : i === cell ? 1 : 0));
}
export function propagate(matrix: number[][], initial: number[], gamma: number, generations: number) {
  if (!Number.isInteger(generations) || generations < 0 || gamma < 0 || gamma > 1)
    throw RangeError("generation or yield");
  if (matrix.length !== initial.length || matrix.some((row) => row.length !== matrix.length))
    throw RangeError("return matrix");
  const steps = [initial];
  for (let t = 0; t < generations; t++) {
    const next = initial.map((_, j) => gamma * total(steps[t].map((n, i) => n * matrix[i][j])));
    steps.push(next);
  }
  return steps;
}
export function probability(trace: number[][], w: number[]) {
  return trace[0].map((_, t) => total(trace.map((p, i) => p[t] * w[i])));
}
export function percent(x: number) {
  return (100 * x).toFixed(x >= 0.01 ? 1 : x >= 0.001 ? 2 : 4) + "%";
}
