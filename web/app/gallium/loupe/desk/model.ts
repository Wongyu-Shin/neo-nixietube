import book from "../../loupe-fold.json";

export const data = book;
export const percent = (x: number) => (100 * x).toFixed(2) + "%";
export const money = (n: number) => Math.round(n).toLocaleString("ko-KR") + "원";
export const lensThick = 8.3;
export const targetGap = 44 + 2 / 1.515 + 7 / 1.403;
export const sample = [550, 128.915, 412.785, 1];
export function principal(f: number) {
  const q = lensThick / 1.5168;
  return lensThick - (2 * q) / (1 + Math.sqrt(1 - q / f));
}
export function focal(D: number, d: number, thick = true) {
  let f = (D * D - d * d) / (4 * D);
  if (!thick) return f;
  for (let i = 0; i < 9; i++) {
    const L = D - principal(f);
    f = (L * L - d * d) / (4 * L);
  }
  return f;
}
export function bessel([D, a, b, e]: number[]) {
  if (
    ![D, a, b, e].every(Number.isFinite) ||
    D > 3000 ||
    D < 50 ||
    e < 0 ||
    a - e < 0 ||
    b + e + lensThick >= D - e ||
    b - a <= 2 * e
  )
    return;
  const d = b - a,
    lo = focal(D - e, d + 2 * e),
    hi = focal(D + e, d - 2 * e);
  const f = focal(D, d);
  if (![f, lo, hi].every((x) => Number.isFinite(x) && x > 12)) return;
  return {
    f,
    lo,
    hi,
    d,
    thin: focal(D, d, false),
    gap: principal(f),
    shift: a + b + lensThick - D,
    consistent: Math.abs(a + b + lensThick - D) <= 3 * e + 1e-6,
  };
}
export function anchored(v: number[], first: boolean) {
  const [D, a, b] = v,
    z = bessel(v);
  if (!z) return;
  const h = (lensThick - z.gap) / 2;
  const u = (first ? a : b) + h;
  const w = D - z.gap - u;
  if (w <= 0) return;
  return { u, w, scale: w / u, line: 1 / (1 / u + 1 / w) };
}
export function seat(angle: number, d: number) {
  const a = (angle * Math.PI) / 180;
  return {
    x: 65 + (d - 65) * Math.cos(a),
    z: 40 + (d - 65) * Math.sin(a),
    alpha: a,
    desk: 40 - 50 * Math.sin(a / 2) - 5.735 * Math.cos(a / 2),
  };
}
export function fold(angle: number, degrees: number, ratio: number) {
  const row = data.rows.find((r) => r[0] === angle && r[1] === degrees && r[2] === ratio);
  const site = data.sites.find((r) => r.angle === angle);
  if (!row || !site) throw Error("지원하지 않는 광학 조건");
  const [, , , power, raw, kept, ghost, bare, extra, extra0, worst, maxExtra, both, worst0, both0] = row;
  return { site, power, raw, kept, ghost, bare, extra, extra0, worst, maxExtra, both, worst0, both0 };
}
export const sticker = 224974,
  grams = ((4 / 3) * Math.PI * 2 ** 3 * 6.28) / 1000;
export const mirrorCosts = [0, 1600, Math.round(66300 * 1.1)];
export function estimate(
  mirror: number,
  film: boolean,
  owns: boolean,
  shipping: number,
  support: number,
  light: number,
  budget: number,
  quote: number | null,
) {
  if (
    !Number.isInteger(mirror) ||
    mirror < 0 ||
    mirror >= mirrorCosts.length ||
    ![shipping, support, light, budget, ...(quote == null ? [] : [quote])].every(
      (x) => x >= 0 && Number.isSafeInteger(x) && x <= 1e9,
    )
  )
    return;
  const parts = (owns ? 0 : 1100) + mirrorCosts[mirror] + (film ? 2500 : 0);
  const trial = parts + shipping + support;
  const free = budget - trial - light;
  return {
    parts,
    trial,
    free,
    all: quote == null || quote === 0 ? null : trial + light + quote,
    allocation: (sticker * grams) / 5,
  };
}
export const linear = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
export const encode = (x: number) => Math.round(255 * (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055));
export type Pin = { x: number; y: number };
export type Bitmap = { data: Uint8ClampedArray; width: number; height: number };
export function level(image: Bitmap, x: number, y: number) {
  const k = 4 * (y * image.width + x);
  const r = image.data[k],
    g = image.data[k + 1],
    b = image.data[k + 2];
  return {
    Y: 0.2126 * linear(r / 255) + 0.7152 * linear(g / 255) + 0.0722 * linear(b / 255),
    end: Math.max(r, g, b) >= 254 || Math.min(r, g, b) <= 1,
  };
}
export function stats(image: Bitmap, p: Pin, radius: number) {
  if (
    !(
      Number.isInteger(radius) &&
      radius >= 0 &&
      Number.isInteger(p.x) &&
      Number.isInteger(p.y) &&
      p.x - radius >= 0 &&
      p.y - radius >= 0 &&
      p.x + radius < image.width &&
      p.y + radius < image.height
    )
  )
    return;
  let sum = 0,
    squared = 0,
    clip = 0;
  const n = (2 * radius + 1) ** 2;
  for (let y = p.y - radius; y <= p.y + radius; y++)
    for (let x = p.x - radius; x <= p.x + radius; x++) {
      const { Y, end } = level(image, x, y);
      sum += Y;
      squared += Y * Y;
      if (end) clip++;
    }
  const mean = sum / n;
  return { ...p, n, clip, mean, sd: Math.sqrt(Math.max(0, squared / n - mean ** 2)) };
}
export function measure(image: Bitmap, pins: Pin[], radius: number) {
  const samples = pins.map((p) => stats(image, p, radius));
  const [bg, main, shadow] = samples;
  if (!(bg && main && shadow)) return { samples, note: "세 칸을 사진 안으로 옮겨 주세요." };
  if (
    pins.some((p, i) =>
      pins.some((q, k) => k > i && Math.abs(q.x - p.x) <= 2 * radius && Math.abs(q.y - p.y) <= 2 * radius),
    )
  )
    return { samples, note: "세 칸은 서로 겹치지 않게 놓으세요." };
  if (bg.clip + main.clip + shadow.clip > 0)
    return { samples, note: "밝기 범위의 끝에 닿은 픽셀이 있습니다. 노출이나 위치를 바꿔 다시 찍어 보세요." };
  const signal = main.mean - bg.mean,
    contrast = shadow.mean - bg.mean;
  if (signal <= Math.max(0.005, 3 * Math.hypot(bg.sd, main.sd)))
    return { samples, note: "주상이 배경과 충분히 구분되지 않습니다. 가장 밝은 선의 안쪽을 고르세요." };
  if (contrast >= signal)
    return { samples, note: "곁상이 주상만큼 밝습니다. 밝은 선과 희미한 선의 순서를 확인하세요." };
  const floor = Math.max(3 * Math.hypot(bg.sd, shadow.sd), linear((encode(bg.mean) + 1) / 255) - bg.mean);
  if (contrast <= floor)
    return { samples, note: "곁상이 배경의 흔들림이나 한 밝기 단계 안에 묻힙니다. 0%로 기록할 수 없습니다." };
  return {
    samples,
    ratio: contrast / signal,
    note: "이 사진 안에서 배경을 뺀 밝기 비입니다. 다른 노출로 재촬영해 비율이 유지되는지 확인하세요.",
  };
}
