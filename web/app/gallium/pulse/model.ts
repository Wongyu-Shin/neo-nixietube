import { samples, groups, times, points } from "../pulse-arrivals.json";
import { curves, table } from "../pulse-runs.json";
import fields from "../pulse-field.json";
export { samples, groups, times, points, curves, table, fields };
export const guide: Record<string, string> = {
  clear: "기준 · 95 pC, 20 Torr",
  departure: "방울을 옮기기 전 · x = 0",
  energy: "이전과 에너지 일치 · 85.23 pC",
  low: "90 pC",
  high: "100 pC",
  deep: "네온 40 Torr",
  few: "방출 확률 2%",
  frequent: "방출 확률 4%",
  sides: "옆벽을 좁힘 · ±4.1 mm",
  lid: "윗벽을 내림 · 4.8 mm",
  tight: "옆 ±4.1 mm, 위 4.8 mm",
  middle: "옆 ±6.5 mm, 위 6 mm",
  wide: "이온 확산 계수 10배",
  fine: "작은 격자",
  diffusion: "이온 확산 대조",
  ground: "외곽 경계 대조",
};
export const labels: Record<keyof typeof curves, string> = {
  one0: "단일 전자 · 5번째",
  one1: "단일 전자 · 12번째",
  one2: "단일 전자 · 19번째",
  lifted: "다수 · 기본",
  original: "다수 · 방울 이동 전",
  sides: "다수 · 좁은 옆벽",
  lid: "다수 · 낮은 윗벽",
  tight: "다수 · 좁고 낮은 외벽",
  middle: "다수 · 중간 외벽",
  secondary: "다수 · 방출 확률 2%",
  matched: "다수 · 85.23 pC",
  low: "다수 · 90 pC",
  high: "다수 · 100 pC",
  dense: "다수 · 40 Torr",
  cloud: "다수 · 기체 전하 효과 제외",
};
export type Sample = (typeof samples)[number];
export type Curve = keyof typeof curves;
export function get(key: string) {
  const z = table.find((a) => a.name === key);
  if (!z) throw Error(key);
  return z;
}
export function crossed(a: Pick<Sample, "flags">, time: number) {
  return a.flags.reduce((s, v) => s + Number(v > 0 && v <= time * 2), 0);
}
export function independent(k: number, n: number, seeds: number) {
  if (
    !Number.isInteger(n) ||
    !Number.isInteger(k) ||
    !Number.isInteger(seeds) ||
    k < 0 ||
    k > n ||
    seeds < 1 ||
    n < 1
  )
    throw RangeError("seeds");
  return -Math.expm1(seeds * Math.log1p(-k / n));
}
export function pulseHeat(key: "potential" | "diff" | "projected", index: number) {
  const src = fields[index],
    mult = key === "potential" ? 0.1 : key === "diff" ? 0.01 : 0.001;
  return src[key].map((r) => r.map((v) => v * mult));
}
export function ledger(z: (typeof table)[number]) {
  if (z.drop_pJ === null || z.defect === null) return null;
  return {
    electrical: z.work_e + z.work_ion - z.defect,
    accounted:
      z.collision_loss + z.e_absorbed + z.e_final + z.contact_pJ - z.launch_pJ + z.work_ion - z.defect,
    visible: z.flash_pJ / z.drop_pJ,
  };
}
