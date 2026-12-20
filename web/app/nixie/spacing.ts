/** Bounds on two facing rectangular tabs, in mm. Errors are relative displacements. */
export function spacing(rise: number, error: number) {
  if (!Number.isFinite(rise) || rise < 0 || rise > 2.5 || !Number.isFinite(error) || error < 0 || error > 0.4)
    throw RangeError("시편의 입력 범위");
  const normal = 1.3 - error;
  const vertical = Math.max(0, rise - 0.6 - error);
  const neighbor = Math.hypot(normal, vertical);
  const starter = 1.5 + error;
  const crossover = 0.6 + error + Math.sqrt(starter ** 2 - normal ** 2);
  return { normal, vertical, neighbor, starter, margin: neighbor - starter, crossover };
}
