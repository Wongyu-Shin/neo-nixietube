import screen from "./screen.json";
import full from "./full.json";
const distinct = (k: number) => Array.from(new Set(screen.values.map((r) => r[k])));
export const thickness = distinct(0),
  gaps = distinct(1),
  radii = distinct(2),
  slots = distinct(3);
export const K = full.K;
export type Criteria = { extra: number; goal: number; room: number; minimum: number };
export const baseline: Criteria = { extra: 0, goal: 10, room: 20, minimum: 0.5 };
export function percent(c: number, g: number, ff: number) {
  return (100 * g * g) / (c + ff / 1000) / K;
}
export function judge(c: Criteria, room: number, e: number, odd: number, cap: number, g: number) {
  const ratio = percent(cap, g, c.extra);
  const valid = room >= c.room && Math.min(e, odd) >= c.minimum,
    pass = valid && ratio >= c.goal;
  return { ratio, valid, pass, limit: 1000 * ((100 * g * g) / (K * c.goal) - cap) };
}
export function inspect(i: number, c: Criteria, fine = true) {
  const row = screen.values[i];
  if (
    !row ||
    ![c.extra, c.goal, c.room, c.minimum].every(Number.isFinite) ||
    c.extra < 0 ||
    c.goal <= 0 ||
    c.room < 0 ||
    c.minimum < 0
  )
    throw Error("비교 범위를 확인하세요.");
  const [t, h, r, d] = row;
  const y = fine ? full.rows[i] : row.slice(4);
  const shape = { i, t, h, r, d };
  if (!y.length) return { ...shape, result: null };
  const [room, e, odd, cap, g, peak, force, residual] = y;
  return {
    ...shape,
    result: { room, e, odd, cap, g, peak, force, residual, ...judge(c, room, e, odd, cap, g) },
  };
}
export type Cell = ReturnType<typeof inspect>;
export function summary(c = baseline, fine = true) {
  const cells = screen.values.map((_, i) => inspect(i, c, fine));
  const ok = cells.filter((x) => x.result !== null),
    valid = ok.filter((x) => x.result?.valid);
  const pass = valid.filter((x) => x.result?.pass);
  const best = valid.reduce<Cell | null>((a, b) => (a && a.result!.ratio >= b.result!.ratio ? a : b), null);
  return { cells, ok, valid, pass, best };
}
export function csv(c: Criteria, fine: boolean) {
  const lines = [
    [
      "id",
      "degree",
      "t_um",
      "gap_um",
      "R_mm",
      "d_mm",
      "extra_fF",
      "min_ratio_pct",
      "min_room_um",
      "min_stiffness",
      "solved",
      "room_um",
      "even",
      "odd",
      "C_pF",
      "Gamma_pC_mm",
      "peak_Pa",
      "F_uN",
      "surface_error_V",
      "ratio_pct",
      "pass",
    ],
  ];
  for (const { i, t, h, r, d, result: a } of summary(c, fine).cells) {
    const fields = [
      i,
      (fine ? full : screen).mesh.degree,
      t * 1000,
      h * 1000,
      r,
      d,
      c.extra,
      c.goal,
      c.room,
      c.minimum,
      Number(!!a),
    ];
    if (a) fields.push(a.room, a.e, a.odd, a.cap, a.g, a.peak, a.force, a.residual, a.ratio, Number(a.pass));
    lines.push(Array.from({ length: lines[0].length }, (_, j) => String(fields[j] ?? "")));
  }
  return lines.map((r) => r.join(",")).join("\r\n");
}
