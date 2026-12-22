import { quote } from "../prism/model";

export const order = {
  print: ["P10 인쇄·필름 가정", 8000],
  bottle: ["P0 사각 병", 520],
  bottlePost: ["병 배송", 3000],
  lens: ["직각 프리즘 한 개", quote[0][1] / 2],
  lensPost: ["프리즘 배송 한 번", quote[1][1]],
  liquid: quote[2],
  liquidPost: quote[3],
  sheet: quote[4],
  sheetPost: quote[5],
  tools: quote[6],
  extra: ["추가 공구·출력·배송", 0],
} as const;
export const kinds = { print: "P10 평면판", air: "P0 기포", one: "P1 물방울", two: "P2 흐름" };
export type Kind = keyof typeof kinds;
export type Item = keyof typeof order;
export const keys = Object.keys(order) as Item[];
export const prices = Object.fromEntries(keys.map((k) => [k, String(order[k][1])])) as Record<Item, string>;
export type Order = { chosen: Kind[]; separate: boolean; costs: Record<Item, string>; cap: string };
export const initial: Order = { chosen: ["air"], separate: false, costs: prices, cap: "50000" };
function won(v: string) {
  if (!/^[0-9]{1,8}$/.test(v)) return NaN;
  return +v;
}
export function total(input: Order) {
  const { chosen: v, separate, costs, cap } = input;
  const [p, a, b, c] = (["print", "air", "one", "two"] as const).map((k) => v.includes(k));
  const q = {
    print: +p,
    bottle: +a,
    bottlePost: +a,
    lens: c ? 2 : +b,
    lensPost: b && c && separate ? 2 : +(b || c),
    liquid: +(a || c),
    liquidPost: +(a || c),
    sheet: +c,
    sheetPost: +c,
    tools: +(a || b || c),
    extra: 1,
  };
  const lines = keys
    .filter((k) => q[k])
    .map((key) => ({ key, units: q[key], price: won(costs[key]), subtotal: q[key] * won(costs[key]) }));
  const base = lines.reduce((n, row) => n + row.subtotal, 0);
  const sum = Math.ceil((base * 115) / 100);
  return {
    valid: Number.isFinite(base) && Number.isFinite(won(cap)),
    lines,
    base,
    sum,
    remaining: won(cap) - sum,
  };
}

export const outcomes = {
  yes: "띠가 휘며 움직임",
  still: "빛은 보이지만 정지",
  clear: "투명하게만 보임",
  stuck: "벽에 붙음",
  stop: "누출·불안정으로 중단",
};
export type Outcome = keyof typeof outcomes;
export type Observation = { card: "A" | "B"; distance: 30 | 100; status: Outcome; mm: string; time: string };
export function valid(row: Observation) {
  const check = (v: string) => /^(\d{1,4})(\.\d{1,3})?$/.test(v) && +v > 0;
  return (
    ["A", "B"].includes(row.card) &&
    [30, 100].includes(row.distance) &&
    Object.hasOwn(outcomes, row.status) &&
    (row.mm === "" || check(row.mm)) &&
    (row.time === "" || check(row.time))
  );
}
export function overview(records: Observation[], card: "A" | "B", distance: number) {
  const rows = records.filter((x) => x.card === card && x.distance === distance);
  const times = rows
    .flatMap((x) => (x.time && x.status !== "stuck" && x.status !== "stop" ? [+x.time] : []))
    .sort((a, b) => a - b);
  return {
    count: rows.length,
    hit: rows.filter((x) => x.status === "yes").length,
    stuck: rows.filter((x) => x.status === "stuck").length,
    median: times.length ? (times[(times.length - 1) >> 1] + times[times.length >> 1]) / 2 : null,
  };
}
export function exportRows(records: Observation[]) {
  if (!records.every(valid)) throw Error("기록값을 확인하세요.");
  return [
    "run,card,distance_cm,status,diameter_mm,time_40mm_s",
    ...records.map((r, i) => [i + 1, r.card, r.distance, r.status, r.mm, r.time].join(",")),
  ].join("\r\n");
}
export function importRows(s: string) {
  const rows = s
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  if (rows.shift() !== exportRows([]) || rows.length > 5000)
    throw Error("P0에서 내보낸 CSV를 사용하세요. 최대 5,000행입니다.");
  return rows.map((line, i) => {
    const v = line.split(",");
    const r = { card: v[1], distance: +v[2], status: v[3], mm: v[4], time: v[5] } as Observation;
    if (v[0] !== String(i + 1) || v.length !== 6 || !valid(r))
      throw Error(i + 2 + "행의 번호와 관찰값을 확인하세요.");
    return r;
  });
}
