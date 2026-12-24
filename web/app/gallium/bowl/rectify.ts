import { detect, ring, type Pixels, type Point } from "./centres";
import spec from "./anchor.json";
const DEG = Math.PI / 180;
const norm = (p: Point, q: Point) => Math.hypot(p.x - q.x, p.y - q.y);
export function findControls(plane: Pixels, cut: number) {
  const colors = ["red", "green", "cyan", "pink"] as const;
  return colors.map((ink) => detect(plane, cut, ink));
}
function solve(mat: number[][]) {
  const n = mat.length;
  const a = mat.map((row) => row.slice());
  for (let j = 0; j < n; j++) {
    let k = j;
    for (let q = j + 1; q < n; q++) if (Math.abs(a[q][j]) > Math.abs(a[k][j])) k = q;
    [a[j], a[k]] = [a[k], a[j]];
    const v = a[j][j];
    if (Math.abs(v) < 1e-9) throw Error("기준점이 너무 가깝거나 일렬로 놓였습니다.");
    for (let i = 0; i <= n; i++) a[j][i] /= v;
    for (let i = 0; i < n; i++)
      if (i !== j) {
        const t = a[i][j];
        for (let p = 0; p <= n; p++) a[i][p] -= a[j][p] * t;
      }
  }
  return a.map((row) => row[n]);
}
export function rectify(p: Point, anchors: Point[]) {
  if (anchors.length !== 4 || ![...anchors, p].every((q) => Number.isFinite(q.x) && Number.isFinite(q.y)))
    throw Error("기준점 네 개와 교점을 확인하세요.");
  const scale = Math.max(...anchors.map((q) => norm(p, q)));
  if (scale < 1) throw Error("교정 표적이 너무 작습니다.");
  const rows: number[][] = [];
  // In local image coordinates the cross is at the origin.
  for (let j = 0; j < 4; j++) {
    const u = (anchors[j].x - p.x) / scale,
      v = (anchors[j].y - p.y) / scale;
    const [x, z] = spec.controls[j];
    rows.push([u, v, 1, 0, 0, 0, -x * u, -x * v, x], [0, 0, 0, u, v, 1, -z * u, -z * v, z]);
  }
  const k = solve(rows);
  if (anchors.some((q) => 1 + (k[6] * (q.x - p.x)) / scale + (k[7] * (q.y - p.y)) / scale <= 0.1))
    throw Error("기준점 순서 또는 원근 변환을 확인하세요.");
  return { x: k[2], z: k[5] };
}
const median = (a: number[]) => {
  const v = a.slice().sort((a, b) => a - b);
  return (v[2] + v[3]) / 2;
};
export function align(blue: Point[], groups: Point[][], theta: number) {
  const marks = ring(blue);
  if (groups.length !== 4 || groups.some((g) => g.length !== 6))
    throw Error("교정하려면 네 가지 색점이 여섯 번씩 보여야 합니다.");
  const controls = groups.map((g) => {
    const order = marks.map((p) => g.map((q, i) => ({ i, d: norm(p, q) })).sort((a, b) => a.d - b.d)[0].i);
    if (new Set(order).size !== 6)
      throw Error("교점과 기준점의 짝이 맞지 않습니다. 사진의 중심을 맞춰 다시 촬영해 주세요.");
    return order.map((j) => g[j]);
  });
  const estimates = marks.map((p, i) => {
    const group = controls.map((g) => g[i]);
    const { x, z } = rectify(p, group);
    const a = 2.36 * Math.sin(theta * DEG) - x,
      b = 4.3 + 2.36 * Math.cos(theta * DEG) - z;
    return { x, z, angle: Math.atan2(a, b) / DEG, radial: Math.hypot(a, b) - 2.36, group };
  });
  const angles = estimates.map((v) => v.angle);
  const medianAngle = median(angles),
    span = Math.max(...angles) - Math.min(...angles),
    offset = Math.max(...estimates.map((r) => Math.abs(r.radial)));
  if (![span, offset, medianAngle].every(Number.isFinite)) throw Error("보정값을 계산할 수 없습니다.");
  return {
    estimates,
    span,
    offset,
    medianAngle,
    close: span <= 2 && offset <= 0.08 && medianAngle >= -1 && medianAngle <= theta + 1,
  };
}
