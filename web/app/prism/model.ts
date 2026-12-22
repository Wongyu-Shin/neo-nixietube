export const solid = 1.49;
export const liquids = { air: 1, water: 1.333, glycerol: 1.4746 };
export type Medium = keyof typeof liquids;
export type XY = [number, number];
export const radians = (degrees: number) => (Math.PI * degrees) / 180;
export const degrees = (angle: number) => (180 * angle) / Math.PI;
export function fresnel(from: number, to: number, angle: number) {
  const st = (from * Math.sin(angle)) / to;
  if (Math.abs(st) >= 1) return { s: 1, p: 1, refracted: null };
  const c1 = Math.cos(angle),
    c2 = Math.sqrt(1 - st * st);
  const s = ((from * c1 - to * c2) / (from * c1 + to * c2)) ** 2;
  const p = ((to * c1 - from * c2) / (to * c1 + from * c2)) ** 2;
  return { s, p, refracted: Math.asin(st) };
}
export const critical = (n: number) => degrees(Math.asin(n / solid));
export const dryEdge = degrees(Math.asin(solid * Math.sin(radians(critical(1) - 45))));

export function trace(yaw: number, medium: Medium) {
  // Inverse ray from observer through the centre of the first diagonal.
  if (!(yaw >= -30 && yaw <= 30)) throw Error("지원하는 시선 범위는 ±30°입니다.");
  const n = liquids[medium],
    angle = radians(yaw);
  const outer = fresnel(1, solid, angle);
  const beta = outer.refracted!;
  const incidence = Math.PI / 4 + beta;
  const middle = fresnel(solid, n, incidence);
  const u = Math.SQRT1_2;
  const entrance: XY = [-u + 25 * Math.tan(beta), -25 - u];
  const eye: XY = [entrance[0] + Math.tan(angle) * 11, -36 - u];
  const first: XY = [-u, -u];
  const side: XY = [-25 - u, -u + 25 * Math.tan(beta)];
  const hit = middle.refracted;
  const R = 0.5 * (middle.s + middle.p);
  const direct = 0.5 * (((1 - outer.s) * (1 - middle.s)) ** 2 + ((1 - outer.p) * (1 - middle.p)) ** 2);
  const sideLight = 0.5 * ((1 - outer.s) ** 2 * middle.s + (1 - outer.p) ** 2 * middle.p);
  const span = hit === null ? Infinity : 2 * Math.tan(hit);
  const common = {
    eye,
    entrance,
    first,
    side,
    incidence: degrees(incidence),
    beta: degrees(beta),
    span,
    critical: critical(n),
    R,
    direct,
    sideLight,
  };
  if (hit === null) return { ...common, tir: true, rear: false, second: null, back: null, emerge: null };
  const back: XY = [u - span * u, u + span * u];
  const last: XY = [back[0] - (25 + u - back[1]) * Math.tan(beta), 25 + u];
  const rear = span <= 25 * Math.SQRT2 && last[0] >= u - 25 && last[0] <= u + 25;
  return { ...common, tir: false, rear, second: back, back: last, emerge: degrees(hit) };
}

export function descent(gap: number, mu: number, volume: number, film: number, deltaCos: number) {
  if (
    ![gap, mu, volume].every((v) => Number.isFinite(v) && v > 0) ||
    film < 0 ||
    deltaCos < 0 ||
    deltaCos > 2
  )
    throw Error("조건을 확인하세요.");
  const diameter = 2 * Math.sqrt(volume / (Math.PI * gap));
  const gravity = 1260 * 9.80665 * volume * 1e-6;
  const hold = 2 * 0.0634 * diameter * deltaCos;
  const full = (1260 * 9.80665 * gap ** 2) / (12000 * mu);
  const left = Math.max(0, volume - 2 * film * 1e-3 * diameter * 25);
  return {
    speed: full,
    diameter,
    gravity,
    hold,
    left,
    required: gravity / (2 * 0.0634 * diameter),
    angle: hold < gravity ? degrees(Math.asin(hold / gravity)) : null,
  };
}

export const quote = [
  ["직각 프리즘 2개 합계", 16800],
  ["프리즘 배송", 4400],
  ["글리세린 한 병", 4400],
  ["글리세린 배송", 3500],
  ["실리콘 시트 · 예상", 8900],
  ["시트 배송 · 예상", 3300],
  ["종이·받침·스포이트 · 예상", 2000],
] as const;

export function sumOrder(values: number[], kind: "dry" | "full", limit: number) {
  const count = kind === "dry" ? [0, 1, 6] : [0, 1, 2, 3, 4, 5, 6];
  if (
    values.length !== quote.length ||
    ![...values, limit].every((v) => Number.isInteger(v) && v >= 0 && v < 1e9)
  )
    throw Error("원 단위 금액을 확인하세요.");
  const base = count.reduce((a, i) => a + values[i], 0);
  const total = Math.ceil((base * 115) / 100);
  return { base, total, left: limit - total };
}
