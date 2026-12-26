import { readFileSync } from "node:fs"
import { test, expect } from "vitest"
import { FloatType } from "three"
import { HDRLoader } from "three/addons/loaders/HDRLoader.js"

test.each([["single", 15]] as const)(
  "linear Cycles probe for %s resolves the warm disk and its edges",
  (name, y) => {
    const b = readFileSync("workshop/public/views/" + name + "-studio.hdr")
    const { width, height, data } = new HDRLoader()
      .setDataType(FloatType)
      .parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)
    expect([width, height]).toEqual([1024, 512])
    expect(data.every(Number.isFinite)).toBe(true)
    // Project the light at (-4, 134, -135) onto the equirectangular sphere.
    const u = 0.5 + Math.atan2(-135, -4) / (2 * Math.PI)
    const v = 0.5 - Math.atan2(134 - y, Math.hypot(4, 135)) / Math.PI
    const i = (offset: number) => 4 * (Math.floor(v * height) * width + Math.floor((u + offset) * width))
    const red = data[i(0)]
    expect(red).toBeGreaterThan(10)
    expect(data[i(0) + 1] / red).toBeCloseTo(0.54, 1)
    expect(data[i(0) + 2] / red).toBeCloseTo(0.22, 1)
    for (const side of [-0.04, 0.04]) expect(data[i(side)]).toBeLessThan(red / 10)
  },
)
