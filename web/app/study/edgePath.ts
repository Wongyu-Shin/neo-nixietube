// Horizontal distance y along the plate, z from the wet face outwards.
// The two edges are at -11 and +11 mm. Launch from the mid-thickness.
export function guidePath(height = 0.085, pitch = 2, outward = true) {
  const slope = 0.17 / pitch;
  const sin = (1.5213 * slope) / Math.hypot(1, slope);
  const external = sin / Math.sqrt(1 - sin * sin);
  const sign = outward ? 1 : -1;
  let y = -11,
    z = height,
    d = sign;
  if (!(height > 0 && height < 0.17 && pitch > 0.5 && pitch <= 6)) throw RangeError("plate");
  const path = [
    [-15, height - sign * 4 * external],
    [y, z],
  ];
  while (y < 11) {
    const distance = (d > 0 ? 0.17 - z : z) / slope;
    if (y + distance >= 11 - 1e-9) {
      z += d * (11 - y) * slope;
      break;
    }
    y += distance;
    z = d > 0 ? 0.17 : 0;
    path.push([y, z]);
    d = -d;
  }
  path.push([11, z], [15, z + 4 * d * external]);
  return path;
}
export function rayContact(x = 4.7, height = 0.085, pitch = 2, outward = true) {
  const path = guidePath(height, pitch, outward);
  return path.map(([y, z], i) => {
    const r = Math.hypot(y, x);
    const port = i === 0 || i === path.length - 1;
    const blocked = port ? z > 0.18 || z < -1.26 : z === 0.17 && r >= 8 && r <= 10.35;
    return { y, z, r, port, blocked };
  });
}
