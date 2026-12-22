import { plates } from "../split/model";
import bench from "../split-meter.json";

export const states = { through: "계속 통함", open: "처음부터 절연", carry: "전하를 나눠 가짐" };
export type State = keyof typeof states;
export const order = Object.keys(states) as State[];
export type Params = {
  kind: State;
  speed: number;
  rf: number;
  disconnect: number;
  fill: number;
  resistance: number | null;
};
export const defaults: Params = {
  kind: "carry",
  speed: 100,
  rf: 0.1,
  disconnect: 0,
  fill: 1,
  resistance: null,
};
export const speeds = Object.fromEntries([25, 50, 100, 150, 200].map((k) => [k, k + " mm/s"]));
export const resistors = { "0.1": "100 MΩ · 5%", "1": "1 GΩ · 30%" };
export const windows = bench.windows;
export const preset = (s: Params) => bench.summary.find((r) => r.rf === s.rf && r.speed === s.speed)!;

// Exact recurrence for a one-pole op-amp under a constant input current
// on each substep. Voltage is relative to the stationary reference.
// Time ms, capacitance pF, resistor GΩ and current nA.
function response(dt: number, rf: number, cf = 10, cin = 60, gbw = 1400, gain = 100000) {
  const a = 2 * Math.PI * gbw,
    b = a / gain;
  const c = (-a * cf - 1 / rf) / (cf + cin),
    d = (1 / rf - b * cf) / (cf + cin),
    e = -a,
    h = -b;
  const mean = (c + h) / 2,
    det = (a + b) / rf / (cf + cin),
    gap = Math.sqrt(mean * mean - det);
  if (!Number.isFinite(gap) || !(gap > 0 && dt > 0 && rf > 0)) throw Error("동작 범위를 벗어난 회로입니다.");
  const fast = mean - gap,
    slow = det / fast;
  const u = Math.exp(slow * dt),
    v = Math.exp(fast * dt);
  const diag = (u + v) / 2,
    F = (u - v) / (2 * gap);
  const a11 = diag + F * (c - mean),
    a12 = F * d,
    a21 = F * e,
    a22 = diag + F * (h - mean);
  let node = 0,
    out = 0;
  return (input: number) => {
    const dc = (input * rf * gain) / (gain + 1);
    const x = node + dc / gain,
      y = out - dc;
    node = -dc / gain + a11 * x + a12 * y;
    out = dc + a21 * x + a22 * y;
    return { mv: out * 1000, node: node * 1e6 };
  };
}
export function waveform(config: Params) {
  const { kind, speed, rf, disconnect, fill, resistance } = config;
  if (
    ![speed, rf, disconnect, fill, resistance ?? 1].every(Number.isFinite) ||
    !(
      speed > 0 &&
      rf > 0 &&
      disconnect >= 0 &&
      disconnect <= 14 &&
      fill >= 0 &&
      fill <= 1 &&
      (resistance ?? 1) > 0
    ) ||
    !order.includes(kind) ||
    (fill !== 1 && disconnect !== 0) ||
    !Number.isInteger(2 * disconnect)
  )
    throw Error("시험 범위 밖의 조건입니다.");
  const n = bench.steps,
    path = plates.large.path;
  const dy = 0.5 / n,
    dt = (1000 * dy) / speed;
  const step = response(dt, rf);
  let prev = 0,
    q = 0,
    cmPrev = 1,
    target = 0;
  const trace = Array.from({ length: (path.length - 1) * n + 1 }, (_, i) => {
    const j = Math.min(path.length - 2, Math.floor(i / n)),
      r = i / n - j;
    const interp = (k: "cm" | "tm" | "cp") => (1 - r) * path[j][k] + r * path[j + 1][k];
    const cm = interp("cm"),
      tm = interp("tm"),
      cp = interp("cp");
    const y = i * dy,
      next = 0.025 * tm;
    if (kind === "through") q = next;
    else if (kind === "open") q = 0;
    else if (y <= disconnect) q = fill * next;
    else if (resistance !== null) {
      const z = (dt * (1 / cm + 1 / cmPrev)) / resistance;
      const k = -Math.expm1(-z),
        w = z < 1e-5 ? z / 2 - (z * z) / 6 : 1 - k / z;
      q += k * (target - q) + w * (next - target);
    }
    const pad = (cp - (tm * tm) / cm) * 0.025 + (tm / cm) * q;
    const current = i ? (pad - prev) / dt : 0;
    const point = step(current);
    prev = pad;
    target = next;
    cmPrev = cm;
    return {
      ...point,
      y,
      q,
      t: i * dt,
      pad,
      pa: current * 1000,
      volts: (2 * (target - q)) / cm,
      contrast: pad - 0.025 * cp,
    };
  });
  const [A, B] = windows.map(([lo, hi]) => {
    const j = Math.round(lo / dy),
      t = Math.round(hi / dy);
    return trace.slice(j, t).reduce((s, z, i) => s + (z.mv + trace[j + i + 1].mv) / 2, 0) / (t - j);
  });
  const peak = Math.min(...trace.map((z) => z.mv));
  const last = trace.at(-1)!;
  return { trace, A, B, peak, last, ratio: last.q / (0.025 * path[0].tm) };
}
export function classify(config: Params, error: number, values = waveform(config)) {
  if (!(Number.isFinite(error) && error >= 0)) throw Error("허용 오차를 확인하세요.");
  const band = preset(config);
  return order.filter((_, i) =>
    [values.A, values.B].every(
      (v, j) => v >= band.bounds[i][0][j] - error && v <= band.bounds[i][1][j] + error,
    ),
  );
}
