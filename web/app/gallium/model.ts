// q in pC, mm and milliseconds. A sheet of 1 pC/mm² is 1 μC/m².
export function residue(rGohm: number, cPf: number, ms: number) {
  if (![rGohm, cPf, ms].every(Number.isFinite) || rGohm <= 0 || cPf <= 0 || ms < 0)
    throw Error("RC 입력 범위");
  const tau = rGohm * cPf;
  return { tau, remaining: Math.exp(-ms / tau) };
}
export function chargeBudget(target: number, fraction: number, remaining: number) {
  if (
    ![target, fraction, remaining].every(Number.isFinite) ||
    target < 0 ||
    fraction <= 0 ||
    fraction > 1 ||
    remaining <= 0 ||
    remaining > 1
  )
    return null;
  const density = target / (fraction * remaining);
  return Number.isFinite(density) ? density : null;
}
// Apparent entry pressure of a long dry slit. Neglect oxide yield,
// contact-line hysteresis, impact waves and finite land edges.
export function rail(
  widthUm: number,
  landUm: number,
  angle: number,
  height: number,
  velocity: number,
  apexRadius: number,
) {
  if (
    ![widthUm, landUm, angle, height, velocity, apexRadius].every(Number.isFinite) ||
    widthUm <= 0 ||
    landUm <= 0 ||
    angle <= 0 ||
    angle >= 180 ||
    height < 0 ||
    velocity < 0 ||
    apexRadius <= 0
  )
    throw Error("형상 범위");
  const g = 0.5346,
    rho = 6440;
  const fraction = landUm / (widthUm + landUm);
  const p = (2 * g * 1e3) / apexRadius + (rho * 9.80665 * height) / 1000 + (rho * (velocity / 1e3) ** 2) / 2;
  const entry = (-2 * g * Math.cos((angle * Math.PI) / 180)) / (widthUm * 1e-6);
  const radius = (g / p) * 1e6;
  const sag =
    radius > widthUm / 2 ? (widthUm / 2) ** 2 / (radius + Math.sqrt(radius ** 2 - (widthUm / 2) ** 2)) : null;
  return { fraction, p, entry, ratio: entry / p, sag };
}
export function cellFootprint(points: number[][], ox: number, oy: number, scale: number) {
  const left = points.map(([r, h]) => [ox - scale * r, oy - scale * h]);
  const right = points.map(([r, h]) => [ox + scale * r, oy - scale * h]);
  return "M" + [...left.reverse(), ...right].map((p) => p.map((a) => a.toFixed(2)).join(",")).join("L") + "Z";
}
