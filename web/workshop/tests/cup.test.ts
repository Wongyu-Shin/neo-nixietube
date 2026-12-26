import { readFileSync } from "node:fs"
import { test, expect } from "vitest"
import { initialize, total } from "../app/build/bill"
import { metalHeights, vertex } from "../app/fountain/rock/mesh"
import {
  um,
  d,
  track,
  envelope,
  ways,
  scan,
  distances,
  frequencies,
  budget,
} from "../app/fountain/cup/data"

test("one wall means one body, no cap and no pressure test credit", () => {
  const items = initialize("cup")
  const names = items.map((x) => x.key)
  for (const k of ["shellGlass", "shellCap", "seal"]) expect(names).not.toContain(k)
  for (const k of ["SCV2660", "sample16", "protected", "drive"]) expect(names).toContain(k)
  expect(items.find((x) => x.key === "rod")!.quantity).toBe(1)
  const sum = total(items, {})
  expect(sum).toMatchObject({ cost: 14082, ship: 28000, known: 42082 })
  expect(sum.unknown).toHaveLength(5)
  expect(total(initialize("single"), {}).known - sum.known).toBe(97820)
})

test("physical heights of the one-layer cup use the new floor", () => {
  const bytes = readFileSync("workshop/public/plans/cup-surface.f32")
  const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  const shape = metalHeights(data, "cup")
  expect(() => metalHeights(data, "single")).toThrow()
  expect(() => shape(96)).toThrow()
  expect(track.frames).toBe(96)
  for (let j = 0; j < 96; j++) {
    const v = shape(j)
    for (let k = 0; k < 24; k += 3) {
      const a = (Math.PI * (k + 0.5)) / 24
      for (const sign of [-1, 1]) {
        const i = vertex(11.496 * Math.cos(a), sign * 11.496 * Math.sin(a), "cup")
        expect(v[i] - 5).toBeCloseTo(track.exposed[j][k], 5)
      }
    }
  }
  expect(track.width.filter((w) => w >= 0.01)).toHaveLength(4)
})

test("bounded waveforms and fixed-loss replay use different records", () => {
  for (let j = 0; j < 3; j++) {
    expect(envelope(j, 0.5)).toBe(0)
    expect(envelope(j, 0)).toBe(1)
    const factor = ways[0][j].rms
    let power = 0
    for (let n = 0; n < 4096; n++) power += envelope(j, n / 4096) ** 2 / 4096
    expect(factor * Math.sqrt(2 / power)).toBeCloseTo(ways[0][j].peakA, 6)
    expect(ways[1][j].total).toBeCloseTo(0.32, 7)
  }
  expect(ways[0][2].mean).toBeGreaterThan(ways[0][0].mean)
  expect(ways[1][2].mean).toBeLessThan(ways[1][0].mean)
  expect(um(d.far.mean)).toBe("0 µm")
  expect(um(d.main.mean)).toBe("9.2 µm")
})

test("frequency samples, refinement and slow excitation have separate domains", () => {
  for (const g of distances)
    for (const s of frequencies) {
      const v = scan(g, s)
      expect(v.model.speed).toBe(s / 1000)
      expect(v.model.gap).toBe(g)
      expect(v.model.mesh).toBe("mid")
      if (v.checked) expect(v.checked.mesh).toBe("fine")
    }
  expect(scan(4, 8150).checked).toEqual(d.main)
  expect(scan(8, 8150).checked).toEqual(d.far)
  expect(scan(5, 8150).checked).toBeNull()
  expect(() => scan(7, 8150)).toThrow()
  for (const g of [4, 8])
    for (const off of [0, 10])
      for (const mu of [1, 125]) {
        const row = budget(g, off, mu)
        expect(row.width).toBeCloseTo(row.power / row.dry, 8)
        expect(row.wall).toBe("glass")
        expect(row.width).toBeLessThan(0.02)
      }
  expect(() => budget(5, 8, 1)).toThrow()
})
