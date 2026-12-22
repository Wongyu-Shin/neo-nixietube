import atomic from "../spectrum.json";
import data from "../events.json";

type Result = (typeof data.planes)[number];
export function spectrum(bands: number[], count: number) {
  if (count <= 0 || bands.length !== 10 || bands.some((v) => v < 0))
    throw Error("전자 표본 수를 확인하세요.");
  return atomic.lines.map((line) => ({
    ...line,
    count: bands[line.level] * line.prob,
    efficacy: (bands[line.level] * line.lm_A) / count,
  }));
}
export function outcomes(r: Result) {
  const other = r.n - r.base - r.return - r["3s"] - r.first3p - r.higher - r.ionization;
  const values: [string, number, string][] = [
    ["출발면으로 복귀", r.return, "#576678"],
    ["숫자 쪽 면에 도달", r.base, "#a5bbc6"],
    ["3s 들뜸", r["3s"], "#6894c5"],
    ["3p 직접 들뜸", r.first3p, "#ff8b49"],
    ["더 높은 들뜸", r.higher, "#c49bf0"],
    ["이온화", r.ionization, "#ffdc83"],
    ["옆면 또는 시간 제한", other, "#92979b"],
  ];
  return values;
}
export function luminance(core: number, currentUA: number, areaMM2: number) {
  return (core * currentUA) / (4 * Math.PI * areaMM2);
}
export function planeCorrection(r: (typeof data.residence)[number], currentUA: number) {
  const area = r.region === "local" ? 12 * 14.4 : 120 * 14.4;
  const scale = (currentUA * 1e-12) / (8.8541878128e-12 * area);
  return { mid: scale * r.midNsMm, upper: (scale * r.meanNs * 1.5) / 4, area };
}
export function choices(values: number[], suffix = "") {
  return Object.fromEntries(values.map((v) => [v, v + suffix]));
}
export const pct = (value: number, digits = 1) => (value * 100).toFixed(digits) + "%";
export const rowsName = (v: number) => (v === 0 ? "기존 망" : v + "줄");
export const world = ["한 칸", "다섯 칸", "두 행 전체"];
