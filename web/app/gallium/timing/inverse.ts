// All times in ms, charges in pC. A single polarity is assumed across the record.
// Bounds are conditional on a positive mixture of decays and a known time origin.
export type Gate = { start: number; width: number; low: number; high: number };
export type Part = { charge: number; rate: number };
type Pair = [number, number];
export type Limit = { initial: number; first: number; second: number; parts: Part[] };
export const header = "start_ms,width_ms,low_pC,high_pC";
export const example = (name: "same" | "tolerant" | "null" | "early" | "jump" | "reverse" = "same") => {
  const lines = {
    same: ["12,12", "10,10"],
    tolerant: ["11.8,12.2", "9.8,10.2", "8.2,8.6"],
    null: ["-1,1", "-1,1"],
    early: ["-1,1", "-1,1"],
    jump: ["11.8,12.2", "9.8,10.2", "4,5"],
    reverse: ["-12.2,-11.8", "-10.2,-9.8", "-8.6,-8.2"],
  }[name];
  const lag = name === "early" ? 0.02 : name === "null" ? 2 : 1;
  const width = name === "early" ? 0.05 : 0.25;
  return [header, ...lines.map((r, i) => [lag + i * 0.5, width, r].join(","))].join("\n") + "\n";
};
const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
export function parse(raw: string): Gate[] {
  if (raw.length > 8192) throw Error("8 KB 이내의 짧은 기록을 사용하세요.");
  const rows = raw
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  if (rows.shift()?.trim() !== header) throw Error("첫 줄에 " + header + " 를 적어 주세요.");
  if (rows.length < 2 || rows.length > 3) throw Error("한 위치의 시간 구간 2개 또는 3개가 필요합니다.");
  return rows.map((line, i) => {
    const columns = line.split(",").map((c) => c.trim());
    if (columns.length !== 4 || !columns.every((c) => number.test(c) && Number.isFinite(+c)))
      throw Error(i + 2 + "행에서 단위를 뺀 숫자 네 개를 확인하세요.");
    const [start, width, low, high] = columns.map(Number);
    if (columns.some((c) => Number(c) === 0 && /[1-9]/.test(c.split(/[eE]/)[0])))
      throw Error("숫자가 너무 작습니다. 지수를 확인하세요.");
    return { start, width, low, high };
  });
}
function inspect(gates: Gate[]) {
  if (gates.length !== 2 && gates.length !== 3) throw Error("시간 구간은 두 개 또는 세 개입니다.");
  const { start, width } = gates[0];
  const step = gates[1].start - start;
  for (const [i, g] of gates.entries()) {
    if (
      ![g.start, g.width, g.low, g.high].every(Number.isFinite) ||
      g.start < 0 ||
      g.start > 1e5 ||
      g.width < 1e-4 ||
      g.width > 1e4
    )
      throw Error("시작은 0~100000 ms, 평균 길이는 0.0001~10000 ms입니다.");
    if (g.low > g.high || [g.low, g.high].some((v) => Math.abs(v) > 1e6 || (v !== 0 && Math.abs(v) < 1e-9)))
      throw Error("전하의 하한과 상한 순서, 범위(0 또는 절댓값 10⁻⁹~10⁶ pC)를 확인하세요.");
    if (
      Math.abs(g.width - width) > 1e-10 * width ||
      Math.abs(g.start - start - step * i) > 1e-9 * Math.abs(step)
    )
      throw Error("같은 길이와 같은 간격으로 기록해야 합니다.");
  }
  if (step < width * (1 - 1e-10)) throw Error("구간을 시간순으로 정렬하고 서로 겹치지 않게 해 주세요.");
  return { start, width, step };
}
// Mean, over one gate, of exp(-rate*t). Its reciprocal without the initial delay.
function factor(x: number) {
  return x === 0 ? 1 : x / -Math.expm1(-x);
}
export function signal(parts: Part[], t: number, w = 0) {
  return parts.reduce((sum, p) => sum + (p.charge * Math.exp(-p.rate * t)) / factor(p.rate * w), 0);
}

