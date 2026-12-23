/** The input is one unlabelled grey image. Positions use pixel edges as coordinates. */
export type Calibration = { cx: number; cy: number; pitch: number; depth: number };
export type Edges = { top: number; bottom: number; score: number };
export type Technique = "front" | "bare" | "snell";
export type Pose = { ms: number; mid: number };
export const camera = (width: number, height: number): Calibration => ({
  cx: width / 2,
  cy: height / 2,
  pitch: (height * 155) / (146 * 10.8),
  depth: 155,
});

function valid(c: Calibration) {
  if (![c.cx, c.cy, c.pitch, c.depth].every(Number.isFinite) || c.pitch < 5 || c.depth < 50 || c.depth > 5000)
    throw Error("기준선과 거리를 확인하세요.");
}

function oil(t: number, n: number) {
  return t / Math.sqrt(n * n + (n * n - 1) * t * t);
}
export function project(px: number, c: Calibration, method: Technique = "snell") {
  valid(c);
  if (!Number.isFinite(px)) throw Error("끝점의 높이를 확인하세요.");
  const front = (px - c.cy) / c.pitch;
  const u = front / (c.depth - 9);
  if (method === "front") return 4.5 + front;
  if (method === "bare") return 4.5 + c.depth * u;
  return 4.5 + front + 2 * oil(u, 1.515) + 7 * oil(u, 1.403);
}
export function pixel(z: number, c: Calibration) {
  valid(c);
  if (z < 0 || z > 9 || !Number.isFinite(z)) throw Error("용기 높이");
  let v = c.cy + (z - 4.5) * c.pitch;
  for (let i = 0; i < 8; i++)
    v += ((z - project(v, c)) * c.pitch * (c.depth - 9)) / (c.depth - 9 + 2 / 1.515 + 7 / 1.403);
  return v;
}
export function locate(e: Pick<Edges, "top" | "bottom">, cfg: Calibration, m: Technique = "snell") {
  if (!(e.top < e.bottom)) throw Error("끝점 순서");
  const upper = project(e.top, cfg, m),
    lower = project(e.bottom, cfg, m);
  return { upper, lower, mid: (upper + lower) / 2, tall: lower - upper };
}

export function detect(w: number, h: number, gray: Uint8Array, c: Calibration) {
  valid(c);
  const { pitch: p, cx } = c;
  const start = pixel(0.05, c),
    finish = pixel(8.95, c);
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    gray.length !== w * h ||
    cx < 2.88 * p ||
    w - cx < 2.88 * p ||
    start < 1 ||
    finish > h - 2 ||
    p < 18
  )
    throw Error("방울 양옆에 빈 배경을 두고 1 mm당 18픽셀 이상으로 촬영하세요.");
  const dim = Math.round(p * 0.64),
    wide = Math.round(0.28 * p);
  const center = Math.floor(cx);
  const first = Math.max(1, Math.round(start)),
    last = Math.min(h - 2, Math.round(finish));
  const diff = new Float32Array(h);
  // Consecutive side bands sample the background at the same height.
  const background = new Float32Array(h);
  for (let y = 0; y < h; y++) {
    const j = y * w + center;
    let bg = 0;
    for (let x = 0; x < wide; x++) {
      const offset = Math.round(2.48 * p) + x;
      bg += gray[j - offset] + gray[j + offset];
    }
    background[y] = bg / (2 * wide);
  }
  const line = Math.max(4, Math.round(p * 0.32));
  // Follow a local tangent to a 2 mm sphere to average multiple columns.
  // This models neither of the dynamic solutions and does not use time.
  function side(sign: number) {
    for (let y = first - 1; y <= last + 1; y++) {
      let total = 0;
      for (let x = -dim; x <= dim; x++) {
        const row = Math.max(0, Math.min(h - 1, y + sign * Math.round((x * x) / (4 * p))));
        const bg = background[row];
        total += Math.min(0.8, Math.abs(gray[w * row + center + x] - bg) / Math.max(52, bg));
      }
      diff[y] = total / (2 * dim + 1);
    }
    const stop = sign < 0 ? first : last;
    for (let i = sign < 0 ? last : first; (stop - i) * sign > line * 2; i += sign) {
      const level = 0.058;
      if (Math.abs(diff[i]) < level) continue;
      let total = 0,
        count = 0;
      for (let j = 0; j < line; j++) {
        const q = Math.min(0.8, Math.abs(diff[i + sign * j]));
        total += q;
        count += +(q > 0.15);
      }
      if (count < 0.5 * line || total / line < 0.22) continue;
      // Use the first crossing, including the half-pixel to the row centre.
      const b = Math.abs(diff[i - sign]);
      const d = Math.abs(diff[i]) - b;
      const y = i + 0.5 - sign * (d > 0 ? Math.max(0, Math.min(1, (Math.abs(diff[i]) - level) / d)) : 0);
      return { y, score: total / line };
    }
    throw Error("윤곽을 찾지 못했습니다. 배경과 위아래의 명암을 확인하세요.");
  }
  const a = side(1),
    b = side(-1);
  const edges = { top: a.y, bottom: b.y, score: Math.min(a.score, b.score) };
  // If the whole central bar is a high-contrast silhouette, it contains
  // no specular interruptions. Find both half-contrast points directly
  // on a narrow horizontal sample. No curvature enters that estimate.
  const radius = Math.max(1, Math.round(0.12 * p));
  function shade(y: number) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += gray[w * y + center + k];
    return (background[y] - sum / (2 * radius + 1)) / Math.max(52, background[y]);
  }
  const lo = Math.ceil(a.y + 0.25 * p),
    hi = Math.floor(b.y - 0.25 * p);
  if (hi - lo > 1.8 * p) {
    let min = 1,
      max = 0,
      acc = 0;
    for (let y = lo; y <= hi; y++) {
      const u = shade(y);
      min = Math.min(min, u);
      max = Math.max(max, u);
      acc += u;
    }
    if (min > 0.62 && max - min < 0.2) {
      const half = (0.5 * acc) / (hi - lo + 1);
      function point(i: number, step: number) {
        const end = step > 0 ? last : first;
        while ((end - i) * step > 0 && shade(i + step) > half) i += step;
        const inside = shade(i),
          outside = shade(i + step);
        return i + 0.5 + step * Math.max(0, Math.min(1, (inside - half) / Math.max(1e-6, inside - outside)));
      }
      edges.top = point(lo, -1);
      edges.bottom = point(hi, 1);
    }
  }
  const height = locate(edges, c).tall;
  if (height < 3.1 || height > 4.76) throw Error("방울 높이가 예상 범위 밖입니다. 중심선과 반사된 상을 확인하세요.");
  return edges;
}

