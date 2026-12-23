import edges from "./head-edge.json";
import { interval } from "./model";

export function geometry(near = 65, far = 300, radiusError = 50) {
  const row = edges.offsets.find(
    (r) => r.near === near && r.far === far && Math.abs(r.offset * 1000 - radiusError) < 1e-8,
  );
  if (!row || row.ceiling == null || !Number.isFinite(row.ceiling))
    throw Error("검산한 거리와 반경 오차를 사용하세요.");
  return row;
}

export function requirements(
  N: number,
  F: number,
  ratio: number,
  span: number,
  error: number,
  bg: number,
  spread: number,
) {
  if (
    ![N, F, ratio, span, error, bg, spread].every(Number.isFinite) ||
    N <= 0 ||
    ratio <= 0 ||
    span <= 0 ||
    spread >= 1 ||
    Math.min(F, error, bg, spread) < 0
  )
    throw Error("신호와 오차 범위를 확인하세요.");
  function needed(y: number) {
    const bound = ratio * (Math.sqrt((y + error) / (1 - spread) + bg) + Math.sqrt(bg)) ** 2;
    return (1 + spread) * (bound + 2 * Math.sqrt(bg * bound)) + error;
  }
  const central = needed(F);
  const lower = needed((1 + spread) * (F + 2 * Math.sqrt(bg * F)) + error);
  const adverse = (Math.sqrt(bg) + Math.sqrt(bg + (lower + error) / (1 - spread))) ** 2;
  const tau = (t: number) => (t === 0 ? 0 : t >= N ? null : (2 * span) / Math.log(N / t));
  return { central, adverse, center: tau(central), worst: tau(adverse) };
}

export type ForceRead = { d: number; err: number; blank: number };
export function native(r: ForceRead, gainError: number) {
  if (
    ![r.d, r.err, r.blank, gainError].every(Number.isFinite) ||
    Math.min(r.err, r.blank, gainError) < 0 ||
    gainError >= 1
  )
    throw Error("감도와 오차 범위를 확인하세요.");
  const a = r.d - r.err,
    b = r.d + r.err;
  const low = a / (a >= 0 ? 1 + gainError : 1 - gainError),
    high = b / (b >= 0 ? 1 - gainError : 1 + gainError);
  if (high + r.blank < 0) throw Error("힘의 감소가 배경 신호와 오차로 설명되지 않습니다.");
  const { low: L, high: H } = interval({ mg: (low + high) / 2, error: (high - low) / 2, background: r.blank });
  return { low: L, high: H };
}
export function classify(N: ForceRead, F: ForceRead, spread: number, limit: number) {
  if (!Number.isFinite(limit) || limit < 1) throw Error("판정할 비율이 범위를 벗어났습니다.");
  const near = native(N, spread),
    far = native(F, spread);
  const margin = near.low - limit * far.high;
  return { near, far, margin, exceeds: margin > 1e-10 * Math.max(1, near.low, limit * far.high) };
}

// A design target for the independent bound on a common blank. For inputs
// compatible with zero, the margin is nonincreasing as the blank grows.
export function blankLimit(N: ForceRead, F: ForceRead, spread: number, limit: number) {
  if (N.d + N.err < 0 || F.d + F.err < 0) return null;
  const passes = (v: number) => classify({ ...N, blank: v }, { ...F, blank: v }, spread, limit).exceeds;
  if (!passes(0)) return 0;
  let a = 0,
    b = Math.max(1, N.d + N.err);
  for (let i = 0; i < 64; i++) {
    const m = 0.5 * (a + b);
    if (passes(m)) a = m;
    else b = m;
  }
  return a;
}
