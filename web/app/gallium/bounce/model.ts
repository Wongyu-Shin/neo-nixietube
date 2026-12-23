import cells from "../bounce-gates.json";
import data from "../bounce.json";

export const { path, verify, refine, side, patch, mass, g, satellite } = data;
export const { summary, specs, checks, count } = cells;
export type Gate = (typeof summary)[number];
export const choices: Record<string, string> = {
  "0": "기준 · 밑판 1 mm · 내경 8 mm",
  "1": "얇은 밑판 · 0.17 mm",
  "2": "두꺼운 밑판 · 8 mm",
  "3": "유리 비유전율 6.7",
  "4": "좁은 관 · 내경 6.5 mm",
  "5": "넓은 관 · 내경 11 mm",
};
export const basic = {
  cell: 0,
  d: 2,
  x: 1,
  pre: 0.1,
  signal: 0.085,
  err: 0.01,
  old: 1,
  bias: 1,
  reverse: 0,
  extra: 0,
};
export type Settings = typeof basic;
export function choose(cell: number, d: number, x: number) {
  const s = specs[cell];
  const r =
    s &&
    summary.find(
      (a) => a.thickness === s[0] && a.eps === s[1] && a.bore === s[2] && a.target === d && a.shift === x,
    );
  if (!r) throw new RangeError("계산된 조건에 없습니다.");
  return r;
}

export function transfer(h: Settings, preError = h.err, gate?: Pick<Gate, "local" | "ref">) {
  const { cell, d, x, pre, signal, err, old, bias, reverse: b, extra } = h;
  if (
    ![...Object.values(h), preError].every(Number.isFinite) ||
    Math.min(preError, err, old, bias, b, extra) < 0 ||
    b > 1
  )
    throw new RangeError("입력 범위를 확인하세요.");
  const { local: r, ref } = gate ?? choose(cell, d, x);
  const prior = (Math.abs(pre) + preError + old * ref.memory + bias * 0.001 * ref.offset) / ref.lo;
  const loss = [prior * r.approach, old * r.memory, 0.001 * bias * r.offset, err, extra];
  const E = loss.reduce((a, v) => a + v, 0);
  const lower = r.lo - b * r.hi,
    upper = r.hi - b * r.lo;
  if (lower <= 0) return { prior, loss, E, local: r, ref, answer: null };
  // The minor sign can be anywhere from 0 to b times the major sign.
  const min = lower / (1 - b),
    max = upper / (1 - b);
  const a = signal - E,
    c = signal + E;
  return {
    prior,
    loss,
    E,
    local: r,
    ref,
    answer: {
      min,
      max,
      step: (2 * E) / min,
      lo: a / (a < 0 ? min : max),
      hi: c / (c < 0 ? max : min),
      nullBound: (Math.abs(signal) + E) / min,
    },
  };
}

export const area = Math.PI * patch ** 2;
export function flight(d: number, v: number, life: number, back: number) {
  if (![d, v, life, back].every(Number.isFinite) || d < 1.1 || v < 0 || life < 0 || back < 0 || back > 1)
    throw new RangeError("유효한 높이와 속도를 입력하세요.");
  const a = g / 1000,
    dy = d - 1.1,
    speed = Math.sqrt(2 * a * dy);
  if (v < speed) return { speed, t: null, left: 0 };
  const t = dy === 0 ? 0 : (2 * dy) / (v + Math.sqrt(Math.max(0, v * v - speed * speed)));
  const left = (1 - back) * (life ? Math.exp(-t / life) : 1);
  return { speed, t, left };
}
export function coefficient(q: number, c: (typeof path)[number]) {
  const energy = c.energy * q * q;
  return { energy, voltage: q * c.axisV, pad: q * c.gain, head: (energy * 1e-9) / (mass * g) };
}
export const recorded = (v: number) => path.find((r) => r.d === v)!;

// Piecewise-linear FEM energy. With exponential return to the main drop,
// acceleration on each segment is -g - a exp(-2u / life).
export function coupled(d: number, v: number, life: number, back: number, q: number) {
  const ball = flight(d, v, life, back);
  if (![1.5, 2, 2.5].includes(d) || q < 0 || q > 80 || !Number.isFinite(q))
    throw new RangeError("비행 조건을 확인하세요.");
  const nodes = path.filter((r) => r.d >= 1.1 && r.d <= d);
  let elapsed = 0,
    speed = v,
    work = 0,
    max = 1.1;
  const g0 = g / 1000;
  for (let j = 1; j < nodes.length; j++) {
    const delta = nodes[j].d - nodes[j - 1].d;
    const a0 = q * (1 - back) * (life ? Math.exp(-elapsed / life) : 1);
    const a = (((nodes[j].energy - nodes[j - 1].energy) / delta) * a0 * a0 * 1e-12) / mass;
    function at(u: number) {
      const x = life ? (2 * u) / life : 0;
      const p = x < 0.0001 ? 1 - x / 2 + (x * x) / 6 - (x * x * x) / 24 : -Math.expm1(-x) / x;
      const b = x < 0.0001 ? 0.5 - x / 6 + (x * x) / 24 - (x * x * x) / 120 : (1 - p) / x;
      return { y: speed * u - u * u * (g0 / 2 + a * b), v: speed - u * (g0 + a * p) };
    }
    // Velocity decreases throughout. Stop before extrapolating past the apex.
    let lo = 0,
      hi = speed / g0;
    for (let k = 0; k < 46; k++) {
      const mid = (hi + lo) / 2;
      if (at(mid).v > 0) lo = mid;
      else hi = mid;
    }
    const top = at(hi).y;
    if (top < delta - 1e-11) {
      return {
        t: null,
        reach: max + top,
        left: 0,
        work: work + mass * 1e12 * ((speed * speed) / 2 - g0 * top),
        arrival: 0,
        ball,
      };
    }
    lo = 0;
    for (let k = 0; k < 46; k++) {
      const mid = (hi + lo) / 2;
      if (at(mid).y < delta) lo = mid;
      else hi = mid;
    }
    const next = Math.max(0, at(hi).v);
    work += mass * 1e12 * ((speed * speed - next * next) / 2 - g0 * delta);
    elapsed += hi;
    speed = next;
    max = nodes[j].d;
  }
  return {
    t: elapsed,
    reach: max,
    left: (1 - back) * (life ? Math.exp(-elapsed / life) : 1),
    work: Math.max(0, work),
    arrival: speed,
    ball,
  };
}