export function crossings(rows: Pose[], positionError = 0, timeError = 0) {
  if (
    rows.length < 3 ||
    rows.length > 8000 ||
    ![positionError, timeError].every(Number.isFinite) ||
    positionError < 0 ||
    timeError < 0
  )
    throw Error("프레임 수와 오차를 확인하세요.");
  for (let i = 0; i < rows.length; i++) {
    const p = rows[i],
      last = rows[i - 1];
    if (!Number.isFinite(p.mid) || !Number.isFinite(p.ms) || p.ms < 0 || (last && last.ms >= p.ms))
      throw Error("시각은 중복 없이 증가해야 합니다.");
  }
  const gate = (z: number) => {
    if (rows[0].mid >= z || rows.at(-1)!.mid < z)
      throw Error("3 mm 위에서 시작해 7 mm 아래에서 끝나는 구간을 선택하세요.");
    const i = rows.findIndex((p) => p.mid >= z);
    if (rows.slice(i).some((p) => p.mid < z - 0.05))
      throw Error("기준선을 지난 뒤 궤적이 뒤집혔습니다. 인식 위치를 확인하세요.");
    const a = rows[i - 1],
      b = rows[i];
    if (b.ms - a.ms > 180 || b.mid - a.mid > 0.66) throw Error("기준선을 지날 때 표본 사이의 간격이 너무 큽니다.");
    return a.ms + ((b.ms - a.ms) * (z - a.mid)) / (b.mid - a.mid);
  };
  const mark = (z: number) => ({
    value: gate(z),
    low: gate(z - positionError) - timeError,
    high: gate(z + positionError) + timeError,
  });
  const first = mark(3),
    second = mark(6),
    third = mark(7);
  const sweep = second.value - first.value,
    tail = third.value - second.value;
  if (second.low <= first.high || third.low <= second.high || sweep <= 0 || tail <= 0)
    throw Error("시간 오차를 반영하면 통과 순서를 분리할 수 없습니다.");
  return {
    first,
    second,
    third,
    sweep,
    tail,
    ratio: tail / sweep,
    min: (third.low - second.high) / (second.high - first.low),
    max: (third.high - second.low) / (second.low - first.high),
  };
}
