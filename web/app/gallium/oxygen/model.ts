import raw from "../oil-oxygen.json";
export const data = raw;
export const seconds = data.times.slice(0, data.count);
export const last = seconds.length - 1;
export const broad = 0,
  thin = 1;
export const display: Record<string, string> = {
  ring: "고리만 즉시 소비",
  all: "전면에서 즉시 소비",
  passive: "움직임 없이 고리만",
  middle: "고리만 · 100 µm/s",
  slow: "고리만 · 1 µm/s",
  dry: "바깥에서 공급 중단",
  plug: "깊이에 무관한 유속",
};
export function choose(ring: number, mode: string, D = 2000) {
  const trial = raw.cases.find((c) => c.ring === ring && c.mode === mode && c.D === D);
  if (!trial) throw Error("없는 산소 조건");
  return trial;
}
export function at(ring: number, mode: string, t: number, D = 2000) {
  const i = data.times.indexOf(t);
  if (i < 0) throw Error("없는 시각");
  return choose(ring, mode, D).nm[i];
}
export function indexMap(file: Uint8Array, offset: number, frame: number) {
  const n = data.pixels * data.layers;
  if (
    file.length !== data.bytes ||
    !Number.isInteger(offset) ||
    offset < 0 ||
    offset % (data.count * n) !== 0 ||
    !Number.isInteger(frame) ||
    frame < 0 ||
    frame >= data.count ||
    offset + n * data.count > file.length
  )
    throw Error("산소 지도 범위");
  const start = offset + frame * n;
  return file.subarray(start, start + n);
}
export function amount(ring: number, eq: number) {
  if (![broad, thin].includes(ring) || !Number.isFinite(eq) || eq < 0) throw Error("산소량");
  const depth = eq / data.nm;
  const area = (2 * Math.PI * data.width[ring] * data.r) / 1e6;
  return { depth, area, pmol: data.C0 * depth * area };
}
export function inventory(sat: number, airUL: number, alpha = 0.28) {
  if (![sat, airUL, alpha].every(Number.isFinite) || sat < 0 || sat > 1 || airUL < 0 || alpha <= 0 || alpha > 1)
    throw Error("용존량 범위");
  const v = (20 * 14 * 9 - (4 * Math.PI * 8) / 3 - airUL) / 1000;
  if (v <= 0) throw Error("오일이 없습니다");
  const ratio = (sat * alpha) / data.bunsen;
  const dissolved = v * data.C0 * ratio * 1000;
  const bubble = (101325 * 0.2095 * airUL) / (298.15 * 8.31446261815324);
  const shell = (4 * Math.PI * 4 * 0.5 * data.C0) / data.nm / 1000;
  return { v, ratio, dissolved, bubble, shell, skins: (bubble + dissolved) / shell };
}
export function crossing(series: number[], factor = 1, goal = 0.5) {
  if (series.length < seconds.length || !Number.isFinite(factor) || factor < 0 || goal <= 0) throw Error("도달 조건");
  const k = seconds.findIndex((_, i) => factor * series[i] >= goal);
  if (k < 0) return null;
  if (k === 0) return [0, 0];
  return [seconds[k - 1], seconds[k]];
}
export function time(x: number) {
  return x === 0
    ? "0초"
    : x < 0.001
      ? Math.round(x * 1e6) + " µs"
      : x < 1
        ? Number((x * 1000).toFixed(3)) + " ms"
        : x + "초";
}
