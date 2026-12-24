import { library, contrast, type Scope, type Witness } from "./contrast";
import round from "./round.json";
export const sites = round.sites;
export type Options = {
  stop: number;
  focus: number;
  scope: Scope;
  gain: number;
  black: number;
  extra: number;
};
export const nominal: Options = { stop: 0.05, focus: 0, scope: "set", gain: 0.02, black: 0.5, extra: 0.2 };
export function numbers(text: string) {
  const parts = text.trim().split(/[\s,]+/);
  if (
    parts.length !== 6 ||
    parts.some(
      (s) =>
        !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(s) ||
        !Number.isFinite(Number(s)) ||
        Math.abs(Number(s)) >= 2000,
    )
  )
    throw Error("보정한 여섯 숫자를 순서대로 넣으세요. 각 값의 절댓값은 2,000보다 작아야 합니다.");
  return parts.map(Number);
}
export function evaluate(values: number[], o: Options) {
  if (
    !Number.isFinite(o.extra) ||
    o.extra < 0 ||
    !round.stops.includes(o.stop) ||
    !round.focus.includes(o.focus)
  )
    throw Error("관측 조건과 추가 오차를 확인하세요.");
  const l = library(o.stop, o.focus, o.scope);
  const z = contrast(l, values, o.gain, o.black);
  const same = o.gain === 0.02 && o.black === 0.5;
  const tolerance = same ? 1.02 * 0.839 + 0.039 + o.extra : null;
  const result: "different" | "apart" | "unclear" =
    tolerance === null ? "different" : z.error > tolerance ? "apart" : "unclear";
  return { z, tolerance, result, count: l.length };
}
export function output(values: number[], o: Options, z: Witness) {
  const main = [
    ["offset_um", "data_um", "fit_um", "residual_um", "weight", "score_part"],
    ...values.map((v, j) => [sites[j], v, z.values[j], v - z.values[j], z.w[j], z.w[j] * v]),
  ];
  const atoms = [
    ["gap_um", "NA", "focus_um", "scale", "fraction"],
    ...z.atoms.map((t) => [t.gap, t.stop, t.focus, t.scale, t.weight]),
  ];
  const run = [
    [
      "scope",
      "NA",
      "focus_um",
      "gain_tolerance",
      "offset_tolerance_um",
      "additional_error_um",
      "gain",
      "offset_um",
      "distance_um",
      "score_um",
      "rigid_max_um",
    ],
    [o.scope, o.stop, o.focus, o.gain, o.black, o.extra, z.power, z.offset, z.error, z.score, z.maximum],
  ];
  return [run, main, atoms].map((block) => block.map((r) => r.join(",")).join("\r\n")).join("\r\n\r\n");
}
