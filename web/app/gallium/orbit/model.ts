import sample from "../orbit.json";

export const policy = sample.best;
export const materials = { metal: "갈륨·인듐", air: "공기", steel: "스테인리스" };
export type Material = keyof typeof materials;
export const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const pi = Math.PI,
  g = 9806.65;
export const presets = sample.curves.map((s) => ({ ...s, kind: s.kind as Material }));
export type Trial = Pick<
  (typeof presets)[number],
  | "name"
  | "kind"
  | "diameter"
  | "temperature"
  | "angle"
  | "x0"
  | "y0"
  | "lag"
  | "delay"
  | "scale"
  | "clean"
  | "shrink"
  | "release"
>;

export function liquid(m: Material, d: number, t: number, clean: number) {
  const rho = 1277 - 0.654 * t,
    mu = 12.1 * Math.exp(((-1233 + t) * t) / (9900 + 70 * t)),
    p = { metal: 6280, steel: 7900, air: 1.2 }[m];
  const factor = m === "steel" ? 1 : 1 + clean / (2 + (3 * (m === "metal" ? 0.00199 : 0.000018)) / mu);
  const u = ((p - rho) * d * d * 1e-6 * g * factor) / (18 * mu);
  return {
    rho,
    mu,
    u,
    factor,
    Re: (rho * Math.abs(u) * d * 1e-6) / mu,
    nu: (1e6 * mu) / rho,
    mass: (pi * d ** 3 * p) / 6000,
    weight: (pi * d ** 3 * Math.abs(p - rho) * g * 1e-6) / 6,
  };
}
export const captions: Record<string, string> = {
  guided: "기준 합금",
  passive: "일정 속도",
  air: "기포",
  mobile: "잘 흐르는 기포",
  steel: "강구",
  warm: "30°C",
  incline: "축 기울기",
  noise: "느린 응답",
};
export type Snapshot = {
  time: number;
  x: number;
  y: number;
  z: number;
  w: number;
  cmd: number;
  side: number;
  end: number;
};
export function flight(s: Trial) {
  if (
    !(s.kind in materials) ||
    !Object.values(s).every((x) => typeof x !== "number" || Number.isFinite(x)) ||
    s.diameter < 1 ||
    s.diameter > 5 ||
    s.temperature < 15 ||
    s.temperature > 35 ||
    Math.abs(s.angle) > 5 ||
    s.scale <= 0 ||
    s.lag <= 0 ||
    !Number.isInteger(s.delay) ||
    s.delay < 0 ||
    s.delay > 8 ||
    s.shrink < 0 ||
    s.shrink > 1 ||
    s.clean < 0 ||
    s.clean > 1 ||
    s.release < 0 ||
    s.release > 60
  )
    throw new RangeError("입력 범위를 확인하세요.");
  const m = liquid(s.kind, s.diameter, s.temperature, s.clean);
  const sign = Math.sign(m.u),
    u = Math.abs(m.u),
    down = u * Math.cos((s.angle * pi) / 180),
    axial = -m.u * Math.sin((s.angle * pi) / 180),
    dt = 0.02,
    d = Math.exp(-dt / s.lag),
    a = s.diameter / 2,
    step = (policy.slew * pi) / 300,
    cap = (policy.rpm * pi) / 30,
    ripple = s.name === "noise" ? 0.18 : 0;
  const feed = (u * s.scale) / policy.x;
  let x = s.x0,
    y = sign * s.y0,
    z = 0,
    w = 0,
    cmd = 0,
    square = 0,
    good = 0,
    rot = 0,
    smallest = 1e3;
  const points: Snapshot[] = [];
  const memory = Array.from({ length: s.delay }, () => [x, y]);
  let stop: "side" | "end" | "time" = "time";
  for (let i = 0; i <= 3000; i++) {
    const time = i * dt;
    const side = 24 - a - Math.hypot(x, y),
      end = 13 - a - Math.abs(z);
    smallest = Math.min(smallest, side, end);
    if (side <= 3 || end <= 3) stop = side <= end ? "side" : "end";
    if (i % 5 === 0 || stop !== "time") {
      if (stop === "time") {
        memory.push([x, y]);
        const [X, Y] = memory.shift()!;
        const cx = X + ripple * Math.sin(1.37 * time),
          cy = Y + ripple * Math.cos(0.89 * time);
        const err = ((cx - policy.x) ** 2 + cy * cy - policy.radius ** 2) / policy.radius ** 2;
        const want = clamp(
          feed * (time < s.release ? 1 - ((policy.gain * cy) / policy.radius) * err : 1),
          0,
          cap,
        );
        cmd += clamp(want - cmd, -step, step);
      }
      points.push({ time, x, y: y * sign, z, w: w * sign, cmd: cmd * sign, side, end });
    }
    if (stop !== "time" || i === 3000) break;
    const wm = cmd + (w - cmd) * Math.sqrt(d),
      alpha = (wm * wm * m.u) / g,
      flow = wm - ((cmd - wm) * m.u) / (g * s.lag);
    const xx = x + 0.5 * dt * (alpha * x - flow * y);
    const yy = y + 0.5 * dt * (alpha * y + flow * x - down * (1 - (s.shrink * (x * x + y * y)) / 576));
    const prev = x - policy.x,
      h = y;
    x += dt * (alpha * xx - flow * yy);
    y += dt * (alpha * yy + flow * xx - down * (1 - (s.shrink * (xx * xx + yy * yy)) / 576));
    z += dt * axial;
    w = cmd + (w - cmd) * d;
    if (i >= 1500) {
      rot += Math.atan2(prev * y - h * (x - policy.x), prev * (x - policy.x) + h * y) / (2 * pi);
      const e = Math.hypot(x - policy.x, y) - policy.radius;
      square += e * e;
      if (Math.abs(e) <= 2) good++;
    }
  }
  const finished = stop === "time",
    last = points.at(-1)!;
  return {
    points,
    m,
    last,
    feed,
    stop,
    complete: finished && rot >= 2 && good >= 1350,
    smallest,
    rms: finished ? Math.sqrt(square / 1500) : null,
    turns: finished ? rot : null,
    band: finished ? good / 1500 : null,
  };
}

export function rpm(w: number) {
  return (w * 30) / pi;
}

export function atTime(points: Snapshot[], t: number) {
  const n = clamp(Math.floor(t * 10), 0, points.length - 1);
  const a = points[n],
    b = points[Math.min(n + 1, points.length - 1)];
  const f = b.time === a.time ? 0 : clamp((t - a.time) / (b.time - a.time), 0, 1);
  const row = { ...a };
  for (const k of Object.keys(a) as (keyof Snapshot)[]) row[k] = a[k] * (1 - f) + b[k] * f;
  return row;
}
