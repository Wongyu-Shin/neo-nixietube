import { data, table } from "../induction.json";
export { data, table };
export type Case = keyof typeof data;
export const names: Record<Case, string> = {
  "pair-pair-0": "양면 ±70 pC · 3번째",
  "pair-pair-1": "양면 ±70 pC · 5번째, 소멸",
  "pair-pair-2": "양면 ±70 pC · 7번째",
  "pair-thin14-0": "양면 ±45 pC · 얇은 판",
  "pulse-one0": "한 면 −95 pC · 경로 1",
  "pulse-one1": "한 면 −95 pC · 경로 2",
};
export const modes = { diff: "위 − 아래", sum: "위 + 아래", below: "아래만", above: "위만" };
export type Mode = keyof typeof modes;
export function select(a: number[][], pad: number, mode: Mode) {
  const b = a[pad],
    u = a[pad + 4];
  if (!u || mode === "below") return b;
  if (mode === "above") return u;
  return u.map((v, i) => (mode === "diff" ? v - b[i] : v + b[i]));
}
// The surface charge on the virtual-ground electrode is the opposite of
// the equivalent charge injected at its input. C is in pF, Q in pC, R in MΩ.
export function response(t: number[], q: number[], C: number, R: number, dt: number, phase: number) {
  if (
    C <= 0 ||
    R <= 0 ||
    dt <= 0 ||
    phase < 0 ||
    phase >= 1 ||
    t.length !== q.length ||
    t.length < 2 ||
    t[0] !== 0
  )
    throw RangeError("signal parameters");
  const tau = C * R,
    v = [0],
    stamps: number[] = [],
    read: number[] = [];
  const step = (a: number, dq: number, h: number) => {
    const x = h / tau;
    if (!x) return a;
    return Math.exp(-x) * a - (dq * Math.expm1(-x)) / x / C;
  };
  for (let i = 1; i < t.length; i++) {
    const h = t[i] - t[i - 1],
      dq = q[i] - q[i - 1];
    if (!(h > 0)) throw RangeError("time order");
    v.push(step(v[i - 1], dq, h));
    for (let x = (stamps.length + phase) * dt; x <= t[i] + 1e-10; x = (stamps.length + phase) * dt) {
      const u = Math.min(h, Math.max(0, x - t[i - 1]));
      stamps.push(x);
      read.push(step(v[i - 1], dq * (u / h), u));
    }
  }
  const peak = Math.max(...v.map(Math.abs)),
    captured = Math.max(0, ...read.map(Math.abs));
  return { v, stamps, read, peak, captured, tau };
}
export function lightRange(t: number[], cumulative: number[], a: number, width: number) {
  function at(x: number) {
    if (x <= 0) return cumulative[0];
    const j = t.findIndex((z) => z >= x);
    if (j === -1) return cumulative.at(-1)!;
    return cumulative[j - 1] + ((cumulative[j] - cumulative[j - 1]) * (x - t[j - 1])) / (t[j] - t[j - 1]);
  }
  return at(a + width) - at(a);
}
