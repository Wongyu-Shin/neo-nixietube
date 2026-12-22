import { shuffle } from "../../action-plan/trials";
export const grids = ["none", "vertical", "slanted"] as const;
export type Pattern = (typeof grids)[number];
export const names: Record<Pattern, string> = { none: "망 없음", vertical: "세로망", slanted: "17° 망" };
export type Target = { pattern: Pattern; digit: number };
export type Result = Target & { read: number; ms: number; hidden: boolean };
export function tasks(repeats: number): Target[] {
  if (!Number.isInteger(repeats) || repeats < 1 || repeats > 4) throw Error("반복 횟수를 확인하세요.");
  return shuffle(
    Array.from({ length: repeats }, () =>
      grids.flatMap((pattern) => Array.from({ length: 10 }, (_, digit) => ({ pattern, digit }))),
    ).flat(),
  );
}
export function score(results: Result[], pattern: Pattern) {
  const rows = results.filter((t) => t.pattern === pattern && !t.hidden);
  const correct = rows.filter((t) => t.digit === t.read);
  const times = correct.map((t) => t.ms).sort((a, b) => a - b);
  const k = times.length;
  const median = k ? (times[Math.floor((k - 1) / 2)] + times[Math.floor(k / 2)]) / 2 : null;
  return {
    count: rows.length,
    correct: k,
    median,
    errors: rows.filter((t) => t.digit !== t.read).map((u) => u.digit + "→" + (u.read < 0 ? "?" : u.read)),
  };
}
export function exportResults(results: Result[], width: number, dim: number) {
  return (
    "trial,grid,digit,read,response_ms,hidden,css_px_per_50mm,inactive_pct\n" +
    results
      .map((t, i) =>
        [i + 1, t.pattern, t.digit, t.read < 0 ? "unknown" : t.read, t.ms, Number(t.hidden), width, dim].join(
          ",",
        ),
      )
      .join("\n") +
    "\n"
  );
}
