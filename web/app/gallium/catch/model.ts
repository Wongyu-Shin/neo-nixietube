import book from "../bounce-meter.json";
import { basic, transfer } from "../bounce/model";
export const names: Record<string, string> = {
  noStep: "0 pC · 충돌 신호만",
  pulse: "+0.25 pC · 충돌 신호 포함",
  clean: "+0.25 pC · 충돌 신호 제외",
  negative: "−0.25 pC · 반대 부호",
  fast: "+1 pC · 0.10 ms 후 37%",
  slow: "+1 pC · 5 ms 후 37%",
  one: "+1 pC · 유지",
  prior: "초기 전하 10 pC · 새 전하 0",
  sharp: "5 µs 교란 · 0.8 pC",
  strong: "5 µs 교란 · 5 pC",
  neutral: "전하도 교란도 없는 기준",
};
export const { examples, gates, impact, exit, assessment, tests } = book;
export const fileName = (name: string) => "metal-bounce-input-" + name + ".csv";
export const header = "t_ms,out_mV,blank_mV";
export const setup = {
  rf: 1,
  cf: 10,
  diffUV: 36,
  cal: 0.5,
  jitter: 10,
  other: 5,
  old: 1,
  reverse: 0,
  bias: 1,
};
export function exampleFloor(key: string) {
  const a = assessment.find((v) => v.name === key && v.bits === 16 && v.sps === 16 && v.rf === 1);
  if (!a) throw new RangeError("확인할 수 없는 예시입니다.");
  return Math.ceil(1000 * Math.max(a.preResidual, a.localResidual));
}
export type Calibration = typeof setup;
export type Signal = { t: number[]; u: number[]; blank: number[]; v: number[]; maxGap: number };
const num = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/;
export function decode(s: string): Signal {
  if (s.length > 8_000_000) throw Error("파일은 8 MB 이내로 준비하세요.");
  const lines = s
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  if (lines.shift() !== header) throw Error("열 이름과 단위가 다릅니다. 첫 행을 확인하세요.");
  if (lines.length < 5 || lines.length > 100001) throw Error("표본은 5개에서 100,001개 사이여야 합니다.");
  const t: number[] = [],
    u: number[] = [],
    blank: number[] = [],
    v: number[] = [];
  let maxGap = 0;
  for (let i = 0; i < lines.length; i++) {
    const row = lines[i].split(",").map((s) => s.trim());
    if (row.length !== 3 || !row.every((x) => num.test(x) && Number.isFinite(+x)))
      throw Error(i + 2 + "행의 숫자 또는 열 개수를 확인하세요.");
    const [a, b, c] = row.map(Number);
    if ((!i && a !== 0) || (i && a - t[i - 1] < 1e-7) || a > 10000)
      throw Error(i + 2 + "행의 시간을 확인하세요. 0 ms부터 10초 이내의 증가하는 값이 필요합니다.");
    if (Math.max(Math.abs(b), Math.abs(c)) >= 1450)
      throw Error(i + 2 + "행이 지정한 전압 범위를 벗어났습니다. 포화 여부를 확인하세요.");
    if (i) maxGap = Math.max(maxGap, a - t[i - 1]);
    t.push(a);
    u.push(b);
    blank.push(c);
    v.push((b - c) / 1000);
  }
  return { t, u, blank, v, maxGap };
}

function lower(t: number[], x: number) {
  let a = 0,
    b = t.length - 1;
  while (b - a > 1) {
    const i = (a + b) >> 1;
    if (t[i] > x) b = i;
    else a = i;
  }
  return a;
}
export function sample(s: Signal, at: number[], tune: Calibration = setup) {
  const { rf, cf, diffUV, cal, jitter, old, reverse, bias, other } = tune;
  const eps = cal * 0.01,
    gap = jitter * 0.001;
  if (
    !Object.values(tune).every(Number.isFinite) ||
    Math.min(cal, diffUV, old, other, bias, reverse, jitter) < 0 ||
    reverse > 1 ||
    eps >= 1 ||
    rf <= 0 ||
    cf <= 0
  )
    throw Error("회로 오차와 단위를 확인하세요.");
  const { t, v } = s;
  if (
    at.length !== 4 ||
    at.some(
      (x, i) =>
        !Number.isFinite(x) ||
        x - gap < 0 ||
        x + gap > t[t.length - 1] ||
        (i > 0 && x - at[i - 1] <= 2 * gap),
    )
  )
    throw Error("측정 구간이 겹치거나 기록의 범위를 벗어났습니다.");
  const integral = [0];
  for (let i = 1; i < t.length; i++)
    integral.push(integral[i - 1] + (v[i - 1] + v[i]) * 0.5 * (t[i] - t[i - 1]));
  function point(time: number) {
    const i = lower(t, time),
      a = time - t[i],
      dv = (v[i + 1] - v[i]) / (t[i + 1] - t[i]);
    const volts = v[i] + dv * a;
    const sum = integral[i] + (v[i] + volts) * 0.5 * a;
    return { volts, sum, F: cf * volts + sum / rf };
  }
  function window(time: number) {
    const center = point(time);
    let dt = 0,
      du = 0,
      dI = 0;
    const add = (x: number) => {
      const r = point(x);
      dt = Math.max(dt, Math.abs(r.F - center.F));
      du = Math.max(du, Math.abs(r.volts - center.volts));
      dI = Math.max(dI, Math.abs(r.sum - center.sum));
    };
    // Both the primitive and the charge may have interior extrema.
    const a = time - gap,
      b = time + gap;
    add(a);
    add(b);
    for (let j = lower(t, a); j <= lower(t, b); j++) {
      if (t[j] >= a && t[j] <= b) add(t[j]);
      const slope = (v[j + 1] - v[j]) / (t[j + 1] - t[j]);
      if (!slope) continue;
      const zero = t[j] - v[j] / slope;
      for (const z of [zero, zero - cf * rf]) {
        if (z >= a && z <= b && z >= t[j] && z <= t[j + 1]) add(z);
      }
    }
    return { ...center, du, dI, dt };
  }
  const read = (i: number) => {
    const a = window(at[i]),
      b = window(at[i + 1]),
      span = at[i + 1] - at[i] + 2 * gap;
    const cap = cf * (a.volts - b.volts),
      leak = (a.sum - b.sum) / rf;
    const timing = a.dt + b.dt;
    const voltage = (2 * cf * (1 + eps) + span / (rf * (1 - eps))) * diffUV * 1e-6;
    const parts =
      (Math.abs(cap) + cf * (a.du + b.du)) * eps + ((Math.abs(leak) + (a.dI + b.dI) / rf) * eps) / (1 - eps);
    const error = timing + voltage + parts + 0.001 * other;
    return { cap, leak, value: cap + leak, timing, voltage, parts, error };
  };
  const ref = read(0),
    impact = read(2);
  const result = transfer(
    { ...basic, pre: ref.value, signal: impact.value, err: impact.error, old, bias, reverse },
    ref.error,
  );
  return { ref, impact, result };
}
