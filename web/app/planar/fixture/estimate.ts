import elastic from "../elastic.json";
import curl from "../orientation.json";

export const gapLimit = 0.15;
export const rows = elastic.rows.filter((r) => (r.item < 10 ? r.dx === 0.05 : r.dx === 0.1));
export const gravity = Math.max(...rows.slice(0, 10).map((r) => r.weight_mm)) + rows[10].weight_mm;
export const sagitta = (perMeter: number, length = 30) =>
  perMeter === 0
    ? 0
    : (perMeter * length * length) / 4000 / (1 + Math.sqrt(1 - ((perMeter * length) / 2000) ** 2));
export const curvature = (mm: number, length = 30) => (8000 * mm) / (length * length + 4 * mm * mm);

export function bound(angle: number, kappa: number) {
  if (!Number.isInteger(angle) || angle < 0 || angle > 180 || !Number.isFinite(kappa))
    throw Error("각도와 곡률을 확인하세요.");
  const a = angle % 180;
  const cathodes = curl.slice(0, 10).map((v) => v[a] * Math.abs(kappa));
  const limit = Math.max(...cathodes);
  const anode = curl[10][a] * Math.abs(kappa);
  return { digit: cathodes.indexOf(limit), limit, anode, movement: limit + anode };
}

export const sweep = Array.from({ length: 180 }, (_, i) => bound(i, 1).movement);
export const best = sweep.indexOf(Math.min(...sweep));
export function budget(angle: number, kappa: number, normalGravity: number, seat: number, tilt: number) {
  if (![normalGravity, seat, tilt].every((t) => Number.isFinite(t) && t >= 0))
    throw Error("공차는 양수 또는 0입니다.");
  const warp = bound(angle, kappa);
  const alignment = 16 * Math.tan((tilt * Math.PI) / 180);
  const used = warp.movement + gravity * normalGravity + seat + alignment;
  return { ...warp, used, alignment, margin: gapLimit - used };
}
