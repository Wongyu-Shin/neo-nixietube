import book from "../ratio.json";
export const { meta, history, audit, coeff, refine, tests, charge } = book;
export type Kind = keyof typeof history;
export const names: Record<Kind, string> = {
  free: "두 면이 함께 이동",
  shift: "이동하며 기판 간격 변화",
  stop: "아래쪽만 마지막 50 µs 정지",
  slow: "느리게 이동",
  pin: "두 접촉선 모두 고정",
  bow: "위만 이동하고 기판 흔들림",
  excess: "범위 밖 · 기판 흔들림 5배",
};
export type Frame = { age: number; r: number; q: number };
export type Setup = {
  step: number;
  window: number;
  err: number;
  gain: number;
  bias: number;
  tau: number;
  sync: number;
  qerr: number;
  gate: number;
  mv: number;
};
export const initial: Setup = {
  step: 10,
  window: 0.05,
  err: 1,
  gain: 25,
  bias: book.bias,
  tau: 100,
  sync: 0,
  qerr: 0.05,
  gate: 0.25,
  mv: 3,
};
export type Load = {
  id: number;
  r: number;
  q: number;
  alpha: number;
  prior: number;
  other: number;
  pattern: number;
  width: number;
  data: Float64Array;
};
export function decode(buf: ArrayBuffer): Load[] {
  if (buf.byteLength !== meta.cols * meta.count * 8)
    throw RangeError("읽어 온 기판 계산표의 길이가 다릅니다.");
  const a = new DataView(buf),
    seen = new Set<number>();
  return Array.from({ length: meta.count }, (_, i) => {
    const entry = Float64Array.from({ length: meta.cols }, (_, j) =>
      a.getFloat64((i * meta.cols + j) * 8, true),
    );
    const [id, r, q, alpha, prior, other, pattern, width] = entry,
      data = entry.subarray(8);
    if (
      entry.some((v) => !Number.isFinite(v) || v < 0) ||
      !Number.isSafeInteger(id) ||
      seen.has(id) ||
      !alpha ||
      !r ||
      !q ||
      !width ||
      data.length !== 61 ||
      data[0] ||
      data.some((v, n) => !Number.isSafeInteger(v) || (n > 0 && v < data[n - 1]))
    )
      throw RangeError("기판 계산표의 순서와 값이 맞지 않습니다.");
    seen.add(id);
    return { id, r, q, alpha, prior, other, pattern, width, data };
  });
}
export function sample(k: Kind, step: number) {
  if (![5, 10, 15, 20, 25, 50, 100].includes(step) || !Object.hasOwn(names, k))
    throw RangeError("측정 간격이나 기록을 확인하세요.");
  return history[k].filter((u) => u.age % step === 0);
}
export function toText(data: Frame[]) {
  return data.map(({ age, r, q }) => [age, +r.toFixed(5), +q.toFixed(5)].join(", ")).join("\n");
}
export function parse(s: string): Frame[] {
  return s
    .trim()
    .split(/\r?\n/)
    .map((line, i) => {
      const z = line.trim().split(/\s*,\s*|\s+/);
      if (z.length !== 3 || z.some((v) => !v || !Number.isFinite(+v)))
        throw RangeError(i + 1 + "번째 줄에 경과 시간, 원판 용량, 고리 용량을 숫자로 입력하세요.");
      const [age, r, q] = z.map(Number);
      return { age, r, q };
    });
}

export function matches(r: number, q: number, win: number, extra = 0) {
  return win === 0 || (Math.abs(r - 5250) + extra <= 5250 * win && Math.abs(q - 1200) + extra <= 1200 * win);
}

