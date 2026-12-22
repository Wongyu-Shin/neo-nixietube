import fields from "../patch-fields.json";
import profiles from "../profiles.json";

export const shape = profiles.shapes[1];
export const track = fields.tracks.base.filter((r) => r.x >= 0);
export const positions = fields.paths.map((row) => row.x);
export const fractions = [-0.2, -0.05, 0, 0.05, 0.2, 1];
export const times = fields.moving.filter((r) => r.x === 0 && r.contact === 1).map((r) => r.t);

export function work(index: number, charge: number, tilt: number) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= track.length ||
    !Number.isFinite(charge) ||
    !Number.isFinite(tilt) ||
    charge < 0 ||
    tilt < 0 ||
    tilt > 90
  )
    throw RangeError("work");
  const r = track[index],
    a = track[0],
    before = track[Math.max(index - 1, 0)],
    after = track[Math.max(index, 1)];
  const k = charge / 100;
  // nJ per mm = µN, and mN per mm travelled gives µJ of work.
  const drag = ((after.nJ - before.nJ) * k ** 2) / (after.x - before.x);
  const downhill = shape.mass * 9.80665 * Math.sin((tilt * Math.PI) / 180) * 1000;
  return {
    x: r.x,
    energy: r.nJ * k ** 2,
    volts: r.volts * k,
    delta: (r.nJ - a.nJ) * k ** 2,
    downhill,
    gravity: downhill * r.x,
    drag,
    interval: [before.x, after.x],
    matchV: (charge * a.volts) / r.volts,
    matchEnergy: charge * Math.sqrt(a.nJ / r.nJ),
  };
}

export function ohms(time: number, speed: number) {
  if (!(time >= 0 && speed > 0) || !Number.isFinite(speed) || !Number.isFinite(time))
    throw RangeError("sheet");
  return time === 0 ? Infinity : 1e15 / speed / time;
}

export function moving(x: number, t: number, edge: number, ratio: number, charge: number) {
  const r = fields.moving.find((r) => r.x === x && r.t === t && r.contact === edge);
  const i = fractions.indexOf(ratio);
  if (!r || i === -1 || !(charge >= 0 && Number.isFinite(charge))) throw RangeError("run");
  const k = charge / 100;
  const combine = (v: number[]) => k * (v[0] + ratio * v[1]);
  return {
    x,
    generated: charge * (1 + (ratio * r.extra) / 16),
    left: combine(r.Q),
    local: combine(r.local),
    volts: k * r.peaks[i],
    energy: k ** 2 * (r.energy[0] + ratio * (r.energy[1] + ratio * r.energy[2])),
  };
}

export function band(low: number | null, upper: number | null, gamma: number) {
  if (low === null || upper === null) return "표본 구간 미계산";
  return gamma * low > 1
    ? "표본 구간 전체가 1 위"
    : gamma * upper < 1
      ? "표본 구간 전체가 1 아래"
      : "표본 구간에 1 포함";
}
