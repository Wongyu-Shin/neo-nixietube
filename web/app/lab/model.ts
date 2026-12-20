import evidence from "./evidence.json";
export type Gas = keyof typeof evidence.gases;
export function strike(gas: Gas, pd: number) {
  const { raw, coefficients } = evidence.gases[gas];
  if (!Number.isFinite(pd) || pd < raw[0][0] || pd > raw[raw.length - 1][0]) return null;
  const i = raw.findIndex(([x], j) => j > 0 && x >= pd) - 1;
  const dx = Math.log(pd / raw[i][0]);
  return Math.exp(coefficients[i].reduce((v, c) => v * dx + c, 0));
}
// pF, mm², mm, nC. Losses can be folded into the net input charge.
export function capacitive(
  area: number,
  wall: number,
  gap: number,
  parasitic: number,
  charge: number,
  threshold: number,
) {
  const cw = (0.008854 * 4.6 * area) / wall,
    cg = (0.008854 * area) / gap;
  const cs = 1 / (2 / cw + 1 / cg),
    total = cs + parasitic;
  const terminal = (charge * 1000) / total;
  const gas = (terminal * cs) / cg;
  const needed = (threshold * cg * total) / cs / 1000;
  const energy = (0.5 * total * terminal ** 2) / 1e6;
  return { cw, cg, cs, total, gas, needed, energy };
}
export function budget(board: boolean, cable: boolean, material: number, delivery: number, reserve: number) {
  const order = (board ? 27500 : 0) + (cable ? 2750 : 0);
  const subtotal = order + (order ? delivery : 0) + material;
  return subtotal + Math.ceil((subtotal * reserve) / 100);
}
export function mean(xs: number[]) {
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Gravity-only budget. Diameter and fall are in mm, mass is in grams. */
export function lightBudget(
  diameter: number,
  count: number,
  externalGrams: number,
  fall: number,
  seconds: number,
  target: number,
) {
  const grams = externalGrams || (Math.PI / 6) * diameter ** 3 * 0.00896 * count;
  const microjoules = grams * 9.80665 * fall;
  const maxLumens = (microjoules * 683e-6) / seconds;
  return { grams, microjoules, maxLumens, required: (100 * target) / maxLumens };
}
