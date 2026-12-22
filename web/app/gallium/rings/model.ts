import study from "../rings.json";
export const devices: Record<string, string> = {
  thin: "기본 · 유리 0.10 mm",
  fast: "빠른 판독 · 0.05 mm",
  wide: "넓은 전극 틈 · 0.10 mm",
  cover: "두꺼운 창 · 0.17 mm",
  plate: "기존 창 · 1.00 mm",
};
export const names: Record<string, string> = {
  thin: "기본",
  fast: "빠른 판독",
  wide: "넓은 틈",
  cover: "0.17 mm 창",
  plate: "1 mm 창",
};
export function spec(mask: string) {
  const d = study.fields.find((a) => a.label === mask);
  if (!d) throw RangeError("mask");
  return d;
}
export const positions = study.shapes.map((r) => r.h);
export function frame(height: number) {
  const index = positions.indexOf(height);
  if (index < 0) throw RangeError("gap");
  return index;
}
export const readable = (x: number | null) => (x === null ? "보류" : x > 99 ? ">99" : x.toFixed(3));
export const radii = Array.from({ length: 86 }, (_, i) => (180 + 2 * i) / 100);
export function bands(label: string) {
  const [, width, margin, depth] = spec(label).params;
  return [3.19, 3.09].map((R) => {
    const outer = R - margin - width * 0.5;
    return { ref: 1.25 - width * 0.5, width, outer, inner: outer - depth + width };
  });
}
