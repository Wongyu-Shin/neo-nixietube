import { samples, curves, table } from "../relay.json";
import { table as checked } from "../screen-check.json";
import { samples as one } from "../pulse-arrivals.json";
export { samples, curves, table, checked };
export const names: Record<string, string> = {
  pair: "양면 · ±70 pC",
  alone: "아래만 −70 pC",
  same: "양면 · 각각 −35 pC",
  half: "아래 −70, 위 +35 pC",
  early: "방울 이동 전 · x = 0",
  q60: "양면 · ±60 pC",
  q65: "양면 · ±65 pC",
  p12: "네온 12 Torr",
  p30: "네온 30 Torr",
  g1: "γ 1%",
  g2: "γ 2%",
  shift: "위 자국 2 mm 어긋남",
  wide: "주변 경계 바깥으로",
  wander: "이온 확산 포함",
  thin: "얇은 판 · ±45 pC",
  thin40: "얇은 판 · ±40 pC",
  thin50: "얇은 판 · ±50 pC",
  thin14: "얇은 판 · 14 Torr",
  thin30: "얇은 판 · 30 Torr",
  turn: "얇은 판 · 14 Torr · 이동 전",
  thinshift: "얇은 판 · 14 Torr · 어긋남",
  surf: "얇은 판 · 14 Torr · 아래만",
  thick: "1 mm 판 · 14 Torr · ±45 pC",
  fine: "얇은 판 · 14 Torr · 작은 격자",
};
export const singleNames: Record<string, string> = {
  clear: "한 면 95 pC · 기본",
  departure: "한 면 · 이동 전",
  high: "한 면 · 100 pC",
  lid: "한 면 · 낮은 윗벽",
  sides: "한 면 · 좁은 옆벽",
  middle: "한 면 · 중간 거리",
};
export const paths: Record<keyof typeof curves, string> = {
  "pair-0": "±70 pC · 3번째 출발",
  "pair-1": "±70 pC · 5번째 출발",
  "pair-2": "±70 pC · 7번째 출발",
  "thin14-0": "얇은 판 · 경로 1",
  "thin14-1": "얇은 판 · 경로 2",
  "thin14-2": "얇은 판 · 경로 3",
  "q65-0": "±65 pC",
  "thin-0": "얇은 판 · 20 Torr",
  "wander-0": "이온 확산 포함",
  "shift-0": "위 자국 어긋남",
  "g2-0": "방출 확률 2%",
};
export type Key = keyof typeof curves;
export function find(key: string) {
  const t = table.find((q) => q.name === key);
  if (!t) throw RangeError(key);
  return t;
}
export function compare(key: string) {
  const t = checked.find((z) => z.name === key),
    a = [...samples, ...one].find((z) => z.name === key);
  if (!t || !a) throw RangeError(key);
  const change = t.flags.map((v, i) => (v > 0 ? 1 : 0) + (a.flags[i] > 0 ? 2 : 0));
  const counts = Array.from({ length: 4 }, (_, i) => change.filter((v) => i === v).length);
  return { t, a, counts, change };
}
