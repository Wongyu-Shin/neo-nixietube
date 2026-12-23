// V, mm, pF, pC and microjoules. For the comparison body M is in fF.
export const eps = 8.8541878188e-3;
export const sphere = (r: number) => 2 * Math.PI * eps * r;
export const gain = (c: number, b: number) => Math.abs(b) * Math.sqrt(2e6 * c);
export function guarded(radius: number, m: number) {
  if (!Number.isFinite(radius) || !Number.isFinite(m) || radius <= 0 || m < 0)
    throw Error("반지름과 결합 한도를 확인하세요.");
  return m * Math.sqrt(2 / sphere(radius));
}
export function bound(y: number[], g: number[], energy = 130, noise = 0.1, prior = 0, coverage?: number) {
  if (
    y.length !== 2 ||
    g.length !== 2 ||
    ![...y, ...g, energy, noise, prior].every(Number.isFinite) ||
    Math.min(...g, energy, noise, prior) < 0 ||
    (coverage !== undefined && !(coverage > 0 && coverage <= 1))
  )
    throw Error("전하와 오차 범위를 확인하세요.");
  const cost = g.map((k) => noise + prior + k * Math.sqrt(energy));
  const low = y.map((x, i) => x - cost[i]),
    high = y.map((x, i) => x + cost[i]);
  const pos = Math.max(0, ...low),
    neg = Math.max(0, ...high.map((x) => -x));
  const required = y.map((x, i) => {
    const z = Math.max(0, Math.abs(x) - noise - prior);
    return z === 0 ? 0 : g[i] === 0 ? Infinity : (z / g[i]) ** 2;
  });
  const opposite = pos > 0 && neg > 0;
  const least = y[0] * y[1] < 0 ? Math.min(...required) : 0;
  // Weakest union of the two single-sign hypotheses.
  const upper = !opposite && coverage ? (Math.abs(y[0] + y[1]) + cost[0] + cost[1]) / coverage : null;
  return { low, high, pos, neg, cost, required, least, upper, opposite };
}
export function limit(y: number[], noise: number, prior: number, energy: number, radius: number) {
  if (
    y.length !== 2 ||
    ![...y, energy, noise, prior, radius].every(Number.isFinite) ||
    energy <= 0 ||
    radius <= 0 ||
    Math.min(noise, prior) < 0
  )
    throw Error("에너지와 오차 범위를 확인하세요.");
  return y[0] * y[1] >= 0
    ? 0
    : Math.max(0, Math.min(...y.map(Math.abs)) - noise - prior) * Math.sqrt(sphere(radius) / (2 * energy));
}
export function shape(cut = 1, width = 10, second = 1, scale = 1) {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(cut) ||
    width < 1 ||
    Math.abs(cut) + width > 30 ||
    ![second, scale].every(Number.isFinite)
  )
    throw Error("전하를 남길 구간을 확인하세요.");
  return Array.from({ length: 60 }, (_, i) => {
    const x = i - 30 - cut;
    return x < -width || x >= width ? 0 : x < 0 ? scale : -scale * second;
  });
}
export type Candidate = {
  c: number;
  d: number;
  gain: number[];
  weights: number[][];
  marks: number[][];
  mount: number;
};
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
export function evaluate(
  g: Candidate,
  cut = 1,
  change = 2,
  width = 10,
  second = 1,
  energy = 130,
  noise = 0.1,
) {
  if (!Number.isInteger(change) || change < 0 || change > 12) throw Error("위치 오차를 확인하세요.");
  const yAt = (t: number) => {
    const a = shape(t, width, second);
    return g.weights.map((w) => dot(w, a));
  };
  const y = yAt(cut);
  const v = bound(y, g.gain, energy, noise);
  function residual(t: number) {
    const a = yAt(t);
    return Math.min(a[0] - v.cost[0], -a[1] - v.cost[1]);
  }
  const sweep = Array.from({ length: change * 2 + 1 }, (_, i) => residual(cut + i - change));
  const m = g.marks.find(([w]) => w === 10)![1];
  const zero = bound([0, 0], g.gain, energy, noise, 0, m).upper!;
  return { y, v, margin: residual(cut), sweep, worst: Math.min(...sweep), m, zero };
}
export function endSignal(
  bands: number[][][],
  body: number[],
  start: number[],
  width: number,
  profile: number[][],
  q0 = 0,
  life: number | null = null,
) {
  if (
    ![q0, width, ...profile.flat()].every(Number.isFinite) ||
    width <= 0 ||
    profile.length !== 2 ||
    profile.some((a) => a.length !== 60) ||
    (life !== null && (!Number.isFinite(life) || life <= 0))
  )
    throw Error("두 레일의 60개 값과 수명을 확인하세요.");
  const w = profile.map((row) => row.map((x, i) => x * (life === null ? 1 : Math.exp(-(59.5 - i) / life))));
  const q = q0 - 0.5 * width * profile.flat().reduce((a, b) => a + b, 0);
  const weight = (i: number) => dot(bands[0][i], w[0]) + dot(bands[1][i], w[1]);
  const effective = q + weight(2);
  const y = [0, 1].map((j) => weight(j) + effective * body[j] - q0 * start[j]);
  return { y, q, effective, amount: 0.5 * width * w.flat().reduce((s, x) => s + Math.abs(x), 0) };
}
