import data from "../vane.json";
import spatial from "../vane-3d.json";
import check from "../vane-check.json";
export const study = data,
  mesh = spatial,
  fab = check;
export const fine = spatial.cases.find((q) => q.case === "fine")!;
export const field = spatial.fields.find((q) => q.case === "fine")!;
export const designs = [...study.grid.simple, study.main];
export const names = ["두 면 · 원판 2 mm", "두 면 · 원판 3.08 mm", "세 면 · R과 R을 연결"];
export const dot = (x: number[], y: number[]) => x.reduce((s, t, i) => s + t * y[i], 0);
export const total = (v: number[]) => v.reduce((s, x) => s + x, 0);
export function shutter(i: number, m: number, q: number, mV: number, off: number, drift = 0) {
  const d = designs[i],
    k = [d.a, d.b];
  const metal = [d.metalA * m, d.metalB * m],
    glass = [d.ringA * q, d.ringB * q],
    contact = [d.capA * (mV + off) * 0.001, d.capB * (mV - off) * 0.001];
  const lead = glass.map((v, j) => v + metal[j] + contact[j]);
  const closedA = [0.13, -0.04],
    closedB = closedA.map((u, i) => u + (i ? -0.7 : 1) * drift * 2 * 0.001),
    open = lead.map((u, j) => u + 0.5 * (closedA[j] + closedB[j]));
  const estimate = dot(
    k,
    open.map((u, j) => u - 0.5 * (closedA[j] + closedB[j])),
  );
  return {
    k,
    metal,
    glass,
    contact,
    lead,
    closedA,
    closedB,
    open,
    estimate,
    biased: dot(
      k,
      open.map((u, j) => u - closedA[j]),
    ),
    error: estimate - q,
  };
}
export const modes = [
  "설계 치수",
  "설계 치수 + 표면 교란",
  "치수와 물성 보정",
  "방울 모양까지 보정",
  "모양 보정 · 표면 교란 제외",
];
export const methods = ["nominal", "extra", "known", "exact", "quiet"];
export const poses = study.poses;
export function effect(i: number, m: number, q: number, disk: boolean, top: number) {
  const point = poses[i];
  const target = q * (disk ? point.disk : point.rim),
    intrusion = (point.metal40 * m) / 40;
  return { intrusion, target, estimate: target + intrusion + point.upper * top };
}
export const strips = field.strip;
export function patch(i: number, mV: number, baseline: number) {
  const outside = total(strips.slice(i)),
    inside = total(strips.slice(0, i));
  return {
    whole: (fine.offset * baseline) / 1000,
    partition: ((outside - inside) * mV) / 1000,
    limit: (fine.pattern * Math.abs(mV)) / 1000,
  };
}
export const dry = study.alias;
export const scenarios = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
  [2, 1],
  [3, 3],
];
export const states = scenarios.map(([i, j]) => study.series.filter((k) => k.oil === i && k.glass === j));
export function sag(scale: number, bow: number, w: number) {
  const ratio = 0.1 / scale;
  const weight = study.handle.tray.sag * 1000 * ratio ** 2;
  const hand = (study.handle.distributed * 1000 + (study.handle.tray.perNewton * w) / 8) * ratio ** 3;
  return { weight, hand, gap: 450 - weight - hand - bow };
}
