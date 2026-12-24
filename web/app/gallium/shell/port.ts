import data from "./support.json";
import modes from "./modes.json";
export const geometry = {
  point: "곡면 300 µm · 60 pC",
  wide: "곡면 50 µm · 100 pC",
  sheet: "평판 145 µm · 100 pC",
};
export type Case = keyof typeof geometry;
export function cell(name: Case) {
  const r = modes.cases.find((r) => r.name === name && r.order === 60 && r.shift === 0.00016);
  if (!r) throw Error("형상을 확인하세요.");
  return r;
}
export type FrequencyRow = {
  hz: number;
  short: number;
  loss: number;
  g: number;
  gi: number;
  c: number;
  ci: number;
};
export function band(name: Case, mu: number): FrequencyRow[] {
  return modes.signals
    .filter((r) => r[0] === name && r[1] === mu)
    .map((a) => {
      const [hz, short, loss, g, gi, c, ci] = a.slice(2) as number[];
      return { hz, short, loss, g, gi, c, ci };
    });
}
export type Load = { state: "closed" | "open" | "leak"; pf: number; ohm: number };
export function signal(r: FrequencyRow, z: Load, xUm = 1) {
  const w = 2 * Math.PI * r.hz,
    G = z.state === "leak" ? 1e12 / z.ohm : 0;
  if (
    ![r.hz, r.short, r.loss, r.g, r.gi, r.c, r.ci, z.pf, xUm, G].every(Number.isFinite) ||
    z.pf < 0 ||
    xUm < 0 ||
    r.hz < 0 ||
    (z.state === "leak" && z.ohm <= 0)
  )
    throw Error("잘못된 전극 조건입니다.");
  const short = z.state === "closed" || (G > 0 && w === 0);
  // V = -Gamma / (C + G/s), s=i omega. C, Gamma and K may all be complex.
  const a = r.c + z.pf,
    b = r.ci - (w === 0 ? 0 : G / w),
    den = a * a + b * b;
  if (!short && !(den > 0)) throw Error("전체 전기용량을 확인하세요.");
  const vr = short ? 0 : -(a * r.g + b * r.gi) / den,
    vi = short ? 0 : (b * r.g - a * r.gi) / den;
  const kr = r.short - (vr * r.g - vi * r.gi),
    ki = r.loss - (vr * r.gi + vi * r.g);
  const x = xUm * 0.001,
    volts = Math.hypot(vr, vi) * x,
    loss = 0.5 * G * volts ** 2,
    power = 0.5 * x * x * w * ki;
  return {
    vr: vr * x,
    vi: vi * x,
    volts,
    kr,
    ki,
    fr: kr * x,
    fi: ki * x,
    force: Math.hypot(kr, ki) * x,
    loss,
    power,
    fluid: power - loss,
    phase: volts > 0 ? (Math.atan2(vi, vr) * 180) / Math.PI : 0,
  };
}
export const margin = (k: number, c: number, g: number) => (k < 0 ? (g * g) / -k - c : null);
export function steady(k: number, c: number, g: number, pf: number, added = 0) {
  if (!(c > 0 && pf >= 0 && [c, k, g, pf, added].every(Number.isFinite)))
    throw Error("양의 전기용량이 필요합니다.");
  const delta = (g * g) / (c + pf),
    before = k + added,
    after = before + delta;
  return {
    before,
    after,
    delta,
    flip: before < 0 && after > 0,
    critical: margin(before, c, g),
    ratio: (100 * delta) / modes.K,
  };
}
export const mass = modes.mass,
  weight = modes.gravity;

export const radius = 2.362578732;
export function envelope(name: Case, normal: number) {
  const rows = data.scan.filter((t) => t.name === name && t.order === 60);
  const last = rows.length - 1,
    a = rows[last - 1],
    b = rows[last];
  if (!(a.room > 20 && b.room <= 20 && normal > 0)) throw Error("20 µm 경계의 안팎 값을 확인하세요.");
  const u = (a.room - 20) / (a.room - b.room);
  const curve = rows.map((t, i) => {
    const down = i === last ? a.down + u * (b.down - a.down) : t.down;
    const room = i === last ? 20 : t.room;
    const traction = i === last ? a.traction + u * (b.traction - a.traction) : t.traction;
    return { down, room, extra: normal * down - (traction - rows[0].traction) };
  });
  const fold = curve.findIndex((r, i) => i > 0 && r.extra <= curve[i - 1].extra);
  const end = fold < 0 ? last : fold - 1;
  return { curve, end, fold: fold >= 0 };
}
export function support(name: Case, pf: number, normal: number, arm: number, friction: number = 0) {
  if (![normal, arm, friction].every(Number.isFinite) || normal <= 0 || arm <= 0 || friction < 0)
    throw Error("양수인 길이와 강성이 필요합니다.");
  const r = cell(name),
    load = weight + r.traction;
  // Replace the axial rise of the prescribed curved track with a true pendulum's rise.
  const bend = name === "sheet" ? 0 : (r.traction * 1000) / radius;
  const hang = (load * 1000) / arm;
  const stable = normal + r.kn / 1e6;
  const lower = r.kt < bend ? (load * 1000) / (bend - r.kt) : Infinity;
  const scan = envelope(name, normal);
  const limit = scan.curve[scan.end];
  const deviation = stable > 0 ? Math.max(0, limit.extra) : 0;
  const linear = steady(r.kt - bend, r.c, r.g, pf, hang);
  const diff = linear.delta * 0.01;
  const timescale = Math.sqrt((2 * r.room * mass) / load);
  return {
    load,
    bend,
    hang,
    stable,
    lower,
    deviation,
    scan,
    limit,
    linear,
    diff,
    detected: diff > 2 * friction,
    timescale,
  };
}
