/** Local optical comparator. No network functions, no metallic or electrical inference. */
export type PixelFrame = { width: number; height: number; data: Uint8ClampedArray };
export type Anchor = [number, number];
export type Quad = [Anchor, Anchor, Anchor, Anchor];
export type Plate = "inner" | "outer";
export function nominal(w: number, h: number): Quad {
  const zoom = ((h / 32) * 144) / (144 - 0.008 - (1 - 1 / 1.5255));
  return [
    [w / 2 - 15 * zoom, h / 2 - 10 * zoom],
    [w / 2 + 15 * zoom, h / 2 - 10 * zoom],
    [w / 2 + 15 * zoom, h / 2 + 10 * zoom],
    [w / 2 - 15 * zoom, h / 2 + 10 * zoom],
  ];
}
export function homography(pts: Quad, plate: Plate = "inner") {
  // Map the physical rectangle to a convex quadrilateral by exact projection.
  if (
    !pts.every((p, i) => {
      const b = pts[(i + 1) % 4],
        c = pts[(i + 2) % 4];
      return p.every(Number.isFinite) && (b[0] - p[0]) * (c[1] - p[1]) - (b[1] - p[1]) * (c[0] - p[0]) > 16;
    })
  )
    throw Error("화면의 왼쪽 위부터 시계 방향으로 점 네 개를 지정하세요.");
  const [A, B, C, D] = pts;
  const x = B[0] - C[0],
    y = B[1] - C[1],
    u = D[0] - C[0],
    v = D[1] - C[1];
  const w = A[0] - B[0] + C[0] - D[0],
    z = A[1] - B[1] + C[1] - D[1],
    det = x * v - y * u;
  const a = (w * v - z * u) / det,
    b = (x * z - y * w) / det;
  const width = plate === "inner" ? 30 : 40,
    height = plate === "inner" ? 20 : 30;
  const px = Math.min(
    ...pts.map(
      (p, i) => Math.hypot(pts[(i + 1) % 4][0] - p[0], pts[(i + 1) % 4][1] - p[1]) / (i % 2 ? height : width),
    ),
  );
  const at = (r: number, t: number): Anchor => {
    const s = 0.5 + r / width,
      q = 0.5 - t / height;
    const denom = 1 + a * s + b * q;
    if (!(denom > 1e-4)) throw Error("카메라를 표면과 더 평행하게 맞추세요.");
    const m = (s * (1 + a)) / denom,
      n = (q * (1 + b)) / denom;
    return [A[0] * (1 - m - n) + m * B[0] + n * D[0], A[1] * (1 - m - n) + m * B[1] + n * D[1]];
  };
  return { at, px };
}
export function normalize(f: PixelFrame, anchors: Quad, plate: Plate) {
  const map = homography(anchors, plate);
  if (f.data.length !== 4 * f.width * f.height) throw Error("영상 크기 오류");
  if (map.px < 3)
    throw Error("두 점 사이에 더 많은 픽셀이 필요합니다. 원본이나 더 가까운 사진을 선택하세요.");
  const values = new Float32Array(W * H * 3);
  let clipped = 0;
  for (let j = 0, k = 0; j < H; j++)
    for (let i = 0; i < W; i++, k++) {
      const [x, y] = map.at(...coordinates(i, j));
      const x0 = Math.floor(x - 0.5),
        y0 = Math.floor(y - 0.5);
      if (x0 < 0 || y0 < 0 || x0 + 1 >= f.width || y0 + 1 >= f.height)
        throw Error("분석 영역 일부가 사진 밖입니다. 시야와 기준점을 확인하세요.");
      const dx = x - 0.5 - x0,
        dy = y - 0.5 - y0,
        p = (x0 + y0 * f.width) * 4,
        fall = f.width * 4;
      let blocked = false;
      for (let c = 0; c < 3; c++) {
        const start = p + c,
          stop = start + fall;
        const a = f.data[start] * (1 - dx) + f.data[start + 4] * dx;
        const b = f.data[stop] * (1 - dx) + f.data[stop + 4] * dx;
        const value = a * (1 - dy) + b * dy;
        values[3 * k + c] = value;
        blocked ||= value >= 253 || value <= 2;
      }
      if (blocked) clipped++;
    }
  return { values, px: map.px, clipped: clipped / (W * H) };
}
export type Rectified = ReturnType<typeof normalize>;
export const R = 24,
  W = 32 * R,
  H = 12 * R;
