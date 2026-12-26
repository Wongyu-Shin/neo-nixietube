import { expect, test } from "vitest"
import { read, preset, density, slopes } from "../app/fountain/measure/method"
import q from "../app/data/gauge.json"

test("density, reference diameter and the three independent length errors", () => {
  expect(density(20) * 1000).toBeCloseTo(q.rho, 5)
  expect(() => density(-0.1)).toThrow()
  expect(() => density(40.1)).toThrow()
  const v = preset(0)
  const out = read(v).result!
  expect(out.bore!.min).toBeCloseTo(22.67, 2)
  expect(out.bore!.max).toBeCloseTo(23.33, 2)
  expect(out.issues).toHaveLength(0)
  expect(out.gapOK && out.diameterOK).toBe(true)
  expect([out.low, out.high]).toEqual([3.7, 4.3])
  for (const row of q.water) {
    v.weights = [row.masses as [number, number, number]]
    for (const part of read(v).result!.parts) expect(part.approx).toBeCloseTo(23, 5)
  }
  v.d = [57, 57, 57]
  expect(read(v).result!.gapOK).toBe(false)
})

test("incompatible adjacent volumes, a coarse scale, a curved floor and print scale", () => {
  const slope = read(preset(1)).result!
  expect(slope.bore).toBeNull()
  expect(slope.parts.every((t) => t.range !== null)).toBe(true)
  expect(slope.parts[2].approx).toBeCloseTo(23, 1)
  expect(slope.issues.length).toBeGreaterThan(0)
  const coarse = read(preset(2)).result!.bore!
  expect(coarse.min).toBeCloseTo(20.2, 2)
  expect(coarse.max).toBeCloseTo(25.8, 2)
  expect(read(preset(3)).result!.issues.join()).toContain("세 위치")
  const p = preset(0)
  p.mark = 45
  const r = read(p).result!
  expect(r.issues.join()).toContain("인쇄")
  expect(r.parts[2].approx * Math.sqrt(0.9)).toBeCloseTo(read(preset(0)).result!.parts[2].approx, 8)
})

test("all readings admit the same intercept at both end slopes, never just a midpoint", () => {
  const points = preset(0).weights.flatMap((a) => a.map((m, j) => ({ m, h: q.levels[j] })))
  const { lo, hi } = slopes(points, 0.05, 0.25)!
  const margin = (k: number) =>
    Math.min(...points.map(({ m, h }) => m + 0.05 - (h - 0.25) * k)) -
    Math.max(...points.map(({ m, h }) => m - 0.05 - (h + 0.25) * k))
  expect(margin(lo)).toBeCloseTo(0, 10)
  expect(margin(hi)).toBeCloseTo(0, 10)
  expect(margin((lo + hi) / 2)).toBeGreaterThan(0)
  expect(margin(lo - 0.0001)).toBeLessThan(0)
  expect(margin(hi + 0.0001)).toBeLessThan(0)
  expect(slopes([...points, { h: 6, m: 4 }], 0.05, 0.25)).toBeNull()
  expect(
    slopes(
      [
        { h: 0, m: 1 },
        { h: 0, m: 2 },
      ],
      0.1,
      0,
    ),
  ).toBeNull()
  const moved = slopes(
    points.map(({ m, h }) => ({ h: h + 3, m: m + 5 })),
    0.05,
    0.25,
  )!
  expect(moved.lo).toBeCloseTo(lo, 10)
  expect(moved.hi).toBeCloseTo(hi, 10)
})

test("an empty, incomplete or unresolvable experiment cannot yield a nominal clearance", () => {
  const bad = [
    { h: NaN },
    { weights: [] },
    { base: -1 },
    { temperature: 44 },
    { h: 33 },
    { mm: 6 },
    { mark: 0 },
    { grams: 0 },
    { tool: -1 },
    { od: 0 },
  ]
  for (const patch of bad) expect(read(Object.assign(preset(0), patch)).result).toBeUndefined()
  const v = preset(0)
  v.weights[1][0] = 9
  expect(read(v).error).toContain("누적")
  expect(preset(0).weights[1][0]).toBe(2.04)
})
