import type { Pixels, Point } from "./centres";
import spec from "./sheet.json";
const rad = Math.PI / 180;
export const slots = [0, 30, -30, 15, -15] as const;
export type Slot = (typeof slots)[number];
export const label = (i: Slot) => (i === 0 ? "기준" : (i > 0 ? "R" : "L") + Math.abs(i));
function blobs({ width: w, height: h, data }: Pixels, level: number) {
  const n = w * h;
  if (
    !Number.isSafeInteger(n) ||
    n <= 0 ||
    n > 4800000 ||
    data.length !== n * 4 ||
    level < 12 ||
    level > 100 ||
    !Number.isFinite(level)
  )
    throw Error("사진 크기나 색 차이를 확인하세요.");
  const blue = new Uint8Array(n),
    stack = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const j = i * 4;
    if (data[j + 3] > 150 && data[j + 2] - Math.max(data[j], data[j + 1]) >= level) blue[i] = 1;
  }
  const dots: { p: Point; a: number }[] = [];
  for (let i = 0; i < n; i++) {
    if (!blue[i]) continue;
    let u = 0,
      v = 0,
      a = 0,
      xmin = w,
      xmax = 0,
      ymin = h,
      ymax = 0;
    function add(j: number) {
      if (!blue[j]) return;
      blue[j] = 0;
      stack[a++] = j;
      const x = j % w,
        y = Math.floor(j / w);
      xmin = Math.min(xmin, x);
      xmax = Math.max(xmax, x);
      ymin = Math.min(ymin, y);
      ymax = Math.max(ymax, y);
      u += x + 0.5;
      v += y + 0.5;
    }
    add(i);
    for (let j = 0; j < a; j++) {
      const l = stack[j],
        q = l % w;
      for (let t = l - w; t <= l + w; t += w) {
        if (t < 0 || t >= n) continue;
        add(t);
        if (q > 0) add(t - 1);
        if (q < w - 1) add(t + 1);
      }
    }
    const x = xmax - xmin + 1,
      y = ymax - ymin + 1;
    if (a >= 7 && a < n * 0.012 && x / y > 0.39 && x / y < 2.6 && a / (x * y) > 0.4)
      dots.push({ p: { x: u / a, y: v / a }, a });
  }
  return dots.sort((a, b) => b.a - a.a).slice(0, 12);
}
// Map a unit rectangle to its quadrilateral projection.
export function plane(points: Point[], height = 119) {
  if (points.length !== 4 || !points.every((q) => Number.isFinite(q.x) && Number.isFinite(q.y)))
    throw Error("모서리 4개를 확인하세요.");
  const [p, q, r, s] = points;
  const ax = q.x - r.x,
    bx = s.x - r.x,
    ay = q.y - r.y,
    by = s.y - r.y;
  const ex = p.x - q.x + r.x - s.x,
    ey = p.y - q.y + r.y - s.y,
    d = ax * by - bx * ay;
  if (Math.abs(d) < 500) throw Error("파란 점이 너무 가깝습니다.");
  const g = (ex * by - bx * ey) / d,
    h = (ax * ey - ex * ay) / d;
  const z = [1, 1 + g, 1 + h, 1 + g + h];
  if (Math.min(...z) < 0.34 || Math.max(...z) > 2.8) throw Error("정면에 조금 더 가까이 맞춰 주세요.");
  const A = (1 + g) * q.x - p.x,
    B = (1 + h) * s.x - p.x,
    C = (1 + g) * q.y - p.y,
    D = (1 + h) * s.y - p.y;
  return (x: number, y: number) => {
    const u = (x - 25) / 160,
      v = (y - 45) / height,
      t = 1 + g * u + h * v;
    return { x: (p.x + A * u + B * v) / t, y: (p.y + C * u + D * v) / t };
  };
}
function dist(p: Point, q: Point) {
  return Math.hypot(p.x - q.x, p.y - q.y);
}
function corners(dots: ReturnType<typeof blobs>, height = 119) {
  const result: { points: Point[]; fit: number; key: Point }[] = [];
  for (let i = 0; i < dots.length - 3; i++)
    for (let j = i + 1; j < dots.length - 2; j++)
      for (let k = j + 1; k < dots.length - 1; k++)
        for (let m = k + 1; m < dots.length; m++) {
          if (dots[m].a < dots[i].a * 0.19) continue;
          const core = [i, j, k, m].map((x) => dots[x].p);
          const center = {
            x: core.reduce((s, p) => s + p.x, 0) / 4,
            y: core.reduce((s, p) => s + p.y, 0) / 4,
          };
          const angle = (p: Point) => Math.atan2(p.y - center.y, p.x - center.x);
          core.sort((a, b) => angle(a) - angle(b));
          for (let n = 0; n < 4; n++)
            for (const dir of [1, -1]) {
              const ps = Array.from({ length: 4 }, (_, u) => core[(n + u * dir + 4) % 4]);
              if (Math.min(...ps.map((q, u) => dist(q, ps[(u + 1) % 4]))) < 85) continue;
              let call: ReturnType<typeof plane>;
              try {
                call = plane(ps, height);
              } catch {
                continue;
              }
              const a = call(45, 45),
                est = dist(call(25, 45), call(185, 45)) / 160;
              const l = dist(call(25, 45), call(25, 45 + height)) / height;
              if (
                l / est > 2 ||
                l / est < 0.5 ||
                est < 0.85 ||
                Math.sqrt(dots[i].a) / est < 1.8 ||
                Math.sqrt(dots[i].a) / est > 8
              )
                continue;
              for (const dot of dots) {
                if (core.includes(dot.p) || dot.a < dots[i].a * 0.075 || dot.a > dots[i].a * 1.5) continue;
                const fit = dist(a, dot.p) / est;
                if (fit < 2.5) result.push({ points: ps, fit, key: dot.p });
              }
            }
        }
  result.sort((a, b) => a.fit - b.fit);
  if (!result.length)
    throw Error(
      "파란 기준점 다섯 개를 찾지 못했습니다. 모서리를 모두 포함하고 사진의 불필요한 부분을 잘라 보세요.",
    );
  if (result.length > 1 && result[1].fit < result[0].fit + 0.15)
    throw Error("파란 점의 순서가 불분명합니다. 표적이 더 크게 나오도록 찍어 주세요.");
  return result[0];
}
export function blueFrame(image: Pixels, level: number, height = 119) {
  if (!Number.isFinite(height) || height <= 0) throw Error("표적 높이 설정을 확인하세요.");
  return corners(blobs(image, level), height);
}
export function expected(angle: number) {
  const cx = spec.origin[0] + spec.arm * Math.sin(angle * rad),
    cy = spec.origin[1] + spec.arm * Math.cos(angle * rad);
  return spec.marks.map(({ x, y, rx, ry, angle: rot }) => {
    const c = Math.cos(rot * rad),
      s = Math.sin(rot * rad);
    const localX = c * (cx - x) - s * (cy - y),
      localY = s * (cx - x) + c * (cy - y);
    let inside = 0;
    const n = 1024;
    for (let i = 0; i < n; i++) {
      const v = ((2 * (i + 0.5)) / n - 1) * ry;
      const a = rx * Math.sqrt(1 - (v / ry) ** 2);
      const b = Math.sqrt(Math.max(0, spec.radius ** 2 - (v - localY) ** 2));
      inside += Math.max(0, Math.min(a, localX + b) - Math.max(-a, localX - b));
    }
    return Math.max(0, 1 - (inside * 2) / (Math.PI * rx * n));
  });
}
export function measure(image: Pixels, level = 40) {
  const { width: w, height: h, data } = image;
  const fit = blueFrame(image, level);
  const xy = plane(fit.points);
  function at(x: number, y: number) {
    const p = xy(x, y);
    if (!(p.x >= 0 && p.y >= 0 && p.x < w && p.y < h)) throw Error("표적 일부가 보이지 않습니다.");
    return 4 * (Math.floor(p.y) * w + Math.floor(p.x));
  }
  const fractions = spec.marks.map(({ x, y, rx, ry, angle }, i) => {
    const s = Math.sin(angle * rad),
      c = Math.cos(angle * rad);
    let count = 0,
      n = 0;
    for (let a = -40; a <= 40; a++)
      for (let b = -120; b <= 120; b++) {
        const u = a / 40,
          v = b / 120;
        if (u * u + v * v > 1) continue;
        const j = at(x + rx * u * c + ry * v * s, y - rx * u * s + ry * v * c);
        const r = data[j],
          g = data[j + 1],
          b0 = data[j + 2];
        const contrast = i === 0 ? g - r : Math.min(r - g, 2 * (b0 - g));
        if (contrast > level * 0.7 && data[j + 3] > 150) count++;
        n++;
      }
    return count / n;
  });
  let xx = 0,
    yy = 0,
    area = 0;
  for (let y = 78; y < 125; y += 0.25)
    for (let x = 60; x < 150; x += 0.25) {
      const j = at(x, y);
      if (
        data[j] - data[j + 1] > level * 0.62 &&
        data[j + 1] - data[j + 2] > level * 0.65 &&
        data[j] > 98 &&
        data[j + 3] > 150
      ) {
        xx += x;
        yy += y;
        area++;
      }
    }
  const ink = area / 16,
    center = area ? { x: xx / area, y: yy / area } : null;
  let slot: Slot = 0,
    angle = 0,
    delta = 0;
  if (!center || ink < 4) {
    if (Math.min(...fractions) < 0.68)
      throw Error(
        "기준 사진에는 세 타원이 모두 보여야 합니다. 가림판이 있다면 주황점이 보이게 찍거나 색 차이를 줄여 보세요.",
      );
  } else {
    const x = center.x - spec.origin[0],
      y = center.y - spec.origin[1];
    angle = Math.atan2(x, y) / rad;
    delta = Math.hypot(x, y) - spec.arm;
    slot = ((angle < 0 ? -1 : 1) * (Math.abs(angle) < 22.5 ? 15 : 30)) as Slot;
    if (ink > 39 || Math.abs(angle - slot) > 6 || Math.abs(delta) > 4)
      throw Error("주황점이 네 위치에서 벗어났습니다. 원판의 흰 선 양끝을 다시 맞추세요.");
    if (fractions[slot > 0 ? 2 : 1] < 0.65)
      throw Error("반대편 분홍색이 너무 적습니다. 종이와 빛을 확인하세요.");
  }
  return {
    slot,
    angles: slot ? angle : null,
    delta: slot ? delta : null,
    corner: fit.fit,
    fractions,
    orange: slot ? ink : null,
    control: fit.points,
    key: fit.key,
    center: slot ? center : null,
  };
}
export type Measure = ReturnType<typeof measure>;
export function compare(row: Measure, ref: Measure) {
  if (ref.slot !== 0 || !row.slot || Math.min(...ref.fractions) < 0.68)
    throw Error("기준 사진과 원판 사진을 확인하세요.");
  const [g, r, l] = row.fractions.map((x, j) => x / ref.fractions[j]);
  const test = g - (row.slot > 0 ? r : l),
    spare = row.slot > 0 ? l : r;
  const valid =
    Math.abs(spare - 1) <= 0.15 &&
    Math.abs(row.delta!) <= 2 &&
    Math.abs(row.angles! - row.slot) <= 3 &&
    Math.abs(test) >= 0.2;
  return { g, r, l, spare, test, valid };
}
