import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import sharp from "sharp"
import rock from "../app/data/rock.json"
import dry from "../app/data/lateral.json"
import { metalHeights, vertex, glbRadius, frames, radial } from "../app/fountain/rock/mesh"
import { gaps, losses, signals, run, sweep, xarea, phase } from "../app/fountain/rock/result"
import { checkTravel, reading, suspension, standard, camera } from "../app/fountain/poles/travel"
import { detect, compare } from "../app/fountain/swing/read"

const path = "workshop/public/"
test("rocking settings stay on the computed grid", () => {
  for (const gap of gaps)
    for (const loss of losses) {
      for (const kind of signals) {
        const r = run(gap, loss, kind)
        expect(r.mean).toBeLessThanOrEqual(r.peak)
        expect(r.area).toBeCloseTo(2 * Math.PI * 13 * r.mean, 5)
        expect(r.portion).toBeGreaterThanOrEqual(0)
        expect(r.portion).toBeLessThanOrEqual(1)
      }
      if (loss === 0.05) continue
      const { rows, index } = sweep(gap, loss)
      expect(rows.length).toBe(17)
      expect(new Set(rows.map((x) => x.speed)).size).toBe(17)
      expect(rows[index].area).toBe(Math.max(...rows.map((x) => x.area)))
      expect(rows.find((x) => x.speed === 6.5)).toEqual(run(gap, loss, "shift"))
    }
  expect(() => run(7, 0.005, "shift")).toThrow()
  expect(() => sweep(3, 0.05)).toThrow()
  expect(xarea(rock.reference.area, 58)).toBeCloseTo(1.961, 3)
  expect(phase("two", 1)).toBeCloseTo(-Math.PI * 2)
  expect(phase("shift", 0) + phase("shift", 0.5)).toBeCloseTo(2 * rock.signal.phase)
  expect(phase("same", 0.4)).toBe(0)
  for (const key of ["window", "carrier", "current", "shape"] as const) {
    const x = rock[key].map((row) => (row as unknown as Record<string, number>)[key])
    expect(new Set(x).size).toBe(x.length)
    expect(x).toContain(key === "window" ? 1 : rock.signal[key])
  }
})

test("the mesh and the independently reported wall heights agree at shared angles", () => {
  const b = readFileSync(path + "plans/rock-surface.f32")
  const shape = metalHeights(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)
  const f = rock.reference.film
  expect(() => metalHeights(new ArrayBuffer(16))).toThrow()
  expect(() => shape(frames)).toThrow()
  expect(() => shape(-1)).toThrow()
  const data = new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4)
  const r = glbRadius
  expect(vertex(r, 0)).toBe(radial - 1)
  expect(vertex(-r, 0)).toBe(49 * radial - 1)
  for (let i = 0; i < frames; ++i) {
    const h = shape(i)
    for (let j = 0; j < 96; j += 7) {
      const a = (j * Math.PI) / 48
      const v = vertex(r * Math.cos(a), r * Math.sin(a))
      let y = 5
      for (let m = 0; m < 32; ++m) y += Math.cos(m * a) * data[(32 * i + m + 1) * radial - 1]
      expect(h[v]).toBeCloseTo(y, 9)
      expect(h[v]).toBeGreaterThan(8)
      expect(h[v]).toBeLessThan(11)
    }
    for (let j = 0; j < 32; j += 3) {
      let y = 0
      for (let m = 0; m < 32; ++m)
        y += Math.cos((m * (j + 0.5) * Math.PI) / 32) * data[(32 * i + m + 1) * radial - 1]
      expect(y).toBeCloseTo(f.exposed[i][j], 5)
    }
  }
  expect(shape(42)[radial - 1]).toBeLessThan(shape(42)[49 * radial - 1])
  expect(shape(66)[radial - 1]).toBeGreaterThan(shape(66)[49 * radial - 1])
})

test("both pendulum modes match 120 independent stepped force calculations", () => {
  expect(dry.rows).toHaveLength(120)
  for (const row of dry.rows) {
    const s = suspension(row)
    expect(s.at(0.5).mm).toBeCloseTo(row.travel, 11)
    expect(s.at(0).mm).toBeCloseTo(0, 11)
    expect(s.at(500).mm).toBeCloseTo(0, 11)
  }
  for (const ref of dry.refs) {
    const [gap, tag, mm, mrad, a, b] = ref as [number, "f" | "r", number, number, number, number]
    const s = suspension(reading(gap, 2, 0.01, tag))
    expect(s.at(0.5).mm).toBeCloseTo(mm, 11)
    expect(s.at(0.5).mrad).toBeCloseTo(mrad, 11)
    expect(s.periods[0]).toBeCloseTo(a, 11)
    expect(s.periods[1]).toBeCloseTo(b, 11)
  }
  expect(() => suspension(dry.rows[0], { ...standard, keep: 0 })).toThrow()
  expect(() => reading(4, 2, 0.01, "f")).toThrow()
})

test("the minimum camera scale brackets the first valid integer span", () => {
  const shift = reading(5, 2, 0.01, "r").travel
  const a = camera(960, 0.5, 0.025, 0.01)
  expect(a.minimum(shift)).toBe(1583)
  expect(a.minimum(0.04)).toBeNull()
  expect(camera(1582, 0.5, 0.025, 0.01).threshold).toBeGreaterThanOrEqual(shift)
  expect(camera(1583, 0.5, 0.025, 0.01).threshold).toBeLessThan(shift)
  expect(() => camera(1, 0.5, 0, 0)).toThrow()
  const valid = "−.12 0 .13 0 .001 .003 0\n"
  expect(checkTravel(valid, 0.02)?.pass).toBe(false)
  expect(checkTravel(valid.repeat(3), 0.02)?.pass).toBe(true)
  for (const row of [
    ".13 0 -.13 0 0 0 0",
    "-.05 0 .05 0 .015 0 0",
    "-.1 0 .1 0 0 .08 0",
    "-.1 0 .1 0 0 0 -.07",
  ]) {
    expect(checkTravel(valid.repeat(3) + row, 0.02)?.pass).toBe(false)
  }
  expect(checkTravel("0 0 0 0 0 0", 0.01)).toBeNull()
  expect(checkTravel("0 0 0 0 . 0 0", 0.01)).toBeNull()
})

test("read signed 85 micrometre motions in the ray-traced gauge", async () => {
  const picture = async (index: number) => {
    const { data, info } = await sharp(path + "views/lateral-track-" + index + ".webp")
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true })
    return detect({ ...info, data: new Uint8ClampedArray(data) }, 10)
  }
  const a = await picture(0)
  expect(a).toBeTruthy()
  for (const sign of [1, -1]) {
    const b = await picture(sign * 85)
    expect(b).toBeTruthy()
    const v = compare(a!, b!, 0.5, 10)
    expect(v.stable).toBe(true)
    expect(v.delta).toBeCloseTo(sign * 0.085, 2)
    expect(a!.span).toBeGreaterThan(2000)
    expect(v.uncertainty).toBeLessThan(0.01)
  }
})
