import width from "./width.json";
import { steady, signal } from "./port";
export const calibrations = {
  high: { pf: 0.4, ohm: 1e12, title: "0.40 pF · 1 TΩ" },
  low: { pf: 12, ohm: 1e7, title: "12 pF · 10 MΩ" },
  loose: { pf: 1, ohm: 1e11, title: "1 pF · 100 GΩ" },
};
export type Detector = keyof typeof calibrations;
export type Reading = {
  gap: number | null;
  gamma: number;
  pct: number;
  flip: boolean | null;
  pf: number;
  room: number | null;
  error: number;
};
export const fixedReading: Reading = {
  gap: 0.042,
  gamma: -15.1198626318,
  pct: 5,
  flip: null,
  pf: 0.4,
  room: null,
  error: 0.2,
};
export const candidates = width.rows.flatMap((r) => {
  const [gap, sd, q, ratio, room, e, odd, k, c, g, peak, force] = r;
  if (r.length !== 12 || !(room >= 20 && e >= 0.5 && odd > 0)) return [];
  return [{ gap, sd, q, ratio, room, e, odd, k, c, g, peak, force }];
});
export type Single = (typeof candidates)[number];
export const reference = candidates.find(
  (t) => t.gap === 0.042 && t.q === 40 && t.sd === 1.25 && t.ratio === -1,
)!;
export function predict(t: Single, xUm: number, hz: number, pf: number, ohm: number) {
  const r = { hz, short: t.k, g: t.g, c: t.c, loss: 0, gi: 0, ci: 0 };
  return signal(r, { state: "leak", pf, ohm }, xUm);
}
export function fromAmplitude(vMv: number, xUm: number, hz: number, c: number, pf: number, ohm: number) {
  if (
    ![vMv, xUm, hz, c, pf, ohm].every(Number.isFinite) ||
    vMv < 0 ||
    pf < 0 ||
    Math.min(xUm, hz, c, ohm) <= 0
  )
    throw Error("입력 단위와 값의 범위를 확인하세요.");
  return (vMv / xUm) * Math.hypot(c + pf, 1e12 / (ohm * 2 * Math.PI * hz));
}
export function infer(m: Reading) {
  const { gap, gamma, pct, flip, pf, room, error } = m;
  if (
    ![gamma, pct, pf, error].every(Number.isFinite) ||
    pct < 0 ||
    pf < 0 ||
    error < 0 ||
    (room !== null && !(Number.isFinite(room) && room >= 0))
  )
    throw Error("전하 기울기와 허용 오차를 확인하세요.");
  return candidates
    .filter(
      (t) =>
        (gap === null || t.gap === gap) &&
        Math.abs(t.g - gamma) <= Math.abs(gamma) * pct * 0.01 + 1e-11 &&
        (room === null || Math.abs(t.room - room) <= error) &&
        (flip === null || flip === steady(t.k, t.c, t.g, pf).flip),
    )
    .map((t) => {
      const { before, after, flip } = steady(t.k, t.c, t.g, pf);
      return { ...t, before, after, flip };
    })
    .sort((a, b) => Math.abs(a.g - gamma) - Math.abs(b.g - gamma));
}
export function matrix(m: Reading) {
  const matched = infer(m);
  const fields = [
    "gap_mm",
    "width_mm",
    "charge_pC",
    "wall_ratio",
    "room_um",
    "C_pF",
    "Gamma_pC_mm",
    "k_short_uN_m",
    "k_open_uN_m",
    "flip",
    "T_uN",
    "peak_Pa",
    "target_Gamma",
    "tolerance_pct",
    "extra_pF",
    "target_room_um",
    "tolerance_um",
    "selected_flip",
    "selected_gap_mm",
  ];
  return [
    fields.join(","),
    ...matched.map((t) =>
      [
        t.gap,
        t.ratio ? t.sd : "",
        t.q,
        t.ratio,
        t.room,
        t.c,
        t.g,
        t.before,
        t.after,
        +t.flip,
        t.force,
        t.peak,
        m.gamma,
        m.pct,
        m.pf,
        m.room,
        m.room === null ? "" : m.error,
        m.flip === null ? "" : +m.flip,
        m.gap,
      ].join(","),
    ),
  ].join("\r\n");
}
