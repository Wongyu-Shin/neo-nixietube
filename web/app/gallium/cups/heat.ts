import map from "./map.json";
export type Frame = (typeof map.frames)[number];
export const { height, width, step, left } = map;
export function unpack(blob: Uint8Array, f: Frame) {
  const n = width * height,
    a = new Uint8Array(n);
  if (blob.byteLength !== map.bytes || f.length % 2 !== 0 || f.start < 0 || f.start + f.length > blob.length)
    throw Error("단면 파일의 길이가 맞지 않습니다.");
  let p = 0;
  for (let j = f.start; j < f.start + f.length; j += 2) {
    const count = blob[j],
      value = blob[j + 1];
    if (!count || p + count > n || value > 244) throw Error("단면 값이 잘못되었습니다.");
    a.fill(value, p, p + count);
    p += count;
  }
  if (p !== n) throw Error("단면이 완전하지 않습니다.");
  return a;
}
export function weight(v: number, f: Frame) {
  if (v === 243) return f.fluid;
  if (v === 242) return 1;
  if (v > 240) return 0;
  return 1 / (1 + 10 ** ((120 - v) / 20));
}
export function material(v: number) {
  return ["차폐 금속", "측정 전극", "액체금속", "금속 홀더"][v - 241] ?? "공기 또는 절연체";
}
export function pigment(v: number) {
  if (v > 240)
    return [
      [61, 78, 93],
      [245, 198, 130],
      [244, 248, 255],
      [142, 160, 174],
    ][v - 241];
  const stops = [
    [9, 21, 36],
    [26, 69, 114],
    [40, 178, 172],
    [231, 167, 91],
    [255, 240, 186],
  ];
  const i = Math.min(3, Math.floor(v / 60));
  return stops[i].map((a, j) => Math.round(a + (v / 60 - i) * (stops[i + 1][j] - a)));
}
export const toRatio = (v: number) =>
  v <= 1e-9
    ? "0"
    : v >= 1 - 1e-9
      ? "1"
      : v < 0.0001
        ? v.toExponential(2)
        : v > 0.9999
          ? "1 − " + (1 - v).toExponential(2)
          : v.toFixed(5);
export function pose(c: number, x: number) {
  return { head: c === 0 ? x + 1 : x - 0.866667, seat: x + (c === 0 ? 1.5 : 1.427778) };
}
