import { profiles } from "./retention";
import { wires } from "./wires";
import examples from "./leads.json";

export function leadRange(length: number, pitch: number, diameter: number) {
  const a = wires(length, pitch, diameter / 2);
  const b = examples.rows.find((r) => r.length === length && r.pitch === pitch && r.radius === diameter / 2);
  return { ...a, saved: b, high: b ? Math.min(b.high, a.high) : a.high };
}
export function budget(minimum: number, k: number, lo: number, hi: number, hz: number, R: number) {
  if (
    ![minimum, k, lo, hi, hz, R].every(Number.isFinite) ||
    minimum < 0 ||
    minimum > 1 ||
    !(k >= 0 && lo >= 0 && hi >= lo && R > 0 && hz > 0)
  )
    throw Error("전극과 받침 설정을 확인하세요.");
  const rows = profiles.filter((t) => t.q >= 80 && t.order === 36 && t.ratio >= -1 && t.ratio <= -minimum);
  const w = 2 * Math.PI * hz;
  const leak = 1 / (w * R);
  let lower = -Infinity,
    upper = Infinity,
    required = 0,
    guaranteed = 0,
    possible = 0;
  for (const r of rows) {
    if (
      r.k == null ||
      r.g == null ||
      r.c == null ||
      r.room == null ||
      r.room < 20 ||
      r.e == null ||
      r.e < 0.5 ||
      r.small == null ||
      r.small <= 0
    )
      throw Error("유효한 평형 자료가 필요합니다.");
    if (!(r.k + k < 0)) {
      upper = -Infinity;
      required = Infinity;
      continue;
    }
    // C in pF, R in TΩ. For a leaky parallel branch the in-phase gain
    // is Gamma² C/(C²+(1/omega R)²). Require it to exceed -(kShort+k).
    const B = -(r.g * r.g) / (r.k + k),
      disc = B * B - 4 * leak * leak;
    for (const outside of [lo, hi]) {
      const c = r.c + outside * 0.001;
      required = Math.max(required, B > c ? 1 / (w * Math.sqrt(c * (B - c))) : Infinity);
    }
    if (disc <= 0) {
      upper = -Infinity;
      continue;
    }
    const high = (B + Math.sqrt(disc)) / 2;
    const left = 1000 * ((leak * leak) / high - r.c),
      right = 1000 * (high - r.c);
    if (lo > left && hi < right) guaranteed++;
    if (hi > left && lo < right) possible++;
    lower = Math.max(lower, left);
    upper = Math.min(upper, right);
  }
  const valid = Number.isFinite(lower) && upper > Math.max(0, lower);
  return {
    valid,
    lower,
    upper,
    count: rows.length,
    guaranteed,
    possible,
    required: Number.isFinite(required) ? required : null,
    pass: valid && lo > lower && hi < upper,
    overlap: valid && lo < upper && hi > lower,
  };
}
