export const sheetFor = (speed: number, scaledMs: number) =>
  scaledMs === 0 ? Infinity : 4e15 / (speed * scaledMs);
export function breakEven(ratio: number) {
  if (!Number.isFinite(ratio) || ratio <= 0) return null;
  return 1 / Math.sqrt(ratio);
}
export type BandTrial = {
  id: number;
  scaled_ms: number;
  energy_pJ: number;
  required: number | null;
  net: number;
  phase: number;
};
export function pairs<T extends BandTrial>(rows: T[], id: number, ref = 0) {
  return rows
    .filter((r) => r.id === id)
    .map((r) => {
      const control = rows.find((s) => s.id === ref && r.scaled_ms === s.scaled_ms);
      if (!control) throw Error("해당 시간의 기준 시편이 없습니다");
      const ratio = r.energy_pJ / control.energy_pJ;
      return {
        r,
        control,
        ratio,
        minYield: breakEven(ratio),
        charge: r.net / control.net,
        threshold: r.required && control.required ? r.required / control.required : null,
      };
    });
}
export function extremes(rows: BandTrial[], time: number) {
  const all = Array.from({ length: 8 }, (_, j) => pairs(rows, j + 1).find((d) => d.r.scaled_ms === time)!);
  const energy = all.map((d) => d.ratio),
    threshold = all.flatMap((d) => (d.threshold ? [d.threshold] : []));
  return {
    lo: Math.min(...energy),
    hi: Math.max(...energy),
    threshold: threshold.length === all.length ? [Math.min(...threshold), Math.max(...threshold)] : null,
  };
}
