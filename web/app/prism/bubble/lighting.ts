// Operator exported by sim/highlights.py. Intensities are linear, including dark offsets.
export const n = 64,
  channels = 10;
export const byteSize = 9 * 3 * n * n * channels * 2;
export type Setting = {
  height: number;
  yaw: number;
  left: number;
  right: number;
  ambient: number;
  pattern: number;
};
export const regular: Setting = { height: 40, yaw: 0, left: 1, right: 1, ambient: 0.15, pattern: 0 };
export const sampleNames = ["농도 조절 A", "두 줄 B", "흰 면"];
export function display(v: number) {
  const linear = Math.max(0, Math.min(1, v));
  return Math.round(255 * (linear < 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055));
}
export function predict(array: Int16Array, s: Setting) {
  if (array.byteLength !== byteSize) throw Error("Invalid illumination data");
  const row = (s.height - 20) / 5,
    yaw = s.yaw / 8 + 1;
  if (
    !Number.isInteger(row) ||
    row < 0 ||
    row > 8 ||
    ![0, 1, 2].includes(yaw) ||
    ![0, 1, 2].includes(s.pattern)
  )
    throw RangeError();
  let squared = 0,
    signal = 0,
    energy = 0,
    mask = 0;
  const brightness = new Uint8ClampedArray(n * n * 4),
    aim = brightness.slice(),
    error = brightness.slice();
  let i = (row * 3 + yaw) * n * n * channels;
  for (let p = 0; p < n * n; p++, i += channels) {
    const u = i + 2 * s.pattern;
    const b = (array[u] * s.left + array[u + 1] * s.right + array[i + 6] + array[i + 7] * s.ambient) / 32767;
    const goal = array[i + 8] / 32767,
      d = b - goal;
    if (array[i + 9]) {
      squared += d * d;
      signal += goal * goal;
      energy += b * b;
      mask++;
    }
    const f = display(0.035 + b),
      g = display(0.035 + goal),
      q = display(Math.abs(d) * 3);
    brightness.set([f, f, f, 255], p * 4);
    aim.set([g, g, g, 255], p * 4);
    error.set(d > 0 ? [q, 0.49 * q, 0.21 * q, 255] : [0.27 * q, 0.76 * q, q, 255], p * 4);
  }
  if (!mask || !signal) throw Error("Missing reference");
  return {
    brightness,
    aim,
    error,
    rms: Math.sqrt(squared / mask),
    signal: Math.sqrt(energy / mask),
    fraction: Math.sqrt(squared / signal),
  };
}
export function rise(radius: number, mu: number, free: boolean) {
  if (!Number.isFinite(mu) || !Number.isFinite(radius) || mu <= 0 || radius <= 0) throw RangeError();
  const u = ((1260 * 9.80665 * (radius / 1000) ** 2) / mu) * (free ? 1 / 3 : 2 / 9);
  return {
    speed: u * 1000,
    seconds: 0.04 / u,
    re: (1260 * radius * 0.002 * u) / mu,
    bo: (1260 * 9.80665 * (radius * 0.002) ** 2) / 0.0634,
    volume: (4 * Math.PI * radius ** 3) / 3,
  };
}
