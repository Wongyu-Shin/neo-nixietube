import stock from "./stock.json";
import windowData from "./window.json";
export type Material = {
  t: number;
  glass: number;
  q: number;
  sd: number;
  gap: number;
  order: number;
  ok: boolean;
  room?: number;
  e?: number;
  small?: number;
  k?: number;
  c?: number;
  g?: number;
  force?: number;
};
export type SetName = "stock" | "spread" | "detail";
export function check(row: Material, pf: number, k: number) {
  if (!(pf >= 0 && k >= 0 && Number.isFinite(pf + k))) throw Error("용량과 가로 강성을 확인하세요.");
  if (
    !row.ok ||
    row.e == null ||
    row.small == null ||
    row.room == null ||
    row.k == null ||
    row.c == null ||
    row.g == null ||
    row.force == null
  )
    return null;
  const open = row.k + (row.g * row.g) / (row.c + pf);
  const usable = row.room >= 20 && row.e >= 0.5 && row.small > 0;
  const lower = -open,
    upper = -row.k;
  const flip = usable && k > lower && k < upper;
  return {
    usable,
    lower,
    upper,
    flip,
    tied: row.k + k,
    open: open + k,
    room: row.room,
    margin: Math.min(k - lower, upper - k),
    load: row.force,
  };
}
export const materialCases: Record<SetName, Material[]> = {
  stock: stock.rows,
  spread: windowData.rows,
  detail: windowData.checks,
};
export function choices(source: SetName) {
  const a = materialCases[source];
  const values = (key: "q" | "gap") => Array.from(new Set(a.map((r) => r[key]))).sort((a, b) => a - b);
  return { charges: values("q"), gaps: values("gap") };
}
export function testWindow(rows: Material[], pf: number, k: number) {
  const data = rows.map((t) => ({ raw: t, state: check(t, pf, k) }));
  const solved = data.flatMap((r) => (r.state ? [r.state] : [])),
    ok = solved.filter((t) => t.usable);
  const hits = ok.filter((t) => t.flip);
  const room = ok.length ? Math.min(...ok.map((t) => t.room)) : null;
  const low = ok.length ? Math.max(...ok.map((t) => t.lower)) : null;
  const high = ok.length ? Math.min(...ok.map((t) => t.upper)) : null;
  const complete = !!ok.length && ok.length === data.length;
  const possible = complete && low !== null && high !== null && Math.max(low, 0) < high;
  const weakest = complete ? Math.min(...ok.map((t) => t.margin)) : null;
  return {
    data,
    solved: solved.length,
    valid: ok.length,
    pass: hits.length,
    room,
    low,
    high,
    complete,
    possible,
    weakest,
  };
}
