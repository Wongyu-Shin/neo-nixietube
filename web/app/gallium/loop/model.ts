import book from "../split-null.json";
export const cases: Record<string, string> = {
  carry: "전하 보존",
  through: "계속 통함",
  open: "계속 절연",
  fool: "누설 반례",
  on: "시작 저항 1 GΩ",
  late: "6 mm에서 분리",
  short: "분리 뒤 300 GΩ",
  good: "분리 뒤 1 TΩ",
};
export const inputNames = Object.keys(cases);
export const scale = book.scale;
export const header = "t_ms,target_mV,blank_mV,cal_mV";
export const fullHeader = [
  "t_ms",
  ...["target", "blank", "cal"].flatMap((v) => ["p1", "n1", "n2", "p2"].map((s) => v + "_" + s + "_mV")),
].join(",");
export type Trace = { t: number[]; z: number[]; a: number[]; b: number[]; wide: boolean; repeat: number };
export type Features = { duration: number; z: number[]; a: number[]; b: number[] };
export type Tolerance = { end: number; mean: number; ref: number; factor: number; other: number };
export const defaults: Tolerance = { end: 100, mean: 10, ref: 5, factor: 3, other: 5 };
const numeric = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
export function parse(s: string): Trace {
  if (s.length > 8_000_000) throw Error("파일은 8 MB 이내로 준비하세요.");
  const lines = s
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  const schema = lines.shift()?.trim(),
    wide = schema === fullHeader;
  if (!wide && schema !== header) throw Error("첫 행의 열 이름과 단위를 예제와 맞춰 주세요.");
  if (lines.length < 3 || lines.length > 100001) throw Error("행 수는 3~100,001개여야 합니다.");
  const t: number[] = [],
    curves = [[], [], []] as number[][];
  let repeat = 0;
  for (let i = 0; i < lines.length; i++) {
    const cells = lines[i].split(",").map((v) => v.trim());
    if (cells.length !== (wide ? 13 : 4) || !cells.every((v) => numeric.test(v) && Number.isFinite(+v)))
      throw Error(i + 2 + "행의 숫자나 열 개수를 확인하세요.");
    const [time, ...v] = cells.map(Number);
    if ((!i && time !== 0) || (i && time <= t[i - 1]) || time > 10000)
      throw Error(i + 2 + "행의 시간 오류입니다. ms 단위로 0에서 시작하고 증가해야 합니다.");
    if (v.some((q) => Math.abs(q) > 5000)) throw Error(i + 2 + "행의 보정 전압이 5,000 mV를 넘었습니다.");
    t.push(time);
    for (let j = 0; j < 3; j++) {
      if (wide) {
        const [p, r, s, u] = v.slice(4 * j, 4 * j + 4);
        curves[j].push((p - r - s + u) / 4000);
        repeat = Math.max(repeat, Math.abs(p - u) / 2, Math.abs(r - s) / 2);
      } else curves[j].push(v[j] / 1000);
    }
  }
  return { t, z: curves[0], a: curves[1], b: curves[2], wide, repeat };
}
export function features(r: Trace): Features {
  function read(v: number[]) {
    let sum = 0;
    for (let i = 1; i < r.t.length; i++) sum += (v[i] + v[i - 1]) * 0.5 * (r.t[i] - r.t[i - 1]);
    return [v.at(-1)! - v[0], sum];
  }
  return { duration: r.t.at(-1)!, z: read(r.z), a: read(r.a), b: read(r.b) };
}
function fit(a: number[], b: number[], z: number[], ref: number) {
  const det = a[0] * b[1] - a[1] * b[0];
  const c = (-a[1] * ref) / det,
    g = (a[0] * ref) / det;
  if (Math.abs(det) <= 1e-12 || !(c > 0 && g > 0) || ![c, g, det].every(Number.isFinite)) return null;
  return { c, g, det, pad: c * z[0] + g * z[1], ratio: (c * z[0] + g * z[1]) / scale };
}
export function estimate(r: Features, e: Tolerance, ref = book.ref) {
  if (
    ![ref, e.mean, e.end, e.ref, e.factor, e.other, r.duration].every(Number.isFinite) ||
    !(
      ref > 0 &&
      e.end >= 0 &&
      e.mean >= 0 &&
      e.other >= 0 &&
      e.ref >= 0 &&
      e.ref < 100 &&
      e.factor >= 0 &&
      e.factor < 100 &&
      r.duration > 0
    )
  )
    throw Error("오차 한도와 기준 신호를 확인하세요.");
  const nominal = fit(r.a, r.b, r.z, ref);
  if (!nominal) return null;
  let lo = Infinity,
    hi = -Infinity;
  const center = [...r.a, ...r.b, ...r.z];
  for (let m = 0; m < 64; m++) {
    const w = center.map(
      (v, j) => v + (m & (1 << j) ? 1 : -1) * 1e-6 * (j % 2 ? e.mean * r.duration : e.end),
    );
    const u = fit(w.slice(0, 2), w.slice(2, 4), w.slice(4), ref);
    if (!u || u.det * nominal.det <= 0) return null;
    for (const sign of [-1, 1])
      for (const extra of [-1, 1])
        for (const d of [-1, 1]) {
          const ratio =
            (u.pad * (1 + (sign * e.ref) / 100) + (extra * e.other) / 1000) /
            (scale * (1 + (d * e.factor) / 100));
          lo = Math.min(lo, ratio);
          hi = Math.max(hi, ratio);
        }
  }
  return { ...nominal, lo, hi };
}
export function cumulative(s: Trace, stats: { c: number; g: number }) {
  let a = 0;
  return s.z.map((v, i) => {
    if (i) a += 0.5 * (v + s.z[i - 1]) * (s.t[i] - s.t[i - 1]);
    return stats.c * (v - s.z[0]) + stats.g * a;
  });
}
export function conditions(s: Trace) {
  const notes = [];
  const dt = s.t.slice(1).map((v, i) => v - s.t[i]);
  if (Math.abs(s.t.at(-1)! - 153) > 0.01) notes.push("전체 길이가 기준 주기 153 ms와 다릅니다.");
  if (dt.some((d) => d > 1 / 16 + 1e-6)) notes.push("가장 긴 표본 간격이 62.5 µs를 넘습니다.");
  if (![s.z, s.a, s.b].every((v) => Math.abs(v[0]) <= 0.0001))
    notes.push("첫 표본 영점이 100 µV를 넘습니다.");
  if ([...s.z, ...s.a, ...s.b].some((v) => Math.abs(v) >= 1.25))
    notes.push("가정한 입력 여유 1.25 V를 벗어납니다.");
  return notes;
}

// Keep all extrema in each bucket for plotting. Integration always uses every row.
export function screenRows(rows: number[], curves: number[][], columns = 620) {
  if (rows.length <= 10 * columns) return rows;
  const result = new Set([rows[0], rows[rows.length - 1]]);
  const n = Math.ceil(rows.length / columns);
  for (let k = 0; k < rows.length; k += n) {
    for (const seq of curves) {
      let lo = rows[k],
        hi = lo;
      for (let i = k + 1; i < Math.min(rows.length, k + n); i++) {
        if (seq[rows[i]] < seq[lo]) lo = rows[i];
        if (seq[rows[i]] > seq[hi]) hi = rows[i];
      }
      result.add(hi);
      result.add(lo);
    }
  }
  return Array.from(result).sort((x, y) => x - y);
}
