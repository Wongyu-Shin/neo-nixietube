import bend from "../split-bend.json";
import coupled from "../split-coupled.json";
import posts from "../split-posts.json";
import { names, plates as mechanics, type Tag } from "../split/model";

export const models = { large: names.large, base: names.base, light: names.light, tall: names.tall };
export const groups: Record<string, string> = {
  aligned: "6개 · 이동 경로에 맞춤",
  six: "6개 · 등간격",
  edge: "테두리만",
  twelve: "12개",
  twenty: "20개",
  thirty: "30개",
};
export const grid = Object.fromEntries(["edge", "six", "aligned", "twenty"].map((k) => [k, groups[k]]));
export const texture = (code: string) => {
  const v = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_";
  if (code.length !== 41 * 21 || [...code].some((c) => !v.includes(c))) throw Error("invalid map");
  return (x: number, y: number) => (v.indexOf(code[21 * y + 20 - Math.abs(x - 20)]) - 31) / 31;
};
export function data(tag: Tag, support: string, play: number) {
  const rows = bend.rows.filter((q) => q.tag === tag && q.support === support && q.play === play);
  const frames = bend.maps.filter((q) => q.tag === tag && q.key === support && q.play === play);
  if (!rows.length || frames.length !== 3) throw Error("undefined grid");
  return { rows, frames, peak: rows.reduce((a, b) => (a.ratio > b.ratio ? a : b)) };
}
export function coupledRows(tag: Tag, support: string, play: number, tilt: number) {
  return coupled.data.filter(
    (r) => r.support === support && r.tag === tag && r.play === play && r.tilt === tilt,
  );
}
export function envelope(tag: Tag, support: string, eps: number, h: number, pad: boolean, n = 8) {
  const pair = posts.filter(
    (z) =>
      z.tag === tag &&
      z.support === support &&
      z.eps === eps &&
      z.h === h &&
      z.buffer === (pad ? h : 0) &&
      z.n === n,
  );
  const first = pair.find((z) => z.y === 0),
    last = pair.find((z) => z.y === 14);
  if (!first || !last) throw Error("undefined envelope");
  const qlo = 2.5 * (first.tm + first.dt0),
    qhi = 2.5 * (first.tm + first.dt1);
  const cmin = last.mm + last.dm0,
    cmax = last.mm + last.dm1;
  return {
    first,
    last,
    cmin,
    cmax,
    v0: (5 * first.tm) / last.mm,
    qlo,
    qhi,
    lo: (2 * qlo) / cmax,
    hi: (2 * qhi) / cmin,
  };
}
export function effort(tag: Tag, angle: number, travel: number, pin: number) {
  const g = 9.80665;
  if (!(angle >= 0 && angle <= 90 && travel > 0 && pin >= 0)) throw Error("inputs");
  const m = mechanics[tag];
  const f = m.mass * g * Math.sin((angle * Math.PI) / 180);
  const barrier = m.mechanics.drag * pin;
  const extra = m.mechanics.extra / travel;
  const t = (barrier + extra) / (g * m.mass);
  return {
    f,
    extra,
    barrier,
    margin: travel * (f - extra - barrier),
    critical: t > 1 ? null : (Math.asin(t) * 180) / Math.PI,
  };
}
