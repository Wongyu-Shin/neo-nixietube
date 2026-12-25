import { expect, test } from "vitest"
import {
  candidates,
  coating,
  joint,
  layouts,
  sizes,
  envelope,
  drive,
  thermometer,
} from "../app/fountain/liner/calculation"
import d from "../app/data/liner.json"
import ac from "../app/data/clearance.json"

test("comparison uses matched dissipation and a per-material frequency", () => {
  for (const k of candidates) {
    const { best, points, check } = coating(k)
    expect(points).toHaveLength(16)
    expect(best.mean).toBe(Math.max(...points.map((a) => a.mean)))
    expect(best.limit).toBeCloseTo(
      267.5 * (Math.cos((best.recede * Math.PI) / 180) - Math.cos((best.advance * Math.PI) / 180)),
      5,
    )
    if (check) expect(check.speed).toBe(best.speed)
  }
  expect(coating("muscovite").check?.mean).toBeCloseTo(0.933, 3)
  expect(coating("glass").check?.mean).toBeCloseTo(0.2089, 3)
})
test("shows both motion and pinned sectors on the last two cycles", () => {
  for (const [i, a] of layouts.entries()) {
    const { sample: s, fixed, profile } = joint(i)
    expect(s.wall.length).toBe(96)
    expect(profile.arcs).toBe(s.arcs)
    expect(fixed.filter(Boolean)).toHaveLength(a.width * a.count)
    expect(fixed).toEqual(s.excursion.map((z) => z < 1e-7))
    expect(Math.min(...s.excursion)).toBeCloseTo(profile.whole, 7)
    expect(s.fraction).toBeCloseTo(s.excursion.filter((e) => e >= 0.5).length / s.arcs)
    expect(s.one).toBeCloseTo(s.excursion.filter((e) => e >= 1).length / s.arcs)
    for (let j = 0; j < 96; j++) {
      const line = s.wall[j]
      let real = 0,
        imaginary = 0
      for (let v = 0; v < s.arcs; v++) {
        const t = (s.angles[v] * Math.PI) / 180
        real += line[v] * Math.cos(t)
        imaginary += line[v] * Math.sin(t)
      }
      expect(Math.cos((s.heading[j] * Math.PI) / 180 - Math.atan2(imaginary, real))).toBeCloseTo(1, 5)
    }
  }
  expect(() => joint(5)).toThrow()
  expect(d.grids.filter((r) => r.family === "band").map((r) => Math.round(r.width * r.arcLength))).toEqual([
    5, 5, 5,
  ])
})
test("butt joint and bending strain use the paper centreline", () => {
  const r = sizes(26, 0.1, 0.4)
  expect(r.shell).toBeCloseTo(82, 2)
  expect(r.strip).toBeCloseTo(40.28, 2)
  expect(sizes(26, 0.025, 0.4).strain * 100).toBeCloseTo(0.09625, 4)
  expect(sizes(26, 0.1, 0.6).strip).toBeCloseTo(r.strip - 0.2)
  expect(() => sizes(26, 0.1, 50)).toThrow()
})
test("thermal comparison conserves power and does not count bottom or glass twice", () => {
  for (let j = 0; j < 3; j++) {
    const q = drive(j),
      a = envelope(j, 15, 10, 68, false)
    expect(q.power).toBeCloseTo(q.copper + q.metal, 6)
    expect(a.area).toBeCloseTo(Math.PI * (0.068 * 0.03475 + 0.034 ** 2 - 0.015 ** 2), 8)
    expect(a.watts).toBeCloseTo(a.area * 150)
    expect(a.watts).toBeLessThan(q.power)
    expect(envelope(j, 15, 10, a.target, false).margin).toBeCloseTo(0, 6)
    const b = envelope(j, 15, 10, 68, true)
    expect(b.area - a.area).toBeCloseTo(0.015 * Math.PI * (0.148 + 0.015), 8)
    expect(a.hotCopper).toBeGreaterThan(q.copper)
    expect(a.required).toBeGreaterThan(b.required)
  }
  expect(() => envelope(0, 0, 10, 78, true)).toThrow()
  expect(() => drive(4)).toThrow()
  expect(envelope(0, 15, 10, 68, false).mass).toBeCloseTo(19.09, 1)
  expect(envelope(2, 15, 10, 68, false).mass).toBeCloseTo(2 * envelope(0, 15, 10, 68, false).mass)
})
test("hot copper estimate propagates independent resistance errors", () => {
  const q = thermometer(240, 259, 20, 1)!
  expect(q.value).toBeCloseTo(40.15, 2)
  expect(q.low).toBeCloseTo((258 / 241 - 1) * 254.5 + 20)
  expect(q.high).toBeCloseTo((260 / 239 - 1) * 254.5 + 20)
  expect(thermometer(0, 259, 20, 1)).toBeNull()
})
test("includes the large proximity loss before ranking thick wire", () => {
  expect(ac.choices.length).toBe(6)
  const row = (name: string) => ac.tests.find((c) => c.family === name)!
  expect(row("raw").total).toBeCloseTo(5.674, 2)
  expect(row("corrected").total).toBeCloseTo(4, 6)
  expect(row("corrected").mean).toBeLessThan(0.5 * row("raw").mean)
  expect(row("lower").mean).toBeGreaterThan(row("corrected").mean)
  expect(ac.tests.filter((c) => c.family === "base").map((c) => c.windings)).toEqual([64, 64, 128])
  expect(ac.tests.filter((c) => c.family === "middle")).toHaveLength(6)
  for (const q of ac.tests) {
    expect(q.total).toBeCloseTo(q.copper + q.metal + q.skin + q.cross + q.axial, 6)
    expect(q.cross).toBeGreaterThan(q.skin)
  }
})