export function travel(record: Frame[], s: Setup) {
  if (record.length < 2 || record.length > 301 || record[0].age !== 0)
    throw RangeError("0 µs부터 시작하는 2~301개 시점을 넣으세요.");
  if (
    Object.values(s).some((x) => !Number.isFinite(x) || x < 0) ||
    s.tau < 1 ||
    s.bias < book.bias ||
    ![0, 0.05, 0.1].includes(s.window)
  )
    throw RangeError("판정에 쓸 범위를 확인하세요.");
  const { r, q } = record[0];
  if (!matches(r, q, s.window, s.gain))
    throw RangeError("현재 용량과 절대 오차가 선택한 범위를 벗어납니다. 기판 선별 범위를 넓히세요.");
  if (r < 3200 - s.gain || r > 9600 + s.gain || q < 750 - s.gain || q > 2200 + s.gain)
    throw RangeError("현재 용량이 모형으로 확인한 범위를 벗어납니다.");
  let prev = -1,
    lo = 0;
  return record.map((v, i) => {
    const { age } = v;
    if (
      ![age, v.r, v.q].every(Number.isFinite) ||
      age <= prev ||
      age > 300 ||
      v.r <= 0 ||
      v.q <= 0 ||
      Math.max(v.r, v.q) > 30000
    )
      throw RangeError(
        i +
          1 +
          "번째 줄의 시간이나 용량을 확인하세요. 시간은 300 µs까지 오름차순, 용량은 0 초과 30,000 fF 이하입니다.",
      );
    const dr = v.r - r,
      dq = v.q - q;
    if (
      dr < -0.53 * age - s.err ||
      dr > 0.71 * age + s.err ||
      dq < -0.03 * age - s.err ||
      dq > 1.33 * age + s.err
    )
      throw RangeError(i + 1 + "번째 줄의 용량 변화율이 모형 범위를 벗어납니다. 단위와 간격을 확인하세요.");
    const projected = 208 * (9 * dq - dr);
    const low = (projected - 2080 * s.err) / (r + s.gain) - (s.bias * age) / 100;
    lo = Math.max(lo, low);
    if (lo > 0.2 * age + 1e-8)
      throw RangeError("후퇴 거리의 하한이 계산 범위를 넘습니다. 단위, 진동, 재접촉을 확인하세요.");
    prev = age;
    return { age, at: Math.floor(lo), low: lo, estimate: projected / r, dq: v.q - q, dr: v.r - r };
  });
}

type Signal = { id: number; alpha: number; band: number; signal: number };
export function margins(rows: Signal[], gate: number, qerr: number) {
  // At a fixed e, the worst empty hypothesis lies at the max of one of
  // two lines. Select a pair and solve its linear zero exactly.
  if (!rows.length || ![gate, qerr].every((x) => Number.isFinite(x) && x >= 0)) throw RangeError("기판 조건");
  let e = 0,
    need = 0,
    zero = 0;
  for (let n = 0; n < 32; n++) {
    const err = n ? e : qerr;
    let plus = rows[0],
      minus = plus;
    for (const v of rows) {
      if (v.band + (err + gate) * v.alpha > plus.band + (err + gate) * plus.alpha) plus = v;
      if (v.band + (err - gate) * v.alpha > minus.band + (err - gate) * minus.alpha) minus = v;
    }
    let lo = Infinity,
      worst0 = -1,
      worst1 = -1;
    const pair = [plus, minus];
    for (const j of rows) {
      const den = j.signal / 6;
      if (!n) zero = Math.max(zero, den > 0 ? (j.band + (1 + j.alpha) * qerr) / den : Infinity);
      for (const i of pair) {
        const m = 2 + i.alpha + j.alpha;
        const take = i.band + j.band + gate * Math.abs(i.alpha - j.alpha);
        if (!n) need = Math.max(need, den > 0 ? (take + m * qerr) / den : Infinity);
        const diff = j.signal - take - m * err;
        if (diff < lo) {
          lo = diff;
          worst0 = i.id;
          worst1 = j.id;
          e = (j.signal - take) / m;
        }
      }
    }
    if (Math.abs(lo) < 1e-12)
      return {
        e,
        worst0,
        worst1,
        need: Number.isFinite(need) ? need : null,
        nullLimit: Number.isFinite(zero) ? zero : null,
      };
  }
  throw Error("최악 조건 수렴 실패");
}
export function solve(table: Load[], data: Frame[], s: Setup) {
  const frames = travel(data, s);
  const accepted = table.filter((z) => matches(z.r, z.q, s.window));
  if (!accepted.length) throw RangeError("선택한 기판이 없습니다.");
  if (!accepted.some((t) => t.width >= frames[frames.length - 1].low - 1e-6))
    throw RangeError("계산된 접촉 폭을 벗어난 기록입니다.");
  const exp = frames.map((t) => Math.exp(-(t.age + s.sync) / s.tau));
  const rows = accepted.map((z) => {
    let signal = 0,
      last = 0;
    for (let i = 1; i < frames.length; i++) {
      const area = z.data[frames[i].at];
      signal += 6e-6 * (area - last) * exp[i];
      last = area;
    }
    return { id: z.id, alpha: z.alpha, band: 30 * z.prior + 6 * z.other + 0.001 * s.mv * z.pattern, signal };
  });
  return {
    frames,
    rows,
    compatible: rows.length,
    signal: Math.min(...rows.map((w) => w.signal)),
    ...margins(rows, s.gate, s.qerr),
  };
}
