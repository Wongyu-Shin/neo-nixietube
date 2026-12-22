import data from "../gallium/loft.json";
export const { nx, na, count, units } = data;
const ring = 2 * na,
  length = (2 * nx - 1) * ring,
  block = 2 + nx * (na + 1);
export const vertexCount = length + 2;

export function indices() {
  const faces: number[] = [];
  for (let i = 0; i < length - ring; i++) {
    const k = ((i + 1) % ring) + Math.floor(i / ring) * ring;
    faces.push(i, i + ring, k, k, i + ring, k + ring);
  }
  for (let j = 0; j < ring; j++) {
    const u = (j + 1) % ring;
    faces.push(length, j, u, j + length - ring, length + 1, u + length - ring);
  }
  return new Uint16Array(faces);
}

// Reconstruct the closed surface in Three.js world coordinates: (x,z,-y) mm.
const cos = Array.from({ length: ring }, (_, i) => Math.cos((Math.PI * i) / na));
const sin = Array.from({ length: ring }, (_, i) => Math.sin((Math.PI * i) / na));
export function surface(
  encoded: Uint16Array,
  frame: number,
  v: Float32Array = new Float32Array(vertexCount * 3),
) {
  if (encoded.length !== count * block || v.length !== vertexCount * 3) throw Error("Metal surface length");
  if (!Number.isInteger(frame) || frame < 0 || frame >= count) throw RangeError();
  const base = frame * block;
  const x = encoded[base] / units,
    z = encoded[base + 1] / units;
  let offset = 0;
  for (let i = 1 - nx; i < nx; i++) {
    const t = x * Math.sin((Math.PI * i) / (2 * nx));
    const row = base + 2 + Math.abs(i) * (na + 1);
    for (let j = 0; j < ring; j++) {
      const r = encoded[row + Math.min(j, ring - j)] / units;
      v[offset++] = t;
      v[offset++] = Math.max(0, z + r * cos[j]);
      v[offset++] = -r * sin[j];
    }
  }
  v.set([-x, z, 0, x, z, 0], offset);
  return v;
}