export const coordinates = (i: number, j: number): Anchor => [(i + 0.5) / R - 16, 6 - (j + 0.5) / R];
export const names = ["처음 놓인 곳", "가운데 길", "기준 띠"];
export const regions = [
  [-16, -8.5, -3.5, 3.5],
  [-8, 8, -3, 3],
  [-14, 14, 4.25, 5.5],
] as const;
const labels = new Uint8Array(W * H);
for (let j = 0, k = 0; j < H; j++)
  for (let i = 0; i < W; i++, k++) {
    const [x, y] = coordinates(i, j);
    labels[k] = 1 + regions.findIndex(([l, r, b, t]) => x >= l && x < r && y >= b && y < t);
  }
function difference(a: Rectified, b: Rectified) {
  if (a.values.length !== 3 * H * W || b.values.length !== 3 * H * W) throw RangeError("size");
  const delta = new Float32Array(W * H);
  for (let k = 0; k < delta.length; k++) {
    const i = k * 3;
    delta[k] = Math.max(...[0, 1, 2].map((c) => Math.abs(a.values[i + c] - b.values[i + c])));
  }
  return delta;
}
const quantile = (array: number[], q: number) => array[Math.floor(q * (array.length - 1))];
export function center(a: Rectified, b: Rectified, c: Rectified) {
  const blank = difference(a, b),
    change = difference(a, c);
  const noise = [],
    guard = [];
  for (let i = 0; i < blank.length; i++) {
    if (labels[i]) noise.push(blank[i]);
    if (labels[i] === 3) guard.push(change[i]);
  }
  noise.sort((a, b) => a - b);
  guard.sort((a, b) => a - b);
  const reference = quantile(noise, 0.999),
    offset = quantile(guard, 0.5);
  return {
    blank,
    change,
    reference,
    offset,
    minimum: Math.min(a.px, b.px, c.px),
    clipped: Math.max(a.clipped, b.clipped, c.clipped),
  };
}
export function analysis(pair: ReturnType<typeof center>, floor: number) {
  if (!(floor >= 0 && floor <= 255)) throw RangeError("threshold");
  const { reference, blank, change, minimum, clipped } = pair;
  const cutoff = Math.max(floor, Math.ceil(reference + 2));
  const margin = Math.max(2, Math.ceil(reference));
  const output = regions.map((roi, index) => {
    let total = 0,
      control = 0,
      active = 0,
      left = 0,
      right = 0;
    for (let k = 0; k < change.length; k++)
      if (labels[k] === index + 1) {
        total++;
        if (blank[k] > cutoff) control++;
        if (change[k] > cutoff) active++;
        if (change[k] > cutoff + margin) left++;
        if (change[k] > Math.max(0, cutoff - margin)) right++;
      }
    const area = total / (R * R);
    return {
      name: names[index],
      area,
      control: control / (R * R),
      hit: active / (R * R),
      low: left / (R * R),
      high: right / (R * R),
      fraction: active / total,
    };
  });
  const warnings: string[] = [];
  if (output[2].fraction > 0.01 || pair.offset > cutoff * 0.5)
    warnings.push("경로 밖까지 변했습니다. 반사광과 기준점부터 다시 맞추세요.");
  if (reference > 20)
    warnings.push("빈 두 장의 차이가 큽니다. 노출과 초점을 고정한 뒤 촬영 간격을 줄이세요.");
  if (clipped > 0.02) warnings.push("포화되거나 너무 어두운 부분이 2%를 넘습니다. 광량을 조절하세요.");
  if (minimum < 8) warnings.push("해상도가 낮아 가는 선이 사라질 수 있습니다.");
  return { output, warnings, cutoff, margin };
}
export function paint(pair: ReturnType<typeof center>, threshold: number, f: Rectified) {
  const pixels = new Uint8ClampedArray(W * H * 4);
  for (let k = 0; k < W * H; k++) {
    const v = 0.2 * f.values[k * 3] + 0.38 * f.values[k * 3 + 1] + 0.06 * f.values[k * 3 + 2];
    const zone = labels[k],
      hit = pair.change[k] > threshold;
    const color =
      !zone || !hit
        ? [v, v + 5, v + 10]
        : pair.blank[k] > threshold
          ? [244, 105, 97]
          : zone === 1
            ? [255, 171, 108]
            : zone === 2
              ? [120, 208, 228]
              : [243, 212, 114];
    pixels.set(color, k * 4);
    pixels[k * 4 + 3] = 255;
  }
  return pixels;
}
export const calibration = {
  start: 0.5 * 40 * 2.4 ** 2 * Math.sin((2 * Math.PI) / 40),
  path: 14 * 0.4 + 0.5 * 40 * (0.12 ** 2 + 0.25 ** 2 + 0.5 ** 2) * Math.sin((2 * Math.PI) / 40),
};
