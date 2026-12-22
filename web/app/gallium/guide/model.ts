import { table as originals, path, held, check } from "../guide.json";
import { table, detail, paths } from "../guide-route.json";
export { originals, path, held, check, table, detail, paths };
export const positions: Record<string, string> = {
  full: "창 전체 · 35 × 25",
  lead1: "18 × 12 + 통로",
  lead2: "12 × 8 + 통로",
  direct2: "12 × 8 · 바로 꺼냄",
  mirror2: "12 × 8 · 통로 네 면을 반사 처리",
  bright1: "18 × 12 · 낙관적인 반사율",
  rim1: "18 × 12 · 앞쪽 가장자리",
  cup2: "12 × 8 · 램버트 입사",
  dense2: "12 × 8 · 안쪽 반사 90%",
};
export const sources: Record<string, string> = {
  one0: "경로 1",
  one1: "경로 2",
  one2: "경로 3",
  fresh: "경로 1 · 독립 자외선 표본",
  memory50: "이전 주파수 유지 50%",
  memory90: "이전 주파수 유지 90%",
  narrow: "자외선 선폭 절반",
  broad: "자외선 선폭 두 배",
  mobile: "들뜬 원자 확산",
};
export const alternatives: Record<string, string> = {
  "bridge-pair-0": "양면 ±70 pC · 3번째",
  "bridge-pair-2": "양면 ±70 pC · 7번째",
  "bridge-thin14-0": "얇은 판 ±45 pC · 경로 1",
  "bridge-thin14-1": "얇은 판 ±45 pC · 경로 2",
  "bridge-q65-0": "양면 ±65 pC",
  "bridge-shift-0": "윗면 자국이 2 mm 어긋남",
};
export type Row = (typeof table)[number];
export function get(name: string, source = "fresh") {
  const t = table.find((q) => q.name === name && q.source === source);
  if (!t) throw RangeError(source + name);
  return t;
}
export function budget(z: Row, release: number, tip: number, pupil: number, target: number) {
  const g = (pupil / 7) ** 2 * tip * release;
  const illumination = z.pupil * g,
    err = z.bound * g;
  return {
    illumination,
    err,
    se: z.se * g,
    low: Math.max(0, illumination - err),
    high: illumination + err,
    required: (target / z.pupil) * (7 / pupil) ** 2,
    launch: z.collected * release,
    inside: z.coupled * release,
    out: z.coupled * release * tip,
  };
}
export function design(edge: number, inner: number) {
  const v = originals.find(
    (t) => t.edge === edge && t.inner === inner && (t.name === "reference" || /^r\d+-/.test(t.name)),
  );
  if (!v) throw RangeError("grid");
  return v;
}
