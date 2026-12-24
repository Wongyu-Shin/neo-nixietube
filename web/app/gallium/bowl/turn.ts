// Time is in ms and image coordinates are in px until the angular test.
const rad = Math.PI / 180;
const g = 9.80665;
function slopes(times: number[], x: number[]) {
  if (
    x.length !== times.length ||
    times.length < 3 ||
    times.some((t, i) => !Number.isFinite(t) || (i > 0 && t <= times[i - 1])) ||
    x.some((v) => !Number.isFinite(v))
  )
    throw new Error("시간과 위치를 확인하세요.");
  const out: { mid: number; v: number; w: number }[] = [];
  for (let j = 1; j < times.length; j++)
    for (let i = 0; i < j; i++) {
      const dt = times[j] - times[i];
      out.push({ mid: (times[j] + times[i]) / 2, v: (x[j] - x[i]) / dt, w: 2 / dt });
    }
  return out;
}
// Eliminate both launch position and velocity. Every lower limit on
// velocity has to lie below every upper limit at the chosen acceleration.
export function freeFall(times: number[], x: number[], gp: number, e: number) {
  if (!(gp > 0) || !(e >= 0)) throw new Error("잘못된 중력 또는 허용 오차");
  const rows = slopes(times, x);
  let low = -gp,
    high = gp;
  for (const a of rows)
    for (const b of rows) {
      const m = a.mid - b.mid,
        c = a.v - b.v - e * (a.w + b.w);
      if (Math.abs(m) < 1e-12) {
        if (c > 1e-11) return null;
      } else if (m > 0) low = Math.max(low, c / m);
      else high = Math.min(high, c / m);
    }
  if (low > high + 1e-12) return null;
  return { lo: Math.asin(Math.min(1, low / gp)) / rad, hi: Math.asin(Math.max(-1, high / gp)) / rad };
}
// Minimum error for one proposed orientation.
export function slack(times: number[], x: number[], gp: number, angle: number) {
  const rows = slopes(times, x);
  const h = gp * Math.sin(angle * rad);
  let value = 0;
  for (const a of rows)
    for (const b of rows) value = Math.max(value, (a.v - b.v - h * (a.mid - b.mid)) / (a.w + b.w));
  return value;
}
type Proof = {
  i: number;
  j: number;
  k: number;
  net: number;
  force: number;
  q: number;
  U: number;
  B: number;
  testAngle: number;
  down_min: number | null;
};
export function missing(ms: number[], lo: number[], hi: number[], down: number, rlo = 2.25, rhi = 2.48) {
  if (
    !(0 < rlo && rlo <= rhi) ||
    !Number.isFinite(down) ||
    ms.length !== lo.length ||
    lo.length !== hi.length ||
    ms.some((t, i) => !Number.isFinite(t + lo[i] + hi[i]) || lo[i] > hi[i] || (i > 0 && t <= ms[i - 1]))
  )
    throw new Error("각도·시각·반지름을 확인하세요.");
  const K = (500 * rhi) / rlo ** 2; // mm -> m
  let best: Proof | null = null;
  for (let i = 0; i < ms.length - 2; i++) {
    let U = hi[i],
      step = 0;
    for (let k = i + 1; k < ms.length; k++) {
      U = Math.max(U, hi[k]);
      step = Math.max(step, ms[k] - ms[k - 1]);
      const B = K * (step * 0.001) ** 2;
      if (g * B >= 1) continue;
      for (let j = i + 1; j < k; j++) {
        if (lo[j] <= hi[i] || lo[j] <= hi[k]) continue;
        const q = ((lo[j] - hi[k]) * rad) / (K * 1e-6 * ((ms[k] - ms[i]) ** 2 - (ms[j] - ms[i]) ** 2));
        const testAngle = U + (B * q) / rad;
        const net = q - g * Math.sin(Math.min(Math.PI / 2, (testAngle - down) * rad));
        if (!best || net > best.net)
          best = {
            i,
            j,
            k,
            q,
            net,
            force: Math.max(net, 0),
            U,
            B,
            testAngle,
            down_min: q > g ? null : testAngle - Math.asin(q / g) / rad,
          };
      }
    }
  }
  return best;
}
