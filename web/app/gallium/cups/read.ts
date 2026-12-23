import record from "./return.json";
import trace from "./trace.json";
export type Key = keyof typeof record.cases;
export const labels: Record<Key, string> = {
  normal: "±230 fC 이동",
  unequal: "갈 때와 올 때 다른 속도",
  same: "접촉 없는 대조",
  offset: "홀더만 40 mV 변화",
  smudge: "막대 오염 위치 변화",
  corner: "접합선에만 묻음",
  fast: "0.1초마다 37% 잔류",
  flip: "반대 부호",
  unpaired: "한쪽만 대전",
  sub: "±30 fC 이동",
};
export const hints: Record<Key, string> = {
  normal:
    "유리판에 +230 fC, 금속에 −230 fC를 넣었습니다. 두 막대에 +80 fC와 −100 fC가 있고 홀더 전위는 +100 mV, −100 mV입니다.",
  unequal:
    "같은 전하입니다. 안쪽으로 갈 때 0.67초, 밖으로 갈 때 0.27초입니다. 중간 파형을 비교하려면 두 시계를 따로 맞춰야 합니다.",
  same: "두 시편의 순전하가 처음부터 끝까지 0입니다. 막대와 홀더가 만든 배경은 그대로입니다.",
  offset:
    "시편은 그대로 0 fC입니다. 홀더 전위만 +100에서 +60 mV, −100에서 −60 mV로 바뀝니다. 끝점 계산의 기본 전위 안정 조건을 위반합니다.",
  smudge:
    "전하가 없는 시편입니다. 유리 쪽 11 mm의 +80 fC가 2 mm의 +180 fC로, 금속 쪽 10 mm의 −100 fC가 3 mm의 −200 fC로 바뀝니다. 두 막대에서 달라진 절댓값은 각각 260, 300 fC입니다.",
  corner:
    "원래 깨끗한 막대와 시편의 접합선에 +180 fC와 −180 fC가 생깁니다. 시편으로 넘어간 양은 0입니다. 막대 끝과 시편 뒷면은 같은 좌표입니다.",
  fast: "출발 때 ±230 fC가 있었지만 0.10초에 36.8%씩 남습니다. 도착 전 이미 대부분 사라져 이동 중 전하가 일정하다는 가정이 맞지 않습니다.",
  flip: "금속 쪽이 +230 fC, 유리 쪽이 −230 fC입니다. 부호를 미리 고정하지 않고 두 채널을 따로 풉니다.",
  unpaired: "유리 쪽에 +230 fC를 넣고 금속 쪽은 0으로 뒀습니다. 외부로 오간 전하를 찾는 대조입니다.",
  sub: "유리 쪽 +30 fC, 금속 쪽 −30 fC입니다. 이 조건에서 검출하지 못한 양을 0으로 결론 내리면 안 됩니다.",
};
export type Budget = typeof record.bounds.inputs;
export const budget = record.bounds.inputs;
export const cap = 11.31;
export function errorTerms(b: Budget) {
  if (!Object.values(b).every((n) => Number.isFinite(n) && n >= 0 && n <= 1e7))
    throw Error("오차 한도를 확인하세요.");
  return {
    heads: 0.00074 * b.heads,
    static: 0.00074 * b.static,
    changed: b.changed,
    geometry: 3 * 0.00074 * cap * b.potential,
    bias: b.capacitance * b.drift,
    repeat: b.repeat,
    meter: 2 * b.meter,
  };
}
export function interval(values: number[], b: Budget = budget, area = 4.62) {
  if (values.length !== 2 || values.some((x) => !Number.isFinite(x)) || !(area > 0 && area <= 1000))
    throw Error("전하나 면적을 확인하세요.");
  const terms = errorTerms(b);
  const error = Object.values(terms).reduce((a, v) => a + v, 0);
  const [g, m] = values;
  const low = values.map((z) => z - error),
    high = values.map((z) => z + error);
  const opposite = (low[0] > 0 && high[1] < 0) || (low[1] > 0 && high[0] < 0);
  const balance = Math.max(low[0], -high[1]) <= Math.min(high[0], -low[1]);
  const density = low.map((x, j) => [x / (1000 * area), high[j] / (1000 * area)]);
  return { terms, error, low, high, opposite, balance, density, sum: [g + m - 2 * error, g + m + 2 * error] };
}
export type Leg = { t: number[]; v: number[] };
function numeric(word: string) {
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?$/.test(word.trim())) return NaN;
  return Number(word);
}
export function parse(text: string, duration = 0.4) {
  if (!(duration >= 0.2 && duration <= 3)) throw Error("이동 시간은 0.20~3.00초여야 합니다.");
  const rows = text
    .replace(/^\uFEFF/, "")
    .replace(/\r?\n$/, "")
    .split(/\r?\n/);
  if (rows.shift() !== "t_s,channel,out_V") throw Error("첫 줄은 t_s,channel,out_V여야 합니다.");
  const a: Leg[] = [
    { t: [], v: [] },
    { t: [], v: [] },
  ];
  let last = -Infinity;
  for (let j = 0; j < rows.length; j++) {
    const r = rows[j].split(",");
    const c = j % 2;
    if (r.length !== 3 || r[1] !== "GM"[c]) throw Error(j + 2 + "행에서 G와 M의 순서나 열 수를 확인하세요.");
    const t = numeric(r[0]),
      z = numeric(r[2]);
    if (!(t >= -0.202 && t <= duration + 0.08) || (j > 0 && Math.abs(t - last - 1 / 600) > 0.0001))
      throw Error(j + 2 + "행의 시각이나 표본 간격을 확인하세요.");
    if (!(Math.abs(z) < 0.256 - 0.256 / 32768))
      throw Error(j + 2 + "행의 전압이 잘못되었거나 측정 범위 끝에 닿았습니다.");
    last = t;
    a[c].t.push(t);
    a[c].v.push(z);
  }
  if (a[0].t.length === 0 || a[0].t.length !== a[1].t.length) throw Error("두 채널을 한 쌍으로 기록하세요.");
  return a;
}
function avg(seq: number[]) {
  return seq.reduce((a, b) => a + b, 0) / seq.length;
}
function width(seq: number[]) {
  return Math.max(...seq) - Math.min(...seq);
}
const q = (v: number, s: number) => -1000 * (100 * v + 0.1 * s);
export function readLeg({ t, v }: Leg, duration: number, inward: boolean) {
  if (
    t.length !== v.length ||
    t.length < 32 ||
    t[0] > -0.16 ||
    t[t.length - 1] < duration + 0.05 ||
    t.some((z, i) => !Number.isFinite(z) || !Number.isFinite(v[i]) || (i > 0 && z <= t[i - 1]))
  )
    throw Error("시작과 끝의 정지 기록을 확인하세요.");
  const all = t.map((_, i) => i);
  const pre = all.filter((i) => t[i] >= -0.18 && t[i] <= -0.01),
    post = all.filter((i) => t[i] >= duration + 0.01 && t[i] <= duration + 0.055);
  if (pre.length < 45 || post.length < 10) throw Error("기준선 또는 도착 후 정지 구간이 너무 짧습니다.");
  let s = 0;
  const a = t.map((z, i) => (i === 0 ? 0 : (s += (z - t[i - 1]) * 0.5 * (v[i - 1] + v[i]))));
  const raw = v.map((value, i) => q(value, a[i]));
  const centre = avg(pre.map((i) => t[i])),
    origin = avg(pre.map((i) => raw[i]));
  const bias =
    pre.reduce((z, i) => z + (t[i] - centre) * raw[i], 0) / pre.reduce((z, i) => z + (t[i] - centre) ** 2, 0);
  const correct = (z: number, value: number) => value - origin - bias * (z - centre);
  const drift = raw.map((value, i) => correct(t[i], value));
  const end = post.map((i) => drift[i]);
  function at(x: number) {
    let j = 0;
    while (j + 1 < t.length - 1 && t[j + 1] < x) j++;
    const d = x - t[j];
    const z = v[j] + ((v[j + 1] - v[j]) * d) / (t[j + 1] - t[j]);
    return correct(x, q(z, a[j] + (d * (v[j] + z)) / 2));
  }
  const axis = trace.clock.map((z) => (inward ? duration * (1 - z / 0.4) : (duration * z) / 0.4));
  const grid = axis.map((z) => at(z) - (inward ? at(duration) : 0));
  return {
    y: avg(end),
    pre: width(pre.map((i) => drift[i])),
    post: width(end),
    bias,
    start: pre.length,
    stop: post.length,
    grid,
    t,
    v,
  };
}
export function leg(text: string, duration: number, inward: boolean) {
  return parse(text, duration).map((x) => readLeg(x, duration, inward));
}
export function pair(before: string, after: string, ti = 0.4, to = 0.4) {
  const a = leg(before, ti, true),
    b = leg(after, to, false);
  const delta = trace.axis.map((_, j) => [0, 1].map((ch) => b[ch].grid[j] - a[ch].grid[j]));
  const values = a.map((r, j) => r.y + b[j].y);
  return { legs: [a, b], delta, values, durations: [ti, to] };
}
export function stamp(name: Key) {
  const r = record.cases[name];
  return { legs: r.legs, delta: r.delta, values: r.verdict.estimate };
}
export function eventWarning(name: Key | "custom", target: "fit" | "park", b: number, error = 0) {
  if (name === "custom")
    return "실제 파일에서는 가정을 자동으로 확인할 수 없습니다. 무접촉 왕복, 홀더 전위와 시편 고정 상태를 따로 확인한 경우에만 구간을 해석하세요.";
  if (name === "fast")
    return "이 예제에서 전하가 도중에 사라집니다. 정지 상태에서 남은 전하와 분리 순간의 양이 다릅니다.";
  if (name === "offset" && target === "park" && error < 80)
    return "이 예제의 전위 변화가 설정을 넘습니다. 홀더 한 개는 40 mV씩 두 위치에서 달라집니다.";
  if (name === "smudge" || name === "corner") {
    const needed = target === "park" ? (name === "smudge" ? 1120 : 720) : name === "smudge" ? 300 : 180;
    if (b < needed)
      return (
        "실제로 바꾼 막대 전하가 허용 범위보다 큽니다. 아래 판정이 틀릴 수 있습니다. 이 예제에서 필요한 한도는 최소 " +
        needed +
        " fC입니다."
      );
  }
  return "";
}
