import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import { metalHeights, vertex, glbRadius, frames, radial } from "../app/fountain/rock/mesh"
import model from "../app/data/orbit.json"
import fine from "../app/data/orbitFine.json"
import gas from "../app/data/orbitGas.json"
import {
  envelope,
  gaps,
  losses,
  pinning,
  carriers,
  input,
  speeds,
  sticky,
} from "../app/fountain/orbit/compare"
import { readings, analyze, bounds, example, decode, ratioRange } from "../app/fountain/orbit/readout"
import { limits, discharge } from "../app/fountain/orbit/charge"

test("coordinate frame is right handed after rotating the cylinder from Z up to Y up", () => {
  const b = readFileSync("workshop/public/plans/orbit-surface.f32")
  const bytes = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
  const shape = metalHeights(bytes, "orbit")
  const data = new Float32Array(bytes)
  expect(() => metalHeights(bytes)).toThrow()
  expect(() => shape(frames)).toThrow()
  for (let j = 0; j < frames; j++) {
    const h = shape(j)
    // These three mesh vertices hit arc centres of the independent CSV.
    for (const i of [10, 31, 52]) {
      const a = ((i + 0.5) * 2 * Math.PI) / 63
      const k = vertex(glbRadius * Math.cos(a), -glbRadius * Math.sin(a))
      expect(h[k] - 5).toBeCloseTo(model.film.exposed[j][i], 5)
    }
    for (let k = 0; k < 96; k += 5) {
      const a = (k * Math.PI) / 48
      let y = 5
      const read = (i: number) => data[(j * 63 + i + 1) * radial - 1]
      y += read(0)
      for (let m = 1; m < 32; m++) y += Math.cos(a * m) * read(m) + Math.sin(a * m) * read(m + 31)
      expect(h[vertex(glbRadius * Math.cos(a), -glbRadius * Math.sin(a))]).toBeCloseTo(y, 8)
    }
  }
  expect(model.film.turns).toBeCloseTo(2, 2)
})

test("finds a slower, lower VA option and the least mobile arc", () => {
  for (const d of gaps) {
    const s = speeds(d)
    expect(s.rows.length).toBe(14)
    expect(s.rows[3].speed).toBe(6.2)
    expect(s.best.whole).toBe(Math.max(...s.rows.map((v) => v.whole)))
  }
  expect(() => speeds(11)).toThrow()
  expect(speeds(8).best.speed).toBe(6.6)
  for (const loss of losses)
    for (const width of pinning) {
      const a = sticky(loss, width)
      expect(a.whole).toBeLessThanOrEqual(a.peak + 1e-9)
    }
  expect(sticky(0.005, 2).whole).toBeLessThan(0.01)
  for (const c of carriers) expect(input(c).carrier).toBe(c)
  expect(input(1900).va).toBeLessThan(60)
  expect(fine[0].area).toBeCloseTo(44.96, 2)
  for (let j = 0; j < 4; ++j) {
    const wave = Array.from({ length: 48 }, (_, i) => envelope(j, i / 48))
    expect(wave.reduce((z, q) => z + q.rms ** 2 / 48, 0)).toBeCloseTo(9, 7)
    expect(Math.max(...wave.map((r) => r.rms))).toBeCloseTo(model.reference.peakA, 6)
    expect(wave[j * 12].shift).toBeCloseTo(1)
  }
})

test("signal metrics recomputed from the four channels agree with the reference DFT", () => {
  for (const [i, r] of readings.entries()) {
    for (const [k, trace] of r.measurements.entries()) {
      const sample = analyze(trace, i === 1)
      const original = r.tests.find((t) => t.frames === 48)!.values[k]
      expect(sample.den).toBeCloseTo(original[0], 6)
      expect(sample.num).toBeCloseTo(original[1], 6)
      expect(sample.ratio).toBeCloseTo(original[2], 6)
      const shifted = trace
        .slice(7)
        .concat(trace.slice(0, 7))
        .map((row) => row.map((v) => -v + 18))
      expect(analyze(shifted, i === 1).ratio).toBeCloseTo(original[2], 6)
      if (!i) expect(decode(example(k)).ratio).toBeCloseTo(original[2], 6)
    }
  }
  expect(bounds(0, 0, 4)[0]).toBeGreaterThan(bounds(0, 4, 8)[1])
  expect(bounds(1, 0, 4)[0]).toBeLessThan(bounds(1, 4, 8)[1])
  expect(decode(example(9)).ratio!).toBeLessThan(bounds(0, 4, 8)[1])
  expect(decode(example(10)).ratio!).toBeGreaterThan(bounds(0, 0, 4)[1])
})
test("a missed sample, bad unit, timing slip or low denominator blocks a ratio", () => {
  const rows = example(0).trim().split("\n")
  expect(() => decode(rows.slice(1).join("\n"))).toThrow()
  const altered = [...rows]
  altered.splice(13, 1)
  expect(() => decode(altered.join("\n"))).toThrow()
  expect(() => decode(example(0).replace("east_pC", "east_V"))).toThrow()
  expect(() => decode(example(0).replace("0,", "NaN,"))).toThrow()
  expect(() => decode(rows.slice(0, 43).join("\n"))).toThrow()
  expect(ratioRange(0.2, 0.7, 0.1)).toBeNull()
  expect(analyze(Array(16).fill([14, 14, 14, 14])).ratio).toBeNull()
  expect(ratioRange(2, 1, 0)).toEqual([0.5, 0.5])
})

test("a numerical gas test never fills missing cells with a success", () => {
  for (let i = 0; i < 4; ++i) {
    for (const gasName of ["N2", "air"])
      for (const p of gas.pressures)
        for (const density of [0, ...gas.densities]) {
          const r = discharge(i, density, p, gasName)
          expect(r.full).toBeLessThanOrEqual(r.part + 1e-8)
          expect(r.part).toBeLessThanOrEqual(r.optimistic + 1e-8)
          expect(r.coverage).toBeLessThanOrEqual(1 + 1e-8)
          if (density === 0) {
            expect(r.optimistic).toBe(0)
            expect(r.first + r.last).toBe(0)
          }
        }
  }
  expect(() => discharge(0, 51, 23, "N2")).toThrow()
  expect(discharge(0, 58, 35, "N2").full).toBeGreaterThan(gas.target)
  expect(discharge(2, 58, 35, "N2").optimistic).toBeLessThan(gas.target)
  expect(limits(0, 58).microjoule).toBeCloseTo(4 * limits(0, 29).microjoule, 8)
  expect(limits(0, 58).lumens).toBeLessThan(0.004)
  expect(limits(0, 0).charge).toBe(0)
})
