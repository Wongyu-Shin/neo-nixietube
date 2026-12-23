import hood from "../../comb-hood.json";
import spectra from "../../comb-filter.json";
import { crosses, radiance } from "../model";

export const brands: Record<string, string> = {
  open: "필터 없음",
  "019": "019 Fire",
  "104": "104 Deep Amber",
  "105": "105 Orange",
  "134": "134 Golden Amber",
  "135": "135 Deep Golden Amber",
  "158": "158 Deep Orange",
};
export const lamps = {
  D65: "D65 · 표준 주광",
  B1: "LED-B1 · 따뜻한 백색",
  B3: "LED-B3 · 중간 백색",
  B5: "LED-B5 · 차가운 백색",
};
export const filterCodes = ["open", ...spectra.filters.map((v) => v.code)];
export const depthChoices = [0, 14, 24, 36];
export const baseline = {
  digit: 6,
  code: "158",
  lux: 25,
  front: 4,
  internal: 30,
  tr: 75,
  extra: 0,
  depth: 0,
  source: "D65",
  direct: 0,
  elevation: 60,
  wall: 0,
};
export type Optics = typeof baseline;

export function exposure(c: Optics) {
  const r = crosses[c.digit],
    g = hood.rows.find((v) => v.d === c.digit && v.depth === c.depth);
  const gel = spectra.filters.find((v) => v.code === c.code);
  const ambient = gel?.lamps.find((v) => v.name === c.source);
  const k = hood.angles.indexOf(c.elevation);
  if (!r || !g || k < 0 || (c.code !== "open" && (!gel || !ambient)) || !(c.source in lamps))
    throw Error("unknown optical geometry");
  const tau = c.tr / 100;
  const once = gel?.signal[c.digit] ?? 1,
    twice = ambient?.double ?? 1;
  const emitted = radiance(r.cd, tau) * once;
  const sky = g.sky + ((1 - g.sky) * c.wall) / 100;
  const incident = sky * (1 - c.direct / 100) + (g.sources[k] * c.direct) / 100;
  const face = (c.front + (gel ? c.extra : 0)) / 100;
  const plate = (c.internal / 100) * tau * tau * twice * incident;
  const reflected = ((plate + face) * c.lux) / Math.PI;
  const ratio = (emitted + reflected) / reflected;
  const limit = (Math.PI * emitted) / (2 * (face + plate));
  return {
    once,
    twice,
    emitted,
    ratio,
    reflected,
    limit,
    sky,
    lamp: g.sources[k],
    accept: g.angle,
    face,
    plate,
    incident,
  };
}
export function order(v: Optics) {
  return filterCodes.map((code) => ({ code, ...exposure({ ...v, code }) })).sort((a, b) => b.ratio - a.ratio);
}
export function lines(d: number) {
  return spectra.neon[d].map((share, i) => ({ share, nm: spectra.wavelengths[i] }));
}
