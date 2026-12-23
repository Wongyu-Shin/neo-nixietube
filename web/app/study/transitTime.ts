import reference from "../gallium/transit-poses.json";
export const transitShots = [1430, 5800, 0, 900, 1430, 5800];
export const timing = (slip: boolean) => (slip ? reference.free : reference.held);

function pair(ms: number, free: boolean) {
  const table = timing(free).series;
  if (!Number.isFinite(ms)) throw Error("이동 시간");
  const t = Math.max(0, Math.min(table.at(-1)![0], ms));
  let lo = 0,
    hi = table.length - 1;
  while (hi > lo + 1) {
    const m = (lo + hi) >> 1;
    if (table[m][0] < t) lo = m;
    else hi = m;
  }
  const w = (t - table[lo][0]) / (table[hi][0] - table[lo][0]);
  return { table, lo, hi, w };
}

export function transit(ms: number, free: boolean) {
  const { lo, hi, table, w } = pair(ms, free);
  const [t, centre, upper, lower, mid, area, velocity] = table[lo].map((v, i) => v + w * (table[hi][i] - v));
  return { t, centre, upper, lower, mid, area, velocity };
}

export function transitSurface(buffer: ArrayBuffer) {
  const src = new Float32Array(buffer);
  const { width } = reference.held;
  if (
    reference.free.width !== width ||
    src.length !== 2 * width * (reference.held.series.length + reference.free.series.length)
  )
    throw Error("통과 단면 수");
  return (ms: number, stride = 1, free = false) => {
    if (!Number.isInteger(stride) || stride < 1) throw Error("단면 간격");
    const { lo, hi, w } = pair(ms, free);
    const start = free ? reference.held.series.length : 0;
    const a = 2 * width * (lo + start),
      b = 2 * width * (hi + start);
    const at = (idx: number) => src[a + idx] + w * (src[b + idx] - src[a + idx]);
    const out: [number, number][] = [];
    for (let i = 0; i < width - 1; i += stride) out.push([at(2 * i), at(2 * i + 1)]);
    out.push([0, at(2 * width - 1)]);
    return out;
  };
}

export function centreTime(free: boolean) {
  const table = timing(free).series;
  const i = table.findIndex((r) => r[1] >= 4.5);
  const a = table[i - 1],
    b = table[i];
  return a[0] + ((b[0] - a[0]) * (4.5 - a[1])) / (b[1] - a[1]);
}
