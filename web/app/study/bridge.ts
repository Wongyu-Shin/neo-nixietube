import * as T from "three";
import { ringGaps } from "./ringGaps";
import contours from "../gallium/ratio-shapes.json";

export const stationGap = (gap: number) => {
  const i = gap === 9 ? 17 : Math.round(gap * 10) - 20;
  if (
    !Number.isFinite(gap) ||
    i < 0 ||
    i > 17 ||
    (i === 17 ? gap !== 9 : Math.abs((i + 20) / 10 - gap) > 1e-7)
  )
    throw RangeError("gap");
  return i;
};

// Rebuild each profile of revolution from the Laplace solver. The two
// contact discs use separate vertices to preserve the sharp normal change.
export function between(data: ArrayBuffer, gap: number, receding = false) {
  const frame = receding ? ringGaps.indexOf(gap) : stationGap(gap),
    sides = 144,
    count = 101;
  if (frame < 0 || data.byteLength !== (receding ? ringGaps.length : 18) * count * 8)
    throw Error("bridge profiles");
  const p = new Float32Array(data, frame * count * 8, count * 2);
  const free = !receding && frame === 17;
  const curve = Array.from({ length: count }, (_, i) => new T.Vector2(p[2 * i], p[2 * i + 1]));
  if (Math.abs(curve[0].y) > 1e-5 || (!free && Math.abs(curve[count - 1].y - gap) > 1e-5))
    throw Error("height");
  return revolve(curve, sides, free);
}

export function contactGeometry(key: number) {
  const entry = contours[key];
  if (!entry || entry.points.length !== 101 || Math.abs(1.08 - 0.001 * entry.z - entry.points[100][1]) > 1e-7)
    throw RangeError("contact snapshot");
  return revolve(
    entry.points.map(([r, z]) => new T.Vector2(r, z)),
    384,
    false,
  );
}
function revolve(curve: T.Vector2[], sides: number, free: boolean) {
  const count = curve.length;
  const lathe = new T.LatheGeometry(curve, sides);
  const side = lathe.getAttribute("position");
  const normal = lathe.getAttribute("normal");
  const positions = Array.from(side.array);
  const normals = Array.from(normal.array);
  const indices = Array.from(lathe.getIndex()!.array);
  lathe.dispose();
  for (const k of free ? [0] : [0, count - 1]) {
    const base = positions.length / 3;
    const sign = k === 0 ? -1 : 1;
    positions.push(0, curve[k].y, 0);
    normals.push(0, sign, 0);
    for (let j = 0; j < sides; j++) {
      const t = (j * count + k) * 3;
      positions.push(positions[t], positions[t + 1], positions[t + 2]);
      normals.push(0, sign, 0);
      const a = base + j + 1,
        b = base + ((j + 1) % sides) + 1;
      indices.push(base, k === 0 ? b : a, k === 0 ? a : b);
    }
  }
  const result = new T.BufferGeometry();
  result.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  result.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  result.setIndex(indices);
  return result;
}
