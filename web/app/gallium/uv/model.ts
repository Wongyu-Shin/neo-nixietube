import { stats, peaks, hist, maps, lines, green, reference, samples, steps } from "../uv.json";
export { stats, peaks, hist, maps, lines, green, reference, samples, steps };
export const labels: Record<string, string> = {
  one0: "전자 하나 · 경로 1",
  one1: "전자 하나 · 경로 2",
  one2: "전자 하나 · 경로 3",
  lifted: "다수 출발 · 기준",
  lid: "다수 · 낮은 천장",
  sides: "다수 · 좁은 옆벽",
  tight: "다수 · 천장과 옆벽",
  middle: "다수 · 중간 크기",
  memory50: "직전 흡수 길이 척도 유지 50%",
  memory90: "직전 흡수 길이 척도 유지 90%",
  narrow: "압력에 의한 선폭 절반",
  broad: "압력에 의한 선폭 두 배",
  mobile: "들뜬 원자 확산",
  doubled: "주파수 구간 수 두 배",
  voxel: "발광 칸 안의 임의 위치",
};
export const limits: Record<string, string> = {
  none: "충돌로 사라지는 몫 없음",
  coolen: "1s₄에만 1.8 적용",
  phelps: "1s₄에만 4.1 적용",
  both: "두 선에 4.1 적용 · 가정",
};
export const paths: Record<string, string> = {
  direct2: "1s₂ · 직접",
  cascade2: "1s₂ · 3p를 거침",
  direct4: "1s₄ · 직접",
  cascade4: "1s₄ · 3p를 거침",
};
export const places: Record<string, string> = {
  top: "윗창",
  bottom: "바닥 전체",
  outer: "바닥의 양 가장자리",
  side: "가까운 옆창",
};
export const factor = green * (3.5 / 300) ** 2;
export function mark(kind: string, model = "coolen", name = "one0") {
  const row = peaks.find((z) => z.name === name && z.model === model && z.location === kind);
  if (!row) throw RangeError("case");
  return row;
}
export function efficiency(q: number, target: number) {
  return q > 0 ? target / q : Infinity;
}
export function selectMap(kind: string) {
  const map = maps.find((m) => m.kind === (kind === "outer" ? "bottom" : kind))!;
  const [x0, x1, y0, y1] = map.size,
    w = map.pixels[0].length,
    h = map.pixels.length;
  const dx = (x1 - x0) / w,
    dy = (y1 - y0) / h;
  const a = map.pixels.flatMap((r, j) =>
    kind === "outer" && Math.abs(y0 + (j + 0.5) * dy) < 3.6 ? r.map(() => 0) : r,
  );
  return { w, h, a, x0, y0, x1, y1, dx, dy };
}
