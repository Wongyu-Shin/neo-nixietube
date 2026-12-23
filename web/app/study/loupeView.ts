import * as T from "three";
import type { Setting } from "./engine";

export const loupeViews = [
  [0.91, 0.56, 1],
  [0, 0, 1],
  [0, 1, 0.0001],
  [1, 0.23, 0.18],
  [-0.59, 0.39, -1],
];
const transparent = ["optic", "screen", "cell"];
const carriage = ["barrel", "optic", "light", "rotor", "housing", "screen", "fold", "mount", "base"];
const motion: Record<string, number> = {
  barrel: 44,
  optic: 60,
  light: 19,
  rotor: 12,
  screen: 6,
  cell: 0,
  drop: 0,
  window: 0,
  plate: -9,
  film: -21,
  back: -33,
  hub: -43,
  fold: 84,
  mount: -8,
  housing: -5,
};

export function loupeMaterial(group: string, name: string) {
  if (!transparent.includes(group) && !["Analyser", "Mirror crystal"].includes(name)) return;
  return new T.MeshPhysicalMaterial({
    color: name === "Analyser" ? 0x55808c : 0xc3eaf4,
    roughness: 0.105,
    metalness: 0.31,
    transparent: true,
    depthWrite: false,
    side: T.FrontSide,
    opacity: group === "optic" ? 0.125 : group === "cell" ? 0.058 : name === "Analyser" ? 0.31 : 0.085,
    clearcoat: 0.7,
  });
}

// Fit visible parts by projecting each bounding box in the selected
// camera direction. A distant corner must not hide a near rim or foot.
export function loupeFrame(s: Setting | undefined, index: number, aspect: number, objects: T.Object3D) {
  const forward = new T.Vector3(...loupeViews[index]).normalize();
  const xAxis = new T.Vector3().crossVectors(new T.Vector3(0, 1, 0), forward).normalize();
  const yAxis = new T.Vector3().crossVectors(forward, xAxis).normalize();
  if (s?.focus || s?.isolate) return { centre: new T.Vector3(0, 42, -61.81), height: 11.7, width: 14 };
  const point = new T.Vector3(),
    a = new T.Vector3();
  const bounds = new T.Box3();
  const list: T.Vector3[] = [];
  objects.updateMatrixWorld(true);
  objects.traverseVisible((o) => {
    if (!(o instanceof T.Mesh)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const box = o.geometry.boundingBox!;
    for (let i = 0; i < 8; i++) {
      point.set(i & 1 ? box.min.x : box.max.x, i & 2 ? box.min.y : box.max.y, i & 4 ? box.min.z : box.max.z);
      point.applyMatrix4(o.matrixWorld);
      a.set(point.dot(xAxis), point.dot(yAxis), point.dot(forward));
      bounds.expandByPoint(a);
      list.push(a.clone());
    }
  });
  const mid = bounds.getCenter(new T.Vector3());
  const centre = xAxis.multiplyScalar(mid.x).addScaledVector(yAxis, mid.y).addScaledVector(forward, mid.z);
  const t = Math.tan((12.5 * Math.PI) / 180);
  let height = 0;
  for (const p of list) {
    const delta = p.sub(mid);
    const span = Math.max(Math.abs(delta.x) / aspect, Math.abs(delta.y));
    height = Math.max(height, 2 * (1.058 * span + delta.z * t));
  }
  return { centre, height, width: 0 };
}

export function arrangeLoupe(m: T.Mesh, g: string, s: Setting, d: number) {
  if (s.isolate || s.focus) {
    m.visible = g === "drop" || (!s.isolate && !s.clear && g === "cell");
    return;
  }
  m.visible = (g !== "fold" || !!s.rear) && (!s.clear || !transparent.includes(g));
  m.position.z += (motion[g] ?? 0) * d;
  if (!s.expanded) return;
  if (g === "base") m.position.y -= 25 * d;
  if (g === "housing" || g === "mount") m.position.y -= 56 * d;
  if (g === "window") m.position.y += 45 * d;
  if (g === "cell") m.position.y += 21 * d;
  if (g === "light") m.position.y += 65 * d;
  if (g === "drop") m.position.y += 21 * d;
  if (!carriage.includes(g)) m.position.y += 9 * d;
}
