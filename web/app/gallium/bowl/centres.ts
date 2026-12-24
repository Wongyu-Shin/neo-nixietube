export type Point = { x: number; y: number };
const rad = Math.PI / 180,
  root = Math.sqrt(3);
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const area = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
const clip = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(x, hi));
const swing = (u: number) => Math.asin(Math.sqrt(0.75 * clip(u, 0, 1))) / rad;
export function ring(items: Point[]) {
  if (
    items.length !== 6 ||
    !items.every((p) => [p.x, p.y].every((x) => Number.isFinite(x) && Math.abs(x) < 1e7))
  )
    throw Error("여섯 개의 서로 다른 교점을 선택하세요.");
  const cx = items.reduce((q, p) => q + p.x, 0) / 6,
    cy = items.reduce((q, p) => q + p.y, 0) / 6;
  const angle = (p: Point) => Math.atan2(p.y - cy, p.x - cx);
  const sorted = items.slice().sort((a, b) => angle(a) - angle(b));
  for (let i = 0; i < 6; i++) {
    if (
      gap(sorted[i], sorted[(i + 1) % 6]) < 1e-5 ||
      sorted.some((p, k) => k !== i && k !== (i + 1) % 6 && area(sorted[i], sorted[(i + 1) % 6], p) < 1e-7)
    )
      throw Error("여섯 점이 볼록한 고리를 이루지 않습니다. 중복되거나 잘못 찍힌 점을 고쳐 주세요.");
  }
  return sorted;
}
export function carry(theta: number, gamma: number, ratio = 4.3 / 2.36) {
  return (
    gamma + Math.asin(clip(Math.sin((theta - gamma) * rad) - ratio * Math.sin(gamma * rad), -1, 1)) / rad
  );
}
export function invert(pts: Point[], theta: number, pixels: number) {
  if (!Number.isFinite(theta) || theta < 0 || theta > 30 || !Number.isFinite(pixels) || pixels < 0)
    throw Error("손잡이는 0~30°이고 오차 반경은 0 이상이어야 합니다.");
  const ordered = ring(pts);
  const at = (i: number) => ordered[i % 6];
  let lower = -30,
    upper = 30,
    order = true;
  let a = 0,
    b = 0;
  const samples: number[] = [],
    ratios: number[] = [];
  function bracket(x: number, y: number, z: number) {
    const p = at(x),
      q = at(y),
      r = at(z);
    const s = Math.abs(area(p, q, r));
    const bound = pixels * (gap(p, q) + gap(q, r) + gap(r, p)) + 3 * pixels ** 2;
    if (s <= bound) order = false;
    return [s, Math.max(0, s - bound), s + bound];
  }
  for (let i = 0; i < 6; i++) {
    const d = gap(at(i), at(i + 1));
    if (i % 2) a += d / 3;
    else b += d / 3;
    // A B C D are consecutive. E can be either of the two remaining points.
    for (const e of [i + 4, i + 5]) {
      const ab = bracket(e, i, i + 1),
        cd = bracket(e, i + 2, i + 3),
        ac = bracket(e, i, i + 2),
        bd = bracket(e, i + 1, i + 3);
      const v = (ab[0] * cd[0]) / (ac[0] * bd[0]);
      const left = (ab[1] * cd[1]) / (ac[2] * bd[2]);
      const right = (ab[2] * cd[2]) / (ac[1] * bd[1]);
      if (left > 1 + 1e-10) upper = -100;
      samples.push((i % 2 ? 1 : -1) * (swing(v) - 30));
      ratios.push(v);
      lower = Math.max(lower, i % 2 ? swing(left) - 30 : 30 - swing(right));
      upper = Math.min(upper, i % 2 ? swing(right) - 30 : 30 - swing(left));
    }
  }
  // Bound all consecutive triangles, including any omitted by a pencil.
  for (let i = 0; i < 6; i++)
    for (let j = i + 1; j < 6; j++) for (let k = j + 1; k < 6; k++) bracket(i, j, k);
  const sorted = samples.slice().sort((x, y) => x - y);
  const gamma = Math.abs((sorted[5] + sorted[6]) / 2);
  const estimate = carry(theta, gamma);
  const lo = Math.max(0, lower, -upper),
    hi = Math.max(Math.abs(lower), Math.abs(upper));
  const low = Math.max(0, carry(theta, Math.min(30, hi))),
    high = Math.min(theta, carry(theta, Math.max(0, Math.min(30, lo))));
  const compatible = lower <= upper + 1e-8 && high >= low - 1e-8 && order;
  return {
    ordered,
    estimate,
    gamma,
    ratios,
    samples,
    spread: sorted.at(-1)! - sorted[0],
    low,
    high,
    compatible,
    order,
    direct: carry(theta, Math.atan2(Math.abs(a - b), root * (a + b)) / rad),
    short: Math.min(a, b),
    long: Math.max(a, b),
  };
}
export type Pixels = { width: number; height: number; data: Uint8ClampedArray };
function intersection(xx: number[], yy: number[], w: number[], cx: number, cy: number) {
  // Fourth angular harmonic estimates orientation modulo 90 degrees.
  let r = 0,
    t = 0;
  for (let i = 0; i < w.length; i++) {
    const x = xx[i] - cx,
      y = yy[i] - cy;
    const phase = 4 * Math.atan2(y, x),
      f = (x * x + y * y) * w[i];
    r += Math.cos(phase) * f;
    t += Math.sin(phase) * f;
  }
  const axes = [0, 1].map((j) => Math.atan2(t, r) / 4 + (j * Math.PI) / 2);
  for (let k = 0; k < 4; k++) {
    const bins = axes.map(() => ({ n: 0, x: 0, y: 0, xx: 0, yy: 0, xy: 0 }));
    const nx = axes.map((a) => -Math.sin(a)),
      ny = axes.map(Math.cos);
    for (let i = 0; i < w.length; i++) {
      const x = xx[i] - cx,
        y = yy[i] - cy;
      const d = Math.abs(x * nx[0] + y * ny[0]),
        e = Math.abs(x * nx[1] + y * ny[1]);
      if (Math.max(d, e) < 1.6 * Math.min(d, e)) continue;
      const q = bins[+(e < d)];
      q.n += w[i];
      q.x += x * w[i];
      q.y += y * w[i];
      q.xx += x * x * w[i];
      q.yy += y * y * w[i];
      q.xy += x * y * w[i];
    }
    const [a, b] = bins.map((v, j) => {
      if (v.n <= 0) return null;
      const x = v.x / v.n,
        y = v.y / v.n;
      axes[j] = Math.atan2(2 * (v.xy / v.n - x * y), v.xx / v.n - x * x - v.yy / v.n + y * y) / 2;
      const h = -Math.sin(axes[j]),
        l = Math.cos(axes[j]);
      return { h, l, c: x * h + y * l };
    });
    if (!a || !b) return null;
    const det = a.h * b.l - a.l * b.h;
    if (Math.abs(det) < 0.52) return null;
    cx += (a.c * b.l - a.l * b.c) / det;
    cy += (a.h * b.c - b.h * a.c) / det;
  }
  return { x: cx, y: cy };
}
export function detect(
  { width: w, height: h, data }: Pixels,
  cut: number,
  ink: "blue" | "cyan" | "pink" | "green" | "red" = "blue",
) {
  if (
    !Number.isFinite(cut) ||
    cut <= 0 ||
    cut > 255 ||
    ![w, h].every((x) => Number.isSafeInteger(x) && x > 0)
  )
    throw Error("사진과 색상 기준을 확인하세요.");
  const n = w * h;
  if (n > 4800000 || n <= 0 || data.length !== 4 * n) throw Error("사진 크기를 확인하세요.");
  const mask = new Uint8Array(n),
    queue = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const y = 4 * i;
    const r = data[y],
      g = data[y + 1],
      b = data[y + 2];
    const score =
      ink === "red"
        ? r - Math.max(g, b)
        : ink === "green"
          ? g - Math.max(r, b)
          : ink === "cyan"
            ? Math.min(g, b) - r - 2 * Math.abs(g - b)
            : ink === "pink"
              ? Math.min(r, b) - g - 2 * Math.abs(r - b)
              : b - Math.max(g, r);
    if (score >= cut && data[y + 3] > 150) mask[i] = score;
  }
  const blobs: { size: number; point: Point }[] = [];
  for (let i = 0; i < n; i++) {
    if (mask[i] < cut) continue;
    let total = 0,
      sx = 0,
      sy = 0,
      count = 0;
    const xx: number[] = [],
      yy: number[] = [],
      weights: number[] = [];
    function mark(j: number) {
      const v = mask[j];
      if (v < cut) return;
      mask[j] = 0;
      queue[count++] = j;
      const x = (j % w) + 0.5,
        y = Math.floor(j / w) + 0.5;
      total += v;
      sx += x * v;
      sy += y * v;
      xx.push(x);
      yy.push(y);
      weights.push(v);
    }
    mark(i);
    for (let j = 0; j < count; j++) {
      const p = queue[j],
        x = p % w;
      if (count > n * 0.07) throw Error("파란 영역이 너무 넓습니다. 교점 근처만 잘라 보세요.");
      for (let off = -w; off <= w; off += w) {
        const q = p + off;
        if (q < 0 || q >= n) continue;
        mark(q);
        if (x > 0) mark(q - 1);
        if (x < w - 1) mark(q + 1);
      }
    }
    if (count < (ink === "blue" ? 12 : 6)) continue;
    const point =
      ink === "blue"
        ? intersection(xx, yy, weights, sx / total, sy / total)
        : { x: sx / total, y: sy / total };
    if (!point || gap(point, { x: sx / total, y: sy / total }) > Math.sqrt(count) * 0.28) continue;
    blobs.push({ size: count, point });
  }
  blobs.sort((a, b) => b.size - a.size);
  if (blobs.length < 6 || blobs[5].size < 0.24 * blobs[0].size || blobs[6]?.size > blobs[5].size * 0.5)
    throw Error(
      ink === "blue"
        ? "파란 × 여섯 개가 분명하지 않습니다. 색 차이 기준을 바꾸거나 교점을 직접 찍으세요."
        : "기준점 네 색이 여섯 군데 모두 보여야 보정할 수 있습니다.",
    );
  return ring(blobs.slice(0, 6).map((q) => q.point));
}
export function centersCsv(items: Point[], theta: number, pixels: number) {
  const v = invert(items, theta, pixels);
  const rows = v.ordered.map((p, i) => [
    i + 1,
    p.x,
    p.y,
    theta,
    pixels,
    v.estimate,
    v.compatible ? v.low : "",
    v.compatible ? v.high : "",
    Number(v.compatible),
  ]);
  return (
    "cyclic_order,x_px,y_px,wheel_deg,click_px,raw_estimate_deg,min_deg,max_deg,consistent\n" +
    rows.map((x) => x.join(",")).join("\n") +
    "\n"
  );
}
