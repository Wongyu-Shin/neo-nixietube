import signatures from "./signatures.json";
export const surfaces = { soda: "맨유리", af: "불소수지 막" };
export type Kind = keyof typeof surfaces;
export type Resolution = "nominal" | "refined";
export const programs = {
  pair: "양수 다음 음수",
  reverse: "음수 다음 양수",
  positive: "양수 두 구간",
  negative: "음수 두 구간",
  neutral: "방울 전하만",
  uniform: "전 구간 양수",
};
export type Program = keyof typeof programs;
export type Shape = { program: Program; cut: number; width: number; scale: number; ratio: number };
export const initial: Shape = { program: "pair", cut: 1, width: 10, scale: 1, ratio: 1 };
export function density({ program, cut, width, scale, ratio }: Shape) {
  if (
    ![cut, width, scale, ratio].every(Number.isFinite) ||
    !Number.isInteger(cut) ||
    !Number.isInteger(width) ||
    width < 1 ||
    Math.abs(cut) + width > 30 ||
    scale < 0 ||
    ratio < 0
  )
    throw Error("두 구간의 위치와 밀도를 확인하세요.");
  const signs = {
    neutral: [0, 0],
    pair: [1, -1],
    reverse: [-1, 1],
    positive: [1, 1],
    negative: [-1, -1],
    uniform: [1, 1],
  }[program];
  return Array.from({ length: 60 }, (_, i) => {
    const d = i - 30 - cut;
    if (program === "uniform") return scale;
    if (d < -width || d >= width) return 0;
    return scale * (d < 0 ? signs[0] : signs[1] * ratio);
  });
}

const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
export type Reading = { c: number; r: number; end: number; lateR: number };
export function model(
  kind: Kind,
  resolution: Resolution,
  profile: number[],
  q0: number,
  life: number | null,
  width: number,
) {
  if (
    profile.length !== 60 ||
    ![...profile, width, q0].every(Number.isFinite) ||
    width <= 0 ||
    (life !== null && (!Number.isFinite(life) || life <= 0))
  )
    throw Error("60개 밀도, 초기 전하와 남는 거리를 확인하세요.");
  const data = signatures[kind][resolution],
    rod = signatures[kind].whole;
  const at = (index: 1 | 2, n: number) => {
    const rows = data[index],
      w = rod[index];
    const initial = profile.slice(0, n);
    const q = q0 - sum(initial) * width;
    const remaining = initial.map((s, i) => s * (life === null ? 1 : Math.exp(-(n - i - 0.5) / life)));
    const y = (key: 0 | 1, j: 0 | 2) =>
      rows.body[j] * q - data[0].body[j] * q0 + dot(rows.signals[key], remaining);
    return {
      q,
      remaining,
      c: y(0, 0),
      r: y(1, 2),
      rod: w.body * q - rod[0].body * q0 + dot(w.signals, remaining),
      beta: rows.body[2] / (rows.body[0] + rows.body[2]),
      sum: sum(remaining) * width,
      abs: sum(remaining.map(Math.abs)) * width,
    };
  };
  const mid = at(1, 37),
    late = at(2, 60);
  return { mid, late, reading: { c: mid.c, r: mid.r, end: late.c, lateR: late.r } };
}
export type Limits = {
  lower: number;
  upper: number;
  refC: number;
  refR: number;
  terminal: number;
  q0: number;
  qEnd: number;
  wall: number;
  negative: number;
  noise: number;
};
export const limits: Limits = {
  lower: 0.13,
  upper: 0.4,
  refC: 0.0002,
  refR: 0.000002,
  terminal: 0.0002,
  q0: 40,
  qEnd: 400,
  wall: 300,
  negative: 1e-4,
  noise: 0.1,
};
export function analyse(values: Reading, p: Limits = limits) {
  const { c, r, end, lateR } = values;
  const { lower: a, upper: b, refC, refR, terminal, q0, qEnd, wall, negative, noise } = p;
  if (
    ![c, r, end, lateR].every(Number.isFinite) ||
    ![a, b, refC, refR, terminal, q0, qEnd, wall, negative, noise].every(
      (x) => Number.isFinite(x) && x >= 0,
    ) ||
    a > b ||
    b <= 0 ||
    Math.max(b, negative, refC, refR, terminal) > 1
  )
    throw Error("전극 감도와 오차 범위를 확인하세요.");
  const stress = [a, b].map((t) => t * c - (1 - t) * r);
  const ref = q0 * Math.max(...[a, b].map((t) => t * refC + (1 - t) * refR));
  const early = ref + noise + negative * wall,
    last = q0 * refC + qEnd * terminal + noise;
  function range(low: number, high: number, cap: number) {
    const sign = low > 0 ? 1 : high < 0 ? -1 : 0;
    return { low, high, sign, minimum: Math.max(0, low, -high) / cap };
  }
  const x = range(Math.min(...stress) - early, Math.max(...stress) + early, b);
  const y = range(end - last, end + last, 1);
  const outside = Math.max(x.minimum, y.minimum) > wall || Math.abs(lateR) > wall + qEnd + refR * q0 + noise;
  return {
    x,
    y,
    outside,
    ref,
    early,
    last,
    minimum: Math.min(x.minimum, y.minimum),
    mixed: !outside && x.sign * y.sign < 0,
  };
}

export const heading = "x_mm,center_pc,right_pc";
export function template(y: Reading) {
  const fmt = (v: number) => v.toFixed(9);
  return [
    heading,
    "-30,0,0",
    "7," + fmt(y.c) + "," + fmt(y.r),
    "30," + fmt(y.end) + "," + fmt(y.lateR),
    "",
  ].join("\n");
}
export function parse(raw: string): Reading {
  if (raw.length > 4096) throw Error("파일이 깁니다. 머리글과 판독 세 줄만 남겨 주세요.");
  const rows = raw
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  if (rows.length !== 4 || rows[0].trim() !== heading)
    throw Error("예시 CSV의 머리글과 세 위치가 필요합니다.");
  const points = rows.slice(1).map((line, i) => {
    const a = line.split(",").map((t) => t.trim());
    if (
      a.length !== 3 ||
      a.some(
        (t) =>
          !/^[-+]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:[eE][-+]?[0-9]+)?$/.test(t) ||
          !Number.isFinite(Number(t)) ||
          Math.abs(Number(t)) > 1e5,
      )
    )
      throw Error(i + 2 + "번째 줄에 누락된 값이나 범위 밖의 값이 있습니다.");
    const [x, c, r] = a.map(Number);
    if (x !== [-30, 7, 30][i])
      throw Error("−30, 7, 30 mm 순서로 입력하세요. 임의의 위치를 반올림해 넣지 마세요.");
    return { c, r };
  });
  const [zero, m, t] = points;
  return { c: m.c - zero.c, r: m.r - zero.r, end: t.c - zero.c, lateR: t.r - zero.r };
}
