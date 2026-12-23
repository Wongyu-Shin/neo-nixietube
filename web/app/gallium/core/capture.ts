import type { Reading } from "./charge";

type Lead = "C" | "R";
export type Point = { t: number; v: number };
export type Sampling = { mid: number; end: number; cf: number; r: number; maxGap: number };
export const timing: Sampling = { mid: 370, end: 600, cf: 47, r: 1, maxGap: 5 };
export const rawHeader = "t_s,channel,out_V";
const value = (s: string) => (/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(s) ? Number(s) : NaN);
export function readCapture(raw: string) {
  const [C, R] = readPair(raw, "C", "R");
  return { C, R };
}

export function readPair(raw: string, first: string, second: string): [Point[], Point[]] {
  if (raw.length > 1024 * 1024) throw Error("1 MiB 이하의 CSV를 사용하세요.");
  const lines = raw
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  if (lines.length < 2 || lines[0].trim() !== rawHeader)
    throw Error("머리글이 t_s,channel,out_V인 CSV가 필요합니다.");
  const points: [Point[], Point[]] = [[], []];
  let last = -Infinity;
  lines.slice(1).forEach((line, index) => {
    const col = line.split(",").map((v) => v.trim()),
      t = value(col[0]),
      v = value(col[2]),
      ch = col[1];
    if (
      col.length !== 3 ||
      (ch !== first && ch !== second) ||
      !Number.isFinite(t) ||
      !Number.isFinite(v) ||
      Math.abs(t) > 120
    )
      throw Error(index + 2 + "행의 시각, 채널과 전압을 확인하세요.");
    if (Math.abs(v) > 1.25) throw Error(index + 2 + "행이 ±1.25 V 판독 범위를 벗어납니다.");
    const pts = points[ch === first ? 0 : 1];
    if (t < last || (pts.length && pts[pts.length - 1].t >= t))
      throw Error(index + 2 + "행의 시각이 중복되거나 이전 값보다 이릅니다.");
    last = t;
    pts.push({ t, v });
  });
  return points;
}

export function integrate(points: Point[], p: Sampling, ch: Lead) {
  if (
    !Object.values(p).every((t) => Number.isFinite(t) && t > 0) ||
    p.end <= p.mid ||
    p.end > 120000 ||
    p.cf > 1000 ||
    p.r < 0.01 ||
    p.r > 100 ||
    p.maxGap > 20
  )
    throw Error("순서와 보정 계수 범위를 확인하세요.");
  const zero = points.filter((z) => z.t <= -0.005);
  if (zero.length < 5 || points.at(-1)!.t < p.end * 0.001)
    throw Error(ch + " 채널은 출발 5 ms 전까지 5개 이상, 도착까지 연속된 값이 필요합니다.");
  const reference = zero.reduce((a, z) => a + z.v, 0) / zero.length;
  const peak = zero.reduce((m, z) => Math.max(m, Math.abs(z.v - reference)), 0);
  const start = zero.length - 1;
  let prev = points[start],
    sum = 0,
    maxGap = 0;
  const charge = (z: Point) => -p.cf * (z.v - reference) - (1000 / p.r) * sum;
  let q = charge(prev);
  const sample: number[] = [];
  for (let j = start + 1; j < points.length && sample.length < 2; j++) {
    const z = points[j],
      dt = z.t - prev.t;
    maxGap = Math.max(maxGap, 1000 * dt);
    if (maxGap > p.maxGap + 1e-8)
      throw Error(ch + " 채널의 표본 사이가 " + maxGap.toFixed(2) + " ms까지 벌어집니다.");
    sum += dt * ((z.v + prev.v) * 0.5 - reference);
    const next = charge(z);
    while (sample.length < 2) {
      const at = (sample.length === 0 ? p.mid : p.end) * 0.001;
      if (z.t < at) break;
      sample.push(q + ((next - q) * (at - prev.t)) / dt);
    }
    q = next;
    prev = z;
  }
  if (sample.length !== 2) throw Error(ch + "의 기록 길이를 확인하세요.");
  return { mid: sample[0], end: sample[1], reference, peak, maxGap };
}

export function convert(raw: string, p: Sampling = timing, right?: { cf: number; r: number }) {
  const { C, R } = readCapture(raw);
  const a = integrate(C, p, "C"),
    b = integrate(R, right ? { ...p, ...right } : p, "R");
  const reading: Reading = { c: a.mid, r: b.mid, end: a.end, lateR: b.end };
  if (Object.values(reading).some((v) => !Number.isFinite(v) || Math.abs(v) > 1e5))
    throw Error("전하 판독 범위를 벗어났습니다.");
  return { a, b, reading };
}
