import info from "../gallium/orbit-turn.json";

const width = info.width;
const times = info.series.map(([s]) => s * 1000);
export const end = times[times.length - 1];
export const stills = [3400, 5600, 0, 1713, 5000, 5633];
export const frameTime = (frame: number) => (frame <= 140 ? 40 * frame : 5600 + ((frame - 140) / 25) * (end - 5600));

export function bracket(ms: number) {
  const t = Math.min(Math.max(0, ms), end);
  let lo = 0,
    hi = times.length - 1;
  while (hi > lo + 1) {
    const mid = (hi + lo) >>> 1;
    if (times[mid] < t) lo = mid;
    else hi = mid;
  }
  return { lo, hi, u: (t - times[lo]) / (times[hi] - times[lo]) };
}
export function reading(ms: number) {
  const { lo, hi, u } = bracket(ms);
  const [t, gap, r, core, cm, apex, speed, suction, peak, drag, load] = info.series[lo].map(
    (v, i) => v + u * (info.series[hi][i] - v),
  );
  return { t, gap, r, core, cm, apex, speed, suction, peak, drag, load, move: (cm - info.series[0][4]) * 1000 };
}

export function slices(buffer: ArrayBuffer) {
  const source = new Float32Array(buffer);
  if (source.length !== 2 * width * times.length) throw new Error("단면 파일 크기");
  return (ms: number, stride = 1) => {
    const { lo, hi, u } = bracket(ms);
    const data: [number, number][] = [];
    const at = (pos: number) => {
      const k = lo * width * 2 + pos;
      return source[k] + u * (source[hi * width * 2 + pos] - source[k]);
    };
    for (let i = 0; i < width - 1; i += stride) data.push([at(2 * i), at(2 * i + 1)]);
    data.push([0, at(2 * width - 1)]);
    return data;
  };
}
