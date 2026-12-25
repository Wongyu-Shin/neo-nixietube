import { expect, test } from "vitest"
import sharp from "sharp"
import { inspect, subtract } from "../app/fountain/wall/read"

async function frame(tag: number, width: number) {
  const { data, info } = await sharp("workshop/public/views/scope-eye-" + tag + ".webp")
    .resize({ width })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return inspect({ ...info, data: new Uint8ClampedArray(data) })
}

test("wall images recover the imposed motion and reject a camera-only shift", async () => {
  for (const size of [930, 360]) {
    const first = (await frame(0, size))!
    expect(first.columns).toBeGreaterThan(2)
    for (const [id, move] of [
      [1060, 1.06],
      [81, 0.081],
      [-420, 0],
    ]) {
      const second = (await frame(id, size))!
      const change = subtract(first, second, 0.04)!
      expect(Math.abs(change.delta - move)).toBeLessThan(0.01)
      expect(change.lo).toBeLessThan(move)
      expect(change.hi).toBeGreaterThan(move)
      expect(change.lo > 0).toBe(id === 1060)
      expect(subtract(second, first, 0.04)!.hi).toBeCloseTo(-change.lo, 9)
    }
    for (const bad of [
      { slope: first.slope + 0.025 },
      { pixels: first.pixels * 0.96 },
      { x: first.x + first.pixels * 0.49 },
    ])
      expect(subtract(first, { ...first, ...bad }, 0.04)).toBeNull()
    for (const e of [NaN, -0.1, Infinity]) expect(subtract(first, first, e)).toBeNull()
  }
  expect(await frame(0, 110)).toBeNull()
})

function raster(slope: number, second?: number) {
  const data = new Uint8ClampedArray(400 * 400 * 4)
  for (let x = 0; x < 400; x++)
    for (let y = 0; y < 400; y++) {
      const d = y - 200 - slope * (x - 280)
      const marks = x > 228 && x < 330 && Math.abs(Math.abs(d) - 120) <= 10
      const a = x >= 135 && x <= 151 && d < -24
      const b = second !== undefined && x >= 79 && x <= 95 && d < -24 * second
      const value = x > 200 ? (marks ? 10 : 245) : a || b ? 240 : 20
      const start = 4 * (x + y * 400)
      data.set([value, value, value, 255], start)
    }
  return { data, width: 400, height: 400 }
}
test("a tilted ruler works only within limits and a second plausible height is ambiguous", () => {
  const aligned = raster(0.025)
  expect(inspect(aligned)!.level).toBeCloseTo(1, 1)
  expect(inspect(raster(-0.08))).toBeNull()
  expect(inspect(raster(0, 1))).toBeTruthy()
  expect(inspect(raster(0, -1))).toBeNull()
  expect(inspect({ ...aligned, width: 300 })).toBeNull()
  expect(inspect({ ...aligned, data: aligned.data.fill(255) })).toBeNull()
})
