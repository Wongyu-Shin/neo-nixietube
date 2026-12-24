import grid from "./mesh.json";

export type CellName = "point" | "wide" | "sheet" | "early";
export type Lens = "parts" | "side" | "under" | "field" | "shape";
export type Pose = {
  cell: CellName;
  step: number;
  lens: Lens;
  turn: number;
  separation: number;
  camera: number;
};
export type Sample = (typeof grid.cases)[number];
export const cells: Record<CellName, string> = {
  point: "곡면 300 µm",
  wide: "곡면 50 µm",
  sheet: "평판 145 µm",
  early: "평판 50 µm",
};
export const states = (name: CellName) => grid.cases.filter((r) => r.group === name);
export const reference = (name: CellName) => (name === "point" ? 10 : 2);
export const current = (pose: Pose) => states(pose.cell)[pose.step];
const n = grid.latitude,
  k = grid.quarter,
  m = k * 4;
export const length = (n - 1) * m + 2;
const count = (n + 1) * (k + 1);
export function decode(src: ArrayBuffer) {
  const v = new DataView(src);
  if (
    v.byteLength !== grid.length ||
    v.getUint32(0) !== 0x4e534531 ||
    v.getUint32(4, true) !== n ||
    v.getUint32(8, true) !== k ||
    v.getUint32(12, true) !== grid.cases.length ||
    16 + count * grid.cases.length * 4 !== v.byteLength
  )
    throw Error("표면 파일을 다시 확인하세요.");
  for (const r of grid.cases) {
    const a = 16 + 4 * r.index * count;
    for (let j = 0; j < count; j++) {
      const x = v.getInt16(a + 4 * j, true) / 640,
        p = v.getUint16(a + 4 * j + 2, true) / 64;
      if (
        x < r.back - 0.001 ||
        x > r.dx + 0.001 ||
        p > r.maxPressure + 0.01 ||
        p < r.minimum - 0.01 ||
        (!j && (Math.abs(x - r.stretch) > 0.001 || Math.abs(p - r.polar) > 0.01))
      )
        throw Error("표면 수치가 계산 범위를 벗어났습니다.");
    }
  }
  return v;
}
export function triangles() {
  const f = new Uint32Array(6 * m * (n - 1));
  let at = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const id = (a: number, b: number) => (a === 0 ? 0 : a === n ? length - 1 : 1 + (a - 1) * m + (b % m));
      if (i !== 0) {
        f[at++] = id(i, j);
        f[at++] = id(i, j + 1);
        f[at++] = id(i + 1, j + 1);
      }
      if (i !== n - 1) {
        f[at++] = id(i, j);
        f[at++] = id(i + 1, j + 1);
        f[at++] = id(i + 1, j);
      }
    }
  }
  return f;
}
export function mapAt(v: DataView, r: Sample, i: number, j: number) {
  const off = 16 + 4 * (r.index * count + (k + 1) * i + k - Math.abs(k - (j % (2 * k))));
  return { h: v.getInt16(off, true) / 640, p: v.getUint16(off + 2, true) / 64 };
}
export function paint(
  v: DataView,
  r: Sample,
  xyz: Float32Array,
  pressure: Float32Array,
  height: Float32Array,
  detail = false,
) {
  let a = 0;
  for (let i = 0; i <= n; i++) {
    const th = (Math.PI * i) / n,
      s = Math.sin(th),
      c = Math.cos(th);
    for (let j = 0; j < (i === 0 || i === n ? 1 : m); j++) {
      const ph = (2 * Math.PI * j) / m;
      const { h, p } = mapAt(v, r, i, j);
      pressure[a] = p;
      height[a] = h;
      const radius = r.a + h * (detail ? 0.008 : 0.001);
      xyz[3 * a] = radius * s * Math.cos(ph);
      xyz[3 * a + 1] = -radius * c;
      xyz[3 * a + 2] = -radius * s * Math.sin(ph);
      a++;
    }
  }
}
export const axes = [
  [2.2, 3.1, 8],
  [0.01, 0.015, 9],
  [0, -10, 0.0001],
  [4, 7, -5],
  [-6, -5, 3],
];
export function frame(pose: Pose) {
  const r = current(pose);
  const flat = pose.cell === "sheet" || pose.cell === "early";
  const { lens } = pose;
  const detail = lens === "shape" || lens === "field";
  const split = lens === "parts" ? pose.separation / 100 : 0;
  return {
    split,
    detail,
    flat,
    bead: r.a + r.gap + 1.36 * split,
    foils: -0.965 * split,
    centre: detail ? r.a + r.gap : lens === "side" ? 0.085 : flat ? 0.8 : 1.69,
    span: detail ? 3.4 : lens === "side" ? 1.03 : flat ? 4.74 : 5.84,
    width: detail ? 3.55 : lens === "side" ? 1.74 : flat ? 8.24 : 8.67,
  };
}