function limit(parts: Part[], first: number, second: number): Limit {
  const initial = parts.reduce((u, p) => u + p.charge, 0);
  if (!Number.isFinite(initial) || parts.some((p) => p.charge < 0 || !Number.isFinite(p.rate)))
    throw Error("역산 범위를 벗어났습니다. 첫 측정을 앞당기세요.");
  return { initial, first, second, parts };
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const tol = (x: number, y: number) => 1e-12 * Math.max(Math.abs(x), Math.abs(y));
export function bounds(gates: Gate[], tau: number | null, sign: 1 | -1 = 1) {
  const { start, width, step } = inspect(gates);
  if (tau !== null && !(tau >= 1e-4 && tau <= 1e6))
    throw Error("가장 짧은 시정수 가정은 0.0001~1000000 ms로 정하세요.");
  if (tau !== null && (start / tau > 60 || step / tau > 32 || step / tau < 1e-8))
    throw Error("기록 시각과 시정수의 비가 너무 크거나 작아 수치 판정을 보류합니다.");
  // No lower bound on tau permits arbitrarily large finite rates, not a zero lifetime.
  const floor = tau === null ? 0 : Math.exp(-step / tau);
  const bins: Pair[] = gates.map((g) => {
    const [low, high] = sign === 1 ? [g.low, g.high] : [-g.high, -g.low];
    if (high < 0)
      throw Error("선택한 부호와 반대쪽에만 있는 구간입니다. 반전을 한 부호의 감쇠로 맞출 수 없습니다.");
    return [Math.max(0, low), high];
  });
  const [[a, b], [c, d], third] = bins;
  const lo = Math.max(a, c);
  // If the 2nd reading is exactly zero, any finite lifetime requires both readings to be zero.
  let hi = d === 0 ? 0 : floor === 0 ? b : Math.min(b, d / floor);
  if (lo > hi + tol(lo, hi))
    throw Error("두 측정 범위를 만족하는 감쇠가 없습니다. 시각·부호·시정수 가정과 추가 대전을 확인하세요.");
  hi = Math.max(lo, hi);
  const first2 = Math.min(d, lo);
  const slow = lo === 0 ? 0 : Math.log(lo / first2) / step;
  const lower = limit(
    [{ charge: lo * factor(width * slow) * Math.exp(start * slow), rate: slow }],
    lo,
    first2,
  );
  let upper: Limit | null;
  if (hi === 0 || c === hi) upper = limit([{ charge: hi, rate: 0 }], hi, hi);
  else if (tau === null) upper = null;
  else {
    const y = Math.min(hi, Math.max(c, floor * hi));
    const fast = clamp((hi - y) / -Math.expm1(-step / tau), 0, hi);
    upper = limit(
      [
        { charge: fast * factor(width / tau) * Math.exp(start / tau), rate: 1 / tau },
        { charge: hi - fast, rate: 0 },
      ],
      hi,
      y,
    );
  }
  // Third moment as a consistency check only. With two readings x,y,
  // y²/x ≤ Y3 ≤ (1+floor)y−floor*x. Optimize over the feasible measurement box.
  const leastAt = floor ? clamp(c / floor, lo, hi) : hi;
  const mostAt = clamp(d, lo, hi);
  const low3 = leastAt === 0 ? 0 : Math.max(c, floor * leastAt) ** 2 / leastAt;
  const high3 = Math.max(0, (1 + floor) * Math.min(d, mostAt) - floor * mostAt);
  // The unknown-lifetime envelope includes its limiting endpoints.
  const conflicts =
    !!third &&
    (third[1] + tol(third[1], low3) < low3 ||
      third[0] > high3 + tol(third[0], high3) ||
      (third[1] === 0 && lo > 0));
  return { lower, upper, start, width, step, sign, bins, low3, high3, conflicts, tau };
}

export function plan(target: number, limit: number, width: number, tau: number) {
  if (![target, limit, width, tau].every((v) => v > 0 && Number.isFinite(v)))
    throw Error("시간과 전하량은 모두 양수로 입력하세요.");
  const gain = factor(width / tau);
  const maximum = tau * Math.log(target / (limit * gain));
  const atZero = target / gain;
  return { maximum, atZero };
}
