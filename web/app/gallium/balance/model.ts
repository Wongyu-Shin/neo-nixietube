import test from "../rim-collision.json";
import strain from "../rim-stress.json";
export const { cases, tests, flux, probe } = test;
export type Matrix = (typeof cases)[number];
export function reconstruction(m: Matrix, i: number, wet = 1, upper = 1, net = 1) {
  if ((i !== 0 && i !== 1) || ![wet, upper, net].every(Number.isFinite)) throw RangeError("pair");
  return m.raw.map(
    (x, j) =>
      (i === 1 ? x : 0) +
      m.settings[i].reduce(
        (t, a, k) => t + m.matrix[i][k][j] * a * (k === 0 ? net : k === 1 ? upper : wet),
        0,
      ),
  );
}
export type Port = { alpha: number; prior: number; pattern: number; other: number; signal: number };
export const H = (x: Port, v: number) => x.prior * 30 + x.other * 6 + x.pattern * 0.001 * v;
export function bounds(a: Port[], gate: number, mv: number, feed = 0) {
  if (!a.length || ![gate, mv, feed].every((x) => x >= 0 && Number.isFinite(x))) throw RangeError("gate");
  let e = Infinity,
    z = 0,
    o = 0;
  const cap = a.map((x) => H(x, mv));
  a.forEach((x, i) =>
    a.forEach((y, j) => {
      const u =
        (y.signal - cap[i] - cap[j] - Math.abs(x.alpha - y.alpha) * gate) /
          (2 + Math.abs(x.alpha) + Math.abs(y.alpha)) -
        feed;
      if (u < e) {
        e = u;
        z = i;
        o = j;
      }
    }),
  );
  return { e, z, o };
}
export function envelope(a: Port[], ref: number, mv: number, err: number, feed = 0) {
  if (!a.length || ![mv, err, feed].every((x) => x >= 0 && Number.isFinite(x)) || !Number.isFinite(ref))
    throw RangeError("charge");
  const band = a.map((x) => H(x, mv) + (1 + Math.abs(x.alpha)) * (err + feed));
  const lo = a.map((x, i) => x.alpha * ref - band[i]),
    hi = a.map((x, i) => x.alpha * ref + band[i]);
  return {
    zero: [Math.min(...lo), Math.max(...hi)],
    one: [Math.min(...lo.map((q, i) => q + a[i].signal)), Math.max(...hi.map((q, i) => q + a[i].signal))],
  };
}
export const labels: Record<string, string> = {
  base: "기준 시편",
  mass: "방울 질량",
  rec: "위아래 후퇴각",
  adv: "위아래 전진각",
  bottom: "아래만 후퇴각",
  shift: "고리 반지름",
  k: "상대유전율",
  t: "유리 두께",
  all: "각 항목을 한 가지씩",
};
const change: Record<string, number[]> = {
  base: [0, 0],
  mass: [0.01, 0.02],
  rec: [0.5, 2],
  adv: [0.5, 2],
  bottom: [0.5, 2],
  shift: [0.01, 0.05],
  k: [0.01, 0.05],
  t: [0.01, 0.05],
};
export const severity = (kind: string, i: number) =>
  kind === "all"
    ? i === 0
      ? "작은 편차 모음"
      : "큰 편차 포함"
    : kind === "base"
      ? "추가 편차 없음"
      : ["mass", "k", "t"].includes(kind)
        ? "±" + 100 * change[kind][i] + "%"
        : kind === "shift"
          ? "±" + 1000 * change[kind][i] + " µm"
          : "±" + change[kind][i] + "°";
export function group(label: string, kind: string, i: number, radius: number) {
  if (!Object.hasOwn(labels, kind) || (i !== 0 && i !== 1) || radius < 0) throw RangeError("stress");
  const data = strain.samples.filter(
    (row) =>
      row.label === label &&
      Math.abs(row.h - 2.25) <= radius / 1000 + 1e-6 &&
      (row.kind === "base" ||
        ((row.kind === kind || kind === "all") && Math.abs(row.amount) <= change[row.kind][i])),
  );
  if (!data.length) throw RangeError("mask");
  const a = data.filter((q) => q.ready && q.signal !== undefined) as (Port & {
    h: number;
    kind: string;
    amount: number;
  })[];
  return { count: data.length, a, bad: data.find((x) => !x.ready) };
}
