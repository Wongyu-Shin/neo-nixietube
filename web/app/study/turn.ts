import * as T from "three";
import { transitSurface } from "./transitTime";
import { slices } from "./turnTime";

// One indexed surface for the whole sequence, with two shared poles.
// GLB local Y is depth from the window. The imported rotation turns it down.
export function turning(buffer: ArrayBuffer, travel = false) {
  const at = travel ? transitSurface(buffer) : slices(buffer);
  const m = 112,
    stride = travel ? 1 : 3,
    k = at(0, stride).length - 2;
  const a = m * k,
    b = a + 1;
  const pos = new T.BufferAttribute(new Float32Array(3 * (a + 2)), 3);
  const norm = new T.BufferAttribute(new Float32Array(3 * (a + 2)), 3);
  const shape = new T.BufferGeometry();
  const index: number[] = [];
  const cs = Array.from({ length: m }, (_, i) => [Math.cos((i * 2 * Math.PI) / m), -Math.sin((i * 2 * Math.PI) / m)]);
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    index.push(a, j, i, b, a - m + i, a - m + j);
    for (let d = 0; d < a - m; d += m) index.push(d + i, d + j, d + m + j, d + i, d + m + j, d + m + i);
  }
  shape.setIndex(index);
  shape.setAttribute("position", pos.setUsage(T.DynamicDrawUsage));
  shape.setAttribute("normal", norm.setUsage(T.DynamicDrawUsage));
  shape.boundingSphere = new T.Sphere(new T.Vector3(0, travel ? 4.5 : 2, 0), travel ? 6 : 4);
  let old = -1,
    mode = false;
  function set(ms: number, free = false) {
    if (old === ms && mode === free) return;
    mode = free;
    old = ms;
    const line = at(ms, stride, free);
    for (let j = 0; j < k; j++) {
      const [r, z] = line[j + 1];
      const dr = line[j + 2][0] - line[j][0],
        dz = line[j + 2][1] - line[j][1];
      const len = Math.hypot(dz, dr);
      for (let i = 0; i < m; i++) {
        const [x, y] = cs[i],
          id = j * m + i;
        pos.setXYZ(id, x * r, z, y * r);
        norm.setXYZ(id, (x * dz) / len, -dr / len, (y * dz) / len);
      }
    }
    pos.setXYZ(a, 0, line[0][1], 0).setXYZ(b, 0, line[line.length - 1][1], 0);
    norm.setXYZ(a, 0, -1, 0).setXYZ(b, 0, 1, 0);
    norm.needsUpdate = pos.needsUpdate = true;
  }
  set(0);
  return { shape, set };
}
