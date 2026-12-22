export const delays = [0, 0.5, 1, 2, 5, 10, 20, 50, 100, 200];
export const types = ["near", "far", "move"] as const;
export const captions = ["좁게 고정", "넓게 고정", "진행 후 벌림"];
export const colors = ["#88c6d2", "#ffa066", "#c7ade7"];
export function effective(ms: number, exponent: number) {
  return ms * 10 ** (exponent - 12);
}
export function energy(voltagePerUnit: number, area: number, pC: number) {
  const capacitance = area / voltagePerUnit;
  return { capacitance, volts: pC / capacitance, energy: pC ** 2 / (2000 * capacitance) };
}
export function compare(a: number, b: number) {
  if (a <= 0 || b <= 0) throw RangeError("capacitance");
  return { constantVoltage: (100 * b) / a, constantWork: 100 * Math.sqrt(b / a) };
}
