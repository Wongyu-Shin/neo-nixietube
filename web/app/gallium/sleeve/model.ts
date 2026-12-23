import table from "../sleeve.json";
import gates from "../sleeve-gates.json";
import { basic, transfer } from "../bounce/model";
export const { path, scope, verify } = table;
export const { rows: readers, count } = gates;
export const layouts: Record<string, string> = {
  bare: "기준 · 바깥 차폐만",
  all: "기존 · 바닥 두 면과 세 띠",
  pair: "바닥 비움 · 두 띠",
  back: "먼 기판 · 두 띠",
  side: "바닥 비움 · 세 띠",
  base: "바닥 두 면만",
  disk: "바닥 원판과 두 띠",
  ring: "바닥 고리와 두 띠",
  outer: "좁은 고리와 두 띠",
  low: "낮춘 두 띠 · 3.4 mm",
  high: "올린 두 띠 · 7 mm",
  thin: "위쪽 차폐 띠 제거",
  remote: "먼 차폐만 · 9 mm",
};
export const paths = ["all", "pair", "back"];
export const series = paths.map((name) => path.filter((v) => v.name === name));
export const sample = series[0].map((v) => v.d);
export const nominal = (name: string) => verify.find((v) => v.name === name && v.h === 0.1 && !v.flip)!;
export const designs = path.filter((v) => v.d === 2);
export function voltage(v: (typeof path)[number], q: number) {
  if (!Number.isFinite(q)) throw new RangeError("전하량을 확인하세요.");
  return {
    U: q * v.axis,
    induced: q * v.gain,
    work: (q * q * v.energy) / 1000,
    center: q * v.center,
    annulus: q * v.annulus,
    local: q * v.rim,
  };
}
export type Input = {
  d: number;
  x: number;
  old: number;
  bias: number;
  pre: number;
  noise: number;
  opposite: number;
  signal: number;
};
export const defaults: Input = { d: 2, x: 1, old: 1, bias: 1, pre: 0.1, noise: 10, opposite: 0, signal: 0 };
export function threshold(name: string, v: Input) {
  const point = readers.find((t) => t.name === name && t.target === v.d && t.shift === v.x);
  if (!point) throw new RangeError("해당 전극과 높이 조합이 없습니다.");
  const state = { ...basic, ...v, err: v.noise * 0.001, reverse: v.opposite };
  return transfer(state, state.err, point);
}
export const types: Record<string, string> = { all: layouts.all, pair: layouts.pair, back: layouts.back };
export const sensor: Record<string, string> = {
  sleeve: "옆면 띠",
  center: "가운데 원판 R",
  annulus: "중간 고리 Q",
};
export function estimate(name: string, channel: string, profile: string, q: number, rf: number, cf: number) {
  const r = scope.find(
    (t) =>
      t.name === name &&
      t.channel === channel &&
      t.profile === profile &&
      t.q_pC === q &&
      t.rf_Gohm === rf &&
      t.cf_pF === cf,
  );
  if (!r) throw new RangeError("계산한 파형 중에서 고르세요.");
  const rest = Math.max(0, r.err_pC - 0.005 * r.desired_pC);
  return { ...r, rest, valid: r.peak_V <= 1.45 };
}
