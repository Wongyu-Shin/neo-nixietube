export function minimumTravel(diameter: number, width = 4, length = 4) {
  if (![diameter, width, length].every((n) => Number.isFinite(n) && n > 0)) throw RangeError("geometry");
  if (diameter < width) return null;
  return Math.max(0, length - Math.sqrt(diameter * diameter - width * width));
}
export function arc(points: number[][], scale = 53) {
  const at = ([r, z]: number[], sign: number) => [300 + sign * r * scale, 250 - z * scale].join(",");
  return (
    "M" +
    [
      ...points.map((p) => at(p, 1)),
      ...points
        .slice()
        .reverse()
        .map((p) => at(p, -1)),
    ].join("L") +
    "Z"
  );
}
export function floorDifference(height: number, gap: number) {
  if (!(height > 0 && gap > 0)) throw RangeError("height");
  return Math.max(0, gap - height);
}
