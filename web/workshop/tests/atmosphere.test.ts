import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import { inventory } from "../app/fountain/charge"
import data from "../app/data/helium.json"
import {
  gases,
  levels,
  pick,
  estimate,
  exposure,
  loadWall,
  wall,
  cells,
} from "../app/fountain/atmosphere/estimate"
import {
  setting,
  thicknesses,
  splits,
  matrix,
  invert,
  interpret,
  forward,
  tolerance,
  type Pair,
} from "../app/fountain/atmosphere/pickup"
import { pairs, instrument, lineChart } from "../app/fountain/atmosphere/spectrum"

test("25 °C storage conserves gas, temperature and weather act on the last state", () => {
  for (const material of wall.types) {
    const start = loadWall(material.tag, 0, 25, 101.325)
    expect(start.delta).toBeCloseTo(0, 6)
    expect(loadWall(material.tag, 0, 40, 101.325).delta).toBeCloseTo((-101.325 * 15) / 298.15, 6)
    let previous = 1
    for (const j of wall.time.keys()) {
      const r = loadWall(material.tag, j, 25, 101.325)
      expect(r.gas + r.absorbed + r.escaped).toBeCloseTo(1, 7)
      expect(r.gas).toBeLessThanOrEqual(previous)
      expect(loadWall(material.tag, j, 25, 95).delta - r.delta).toBeCloseTo(95 - 101.325, 8)
      previous = r.gas
    }
  }
  expect(loadWall("He · 7740", 10, 25, 101.325).delta).toBeCloseTo(13.956, 2)
  expect(loadWall("Ne · 7740", 10, 25, 101.325).delta).toBeCloseTo(0.01415, 4)
  expect(inventory(760, 1, 30).moles / inventory(4, 1, 30).moles).toBeCloseTo(190, 9)
})

test("48 independent maps and the full set of cases refer to the intended mesh and polarity", () => {
  const raw = readFileSync("workshop/public/plans/he-births.bin")
  const blob = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer
  const frames = new Set<number>()
  expect(levels).toEqual([24, 36, 48, 54, 58, 62])
  expect(data.cases.length).toBe(88)
  for (const atom of gases)
    for (const sign of [-1, 1])
      for (const q of levels)
        for (const loaded of [false, true]) {
          const ds = pick(q, sign, loaded, atom)
          expect(ds.mesh).toBe(loaded ? 1000 + q : 19)
          expect(ds.atom).toBe(atom)
          expect(ds.sign).toBe(sign)
          expect(ds.blocks).toBe(4)
          expect(estimate(ds, 1 / ds.rho).next).toBeCloseTo(1, 9)
          expect(exposure(blob, ds).length).toBe(cells ** 2)
          expect(() => exposure(blob, { ...ds, counted: ds.counted + 1 })).toThrow()
          frames.add(ds.frame)
        }
  expect(frames.size).toBe(48)
  expect(raw.length).toBe(48 * cells ** 2 * 4)
  const d = pick(58, 1, true, "He")
  expect(() => exposure(new ArrayBuffer(4), d)).toThrow()
  expect(() => pick(57, 1, true, "Ne")).toThrow()
  expect(estimate(d, 0.01).next).toBeCloseTo(0.78463, 4)
  expect(estimate(d, 0.01).flux).toBeCloseTo(78.7, 1)
  expect(estimate(pick(58, 1, false, "He"), 0.01).next).toBeGreaterThan(1)
  expect(estimate(pick(58, 1, true, "Ne"), 0.01).next).toBeCloseTo(2.075, 3)
  expect(estimate(pick(58, -1, true, "Ne"), 0.01).next).toBeCloseTo(1.943, 2)
})

test("two channels recover both pieces only with correct calibration and uncertainty", () => {
  const examples: Pair[] = [
    [58, 58],
    [58, 0],
    [0, 58],
    [-40, 25],
    [0, 0],
  ]
  for (const w of thicknesses)
    for (const cut of splits) {
      const s = setting(w, cut)
      for (const charges of examples)
        for (const shift of [-0.1, 0, 0.1]) {
          const k = matrix(s, shift),
            measured = forward(k, charges)
          const reading = interpret(s, measured, 0)
          const actual = reading.profiles.find((r) => r.move === shift)!
          expect(actual.match).toBe(charges[0] === charges[1])
          actual.estimate.forEach((x, i) => expect(x).toBeCloseTo(charges[i], 8))
          const bounds = interpret(s, [measured[0] + 0.7, measured[1] - 1], 1).bounds
          bounds.forEach(({ min, max }, i) => {
            expect(min).toBeLessThanOrEqual(charges[i] + 1e-7)
            expect(max).toBeGreaterThanOrEqual(charges[i] - 1e-7)
          })
        }
    }
  expect(() =>
    invert(
      [
        [1, 1],
        [2, 2],
      ],
      [1, 1],
    ),
  ).toThrow()
  expect(tolerance.map((r) => r[2])).toEqual([1, 2, 5, 10, 20, 50, 100])
  expect(tolerance[0][4]).toBeGreaterThan(2)
  const s = setting(2, 1)
  const result = interpret(s, forward(matrix(s, -0.1), [58, 58]), 1)
  expect(Math.max(...result.estimate) - Math.min(...result.estimate)).toBeGreaterThan(40)
})

test("width is the full width at half maximum for a single isolated component", () => {
  const p = lineChart(0, 0.5)
  expect(p.separation).toBeCloseTo(0.01245, 8)
  expect(p.overlap).toBeGreaterThan(0.99)
  expect(lineChart(0, 0.01).overlap).toBeLessThan(0.02)
  expect(lineChart(2, 0.5).overlap).toBeLessThan(0.03)
  for (const pair of pairs) {
    const width = Math.abs(pair.he - pair.ne)
    expect(instrument(width * 0.5, width)).toBeCloseTo(0.5, 12)
    expect(instrument(-width * 0.5, width)).toBeCloseTo(0.5, 12)
  }
})
