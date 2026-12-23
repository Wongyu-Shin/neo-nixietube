/** Blind localization of one polished sphere in a dark, otherwise static crop.
 * Radius is an optical size prior. No timed pose or motion data enter the detector. */
type P = { x: number; y: number };
const dist = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z);
export function detect(w: number, h: number, gray: Uint8Array, r: number, seed?: P) {
  if (
    gray.length !== w * h ||
    w !== Math.floor(w) ||
    h !== Math.floor(h) ||
    r < 5 ||
    r > Math.min(w, h) * 0.35 ||
    !Number.isFinite(r) ||
    (seed && (!Number.isFinite(seed.x) || !Number.isFinite(seed.y)))
  )
    throw new RangeError("원의 반지름과 화면 크기를 확인하세요.");
  const invalid = () => {
    throw new RangeError("반사광이나 윤곽을 찾지 못했습니다. 확대해서 중심을 직접 선택하세요.");
  };
  let x = 0,
    y = 0;
  if (seed) {
    x = seed.x;
    y = seed.y;
  } else {
    // Score small patches, avoiding the bright rim of the vessel.
    const side = Math.ceil(r * 0.6),
      nx = Math.ceil(w / side),
      ny = Math.ceil(h / side);
    const patches = new Float32Array(nx * ny);
    const pad = Math.floor(r * 1.04);
    for (let j = pad; j < h - pad; j++) {
      const k = Math.floor(j / side) * nx;
      for (let i = pad; i < w - pad; i++)
        if (gray[j * w + i] > 112) patches[k + Math.floor(i / side)] += gray[j * w + i] - 112;
    }
    let score = 0;
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        let total = 0;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) total += patches[(j + a) * nx + i + b];
        if (total > score) {
          score = total;
          x = (i + 0.5) * side;
          y = (j + 0.5) * side;
        }
      }
    if (score < r * r * 2) invalid();
  }
  // Estimate position from the directions of the edge normals. Each gradient
  // votes for a line, so arcs brighter on one side do not force the centroid there.
  let strength = 0;
  for (let pass = 0; pass < 5; pass++) {
    let a = 0,
      b = 0,
      c = 0,
      d = 0,
      e = 0,
      n = 0;
    for (let j = Math.max(2, Math.floor(y - r * 1.55)); j <= Math.min(h - 3, y + r * 1.55); j++) {
      for (let i = Math.max(2, Math.floor(x - r * 1.55)); i <= Math.min(w - 3, x + r * 1.55); i++) {
        const u = i + 0.5 - x,
          v = j + 0.5 - y,
          rho = Math.hypot(u, v) / r;
        if (rho > (pass === 0 ? 1.52 : 1.12) || rho < (pass === 0 ? 0.42 : 0.6)) continue;
        const p = j * w + i;
        const gx =
          2 * (gray[p + 1] - gray[p - 1]) +
          gray[p - w + 1] +
          gray[p + w + 1] -
          gray[p - w - 1] -
          gray[p + w - 1];
        const gy =
          2 * (gray[p + w] - gray[p - w]) +
          gray[p + w + 1] +
          gray[p + w - 1] -
          gray[p - w + 1] -
          gray[p - w - 1];
        const g = Math.hypot(gx, gy);
        if (g < 15) continue;
        const tx = -gy / g,
          ty = gx / g,
          z = tx * u + ty * v;
        const weight = Math.min(g, 135) / (1 + (z / (r * (pass === 0 ? 0.8 : pass === 1 ? 0.4 : 0.18))) ** 2);
        a += tx * tx * weight;
        b += tx * ty * weight;
        c += ty * ty * weight;
        d += tx * z * weight;
        e += ty * z * weight;
        n++;
      }
    }
    const det = a * c - b * b;
    if (n < r * 2 || det < 0.025 * (a + c) ** 2 || det <= 0) invalid();
    x += (d * c - b * e) / det;
    y += (a * e - b * d) / det;
    strength = (a + c) / (r * r);
  }
  if (x < r || y < r || x > w - r || y > h - r || strength < 3) invalid();
  return { x, y, strength };
}
type Vector = { x: number; y: number; z: number };
function bend(d: Vector, n: Vector, ratio: number) {
  const a = d.x * n.x + d.y * n.y + d.z * n.z;
  const b = 1 - ratio ** 2 * (1 - a * a);
  if (b < 0) throw new RangeError("전반사 방향입니다.");
  const f = a * ratio + Math.sqrt(b);
  return { x: ratio * d.x - f * n.x, y: ratio * d.y - f * n.y, z: ratio * d.z - f * n.z };
}
export type Scene = { w: number; h: number; oil: boolean; B: number; A: number };
export function plane(pixel: P, cam: Scene, depth = 0, optics = true) {
  const { w, h, oil, B, A } = cam;
  const mm = (oil ? 19.8 : 21.5) / h;
  const dx = (pixel.x - w / 2) * mm,
    dy = (h / 2 - pixel.y) * mm;
  const p = { x: oil ? 6 : 8, y: 6, z: 208 };
  // Camera looks slightly down. Image up is orthogonal to the axis, not vertical in the scene.
  const range = Math.hypot(p.y, p.z);
  const len = dist(dx, dy, range);
  let dir = { x: dx / len, y: (-p.y + (dy * p.z) / range) / len, z: (-p.z - (dy * p.y) / range) / len };
  function advance(z: number) {
    const time = (z - p.z) / dir.z;
    p.x += dir.x * time;
    p.y += dir.y * time;
    p.z = z;
  }
  function surface(z: number, ratio: number, film = false) {
    let normal = { x: 0, y: 0, z: 1 };
    advance(z);
    if (film) {
      for (let i = 0; i < 4; i++) {
        const q = 1 - (p.x * p.x + p.y * p.y) / (19 * 19);
        if (q <= 0) throw new RangeError("막의 가장자리를 벗어났습니다.");
        const h = A - (B * p.y) / 19;
        const u = (2 * p.x * h) / 361,
          v = (2 * p.y * h) / 361 + (B / 19) * q;
        const n = dist(u, v, 1);
        normal = { x: u / n, y: v / n, z: 1 / n };
        advance(z + h * q);
      }
    }
    dir = bend(dir, normal, ratio);
  }
  if (optics) {
    surface(oil ? 18.5 : 15, 1 / 1.49);
    if (oil) {
      surface(16.5, 1.49);
      surface(13.25, 1 / 1.49, true);
      surface(13, 1.49 / 1.403, true);
    } else surface(13, 1.49 / 1.47);
  }
  advance(depth);
  return { x: p.x, y: p.y };
}
