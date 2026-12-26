// Cycles and WebGL share the same sampled vertical displacement, in millimetres.
// A quarter-turn about X maps (x,y,z) in the solver to (x,z,-y) in the GLB.
export const frames = 96
export const orders = 32
export const radial = 121
export const vertices = 96
export const glbRadius = 12.996

export type WaveKind = "rock" | "orbit" | "single" | "sectors" | "cup"
const profiles = {
  rock: { width: radial, radius: glbRadius, bands: orders, components: orders, count: frames, floor: 5 },
  orbit: {
    width: radial,
    radius: glbRadius,
    bands: orders,
    components: 2 * orders - 1,
    count: frames,
    floor: 5,
  },
  cup: { width: 97, radius: 11.496, bands: 24, components: 24, count: frames, floor: 5 },
  sectors: { width: 97, radius: 11.496, bands: 24, components: 47, count: 5 * frames, floor: 9 },
  single: { width: 97, radius: 11.496, bands: 24, components: 24, count: 4 * frames, floor: 9 },
}
export function metalHeights(buffer: ArrayBuffer, kind: WaveKind = "rock") {
  const { width: radial, bands: orders, components, count: frames, floor } = profiles[kind]
  const data = new Float32Array(buffer)
  if (data.length !== frames * radial * components || !data.every(Number.isFinite))
    throw Error("액면 좌표에 누락이 있습니다.")
  const heights = new Float64Array(vertices * radial)
  const angles = Float64Array.from({ length: vertices * components }, (_, i) => {
    const theta = (-2 * Math.PI * Math.floor(i / components)) / vertices
    const k = i % components
    return k < orders ? Math.cos(k * theta) : Math.sin((k - orders + 1) * theta)
  })
  let previous: number | undefined
  return (frame: number) => {
    if (frame !== previous) {
      if (!Number.isInteger(frame) || frame < 0 || frame >= frames)
        throw RangeError("액면 화면 번호를 확인하세요.")
      heights.fill(floor)
      for (let j = 0; j < vertices; ++j)
        for (let m = 0; m < components; ++m) {
          const weight = angles[j * components + m],
            start = (frame * components + m) * radial
          for (let i = 0; i < radial; ++i) heights[j * radial + i] += data[start + i] * weight
        }
      previous = frame
    }
    return heights
  }
}

export function vertex(x: number, z: number, kind: WaveKind = "rock") {
  const { width: radial, radius: glbRadius } = profiles[kind]
  const phi = (Math.round((Math.atan2(z, x) * vertices) / (2 * Math.PI)) + vertices) % vertices
  const r = Math.min(radial - 1, Math.round((Math.hypot(x, z) * (radial - 1)) / glbRadius))
  return phi * radial + r
}
