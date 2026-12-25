import { readFileSync } from "node:fs"
import sharp from "sharp"
import { test, expect } from "vitest"
import { motion, selected, analyze, options, torques } from "../app/fountain/poles/coast"
import { wallArea, loadAt, reaches } from "../app/fountain/vessel/limits"
import { displacement } from "../app/fountain/physics"
import { match } from "../app/fountain/test/match"
import { total, initialize } from "../app/build/bill"
import values from "../app/data/baseplate.json"

const source = "workshop/public/"
test("gap is not wall travel; a wider chamber carries more end force", () => {
  expect(loadAt(760, 26, 30).force).toEqual(0)
  expect(loadAt(4, 26, 30).percent).toBeCloseTo(99.4737)
  expect(loadAt(4, 60, 90 * Math.PI).scale).toBeCloseTo(28.5, 1)
  expect(loadAt(4, 60, 90 * Math.PI).force / loadAt(4, 26, 30).force).toBeCloseTo((60 / 26) ** 2)
  expect(reaches(11, 13, 21)).toContain("바닥")
  expect(reaches(11, 13, 25)).toContain("옆구리")
  expect(reaches(11, 13, 27)).toContain("않음")
  expect(wallArea(26, 0, 58).nC).toBe(0)
  expect(wallArea(26, 1, 58).nC).toBeCloseTo(4.7375)
  const q = total(initialize("rod"), {})
  expect(q.known).toBe(69428)
  const fit = total(initialize("fit"), {}),
    lab = total(initialize("lab"), {})
  expect(fit.known).toBe(4760)
  expect(lab.known).toBe(q.known + fit.known + 369600)
  expect(lab.unknown).toContain("합금 20 g과 이송 여유분")
  expect(q.unknown).toContain("수입 관련 비용")
  expect(q.unknown).toContain("절연 전원과 계측기")
})

test("each lid-pressure profile is paired with its actual edge, time and radial samples", () => {
  const { height, r, track, grid } = values.flow
  expect(height).toBeCloseTo(20e6 / (6440 * Math.PI * 13 ** 2))
  expect(r.at(-1)).toBe(13)
  expect(track).toHaveLength(9)
  expect(grid).toHaveLength(54)
  for (const { gap, viscosity, frames } of track) {
    const fine = grid.find((q) => q.grid === 96 && q.viscosity === viscosity && q.gap === gap)!
    expect(fine.accepted).toBe(true)
    expect(frames).toHaveLength(91)
    let err = 0
    frames.forEach((q, k) => {
      expect(q.length).toBe(r.length + 4)
      expect(q[0]).toBeCloseTo(k / 10, 5)
      expect(q[3]).toBeGreaterThanOrEqual(121.5)
      expect(q[3]).toBeLessThanOrEqual(146.8)
      const h = q.slice(4)
      expect(Math.min(...h)).toBeGreaterThan(0)
      const mean =
        r.slice(1).reduce((s, b, j) => s + (b ** 2 - r[j] ** 2) * (h[j + 1] + h[j]) * 0.5, 0) / 169
      err = Math.max(err, Math.abs(mean - height))
    })
    expect(err).toBeLessThan(0.016)
    const edge = frames.map((row) => row.at(-1)!)
    expect(Math.max(...edge) - Math.min(...edge)).toBeLessThanOrEqual(fine.edge + 0.000002)
    if (gap >= 5) expect(fine.edge).toBe(0)
  }
  expect(grid.some((q) => !q.accepted)).toBe(true)
  for (const q of grid) expect(q.accepted).toEqual(q.floor > 0)
})
test("first turning point matches 384 independent adaptive integrations", () => {
  const data = readFileSync(source + "plans/rod-coast.csv", "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1)
  expect(data).toHaveLength(384)
  let max = 0
  for (const row of data) {
    const a = row.split(","),
      [gap, filled, ohm, level, , period, ratio, mass, ...points] = a.map(Number)
    const drive = selected(gap, !!filled, ohm, level, a[4])
    const z = motion(drive, period, ratio, mass)
    ;[z.mark, z.stop, z.peak, z.time].forEach((v, j) => {
      max = Math.max(max, Math.abs(v - points[j]))
    })
    expect(z.time).toBeGreaterThan(options.pulse)
    expect(z.track.at(-1)![0]).toBeGreaterThan(z.time)
  }
  expect(max).toBeLessThan(1e-6)
  expect(() => selected(3, true, 0.01, 4, "r")).toThrow()
  expect(() => motion(options.series[0], 0, 0.6, 1)).toThrow()
  for (const a of options.series.filter((x) => x.mode === "f")) {
    const b = selected(a.gap, a.filled, a.contact, a.level, "r")
    for (const t of [0, 0.25, 0.6, 0.89, 1.2]) expect(torques(a, t) + torques(b, -t)).toBeCloseTo(0, 5)
  }
})

test("a reversal alone does not establish a ferrite difference in a paired run", () => {
  const weak = ".4,-.5,.1,.01,0\n",
    strong = "6,-6,.1,.1,-.1\n"
  const block = weak + strong + strong + weak
  expect(analyze("", 0.2)).toBeNull()
  expect(analyze(block.slice(4), 0.2)).toBeNull()
  expect(analyze(block, 0.2)!.pass).toBe(false)
  expect(analyze(block.repeat(2), 0.2)!.pass).toBe(true)
  expect(analyze(block.repeat(2), 2)!.pass).toBe(false)
  expect(analyze(block.replaceAll("6,-6", "6,6").repeat(2), 0.1)!.sign).toBe(0)
  expect(analyze(block.repeat(2).replace(".1,.1,-.1", "2,.1,-.1"), 0.2)!.clean).toBe(false)
  expect(analyze(weak.repeat(8), 0.1)!.pass).toBe(false)
  expect(analyze(block.repeat(2).replace("6,-6", "6\t−6"), 0.2)!.pass).toBe(true)
})

test("two path-traced 6.50 degree fiducials read in both directions", async () => {
  const [a, b] = await Promise.all(
    [0, 650].map(async (k) => {
      const {
        data,
        info: { width, height },
      } = await sharp(source + "views/rod-eye-" + k + ".webp")
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })
      return { width, height, data: new Uint8ClampedArray(data) }
    }),
  )
  const c: [number, number] = [550, 550],
    start: [number, number] = [550, 822]
  const q = match([a, b], c, start, true)!
  expect(q).toBeTruthy()
  const v = displacement(c, start, q.result, 2)!
  expect(v.stable).toBe(true)
  expect(Math.abs(v.value - 6.5)).toBeLessThan(0.05)
  const r = match([b, a], c, q.result, true)!
  const back = displacement(c, q.result, r.result, 2)!
  expect(Math.abs(back.value + 6.5)).toBeLessThan(0.05)
})

import { example, measure } from "../app/fountain/vessel/caliper"
test("open-vial water gauge uses two readings and excludes impossible inputs", () => {
  const result = measure(example)
  if (typeof result === "string") throw Error(result)
  expect(result.bore).toBeCloseTo(26, 2)
  expect(result.low).toBeCloseTo(25.41647, 4)
  expect(result.high).toBeCloseTo(26.61094, 4)
  expect([result.floor, result.small, result.clearance, result.large]).toEqual([2, 4, 5, 6])
  expect(measure({ ...example, guard: 3 })).toMatchObject({ clearance: 8 })
  expect(measure({ ...example, first: 53.2, last: 69.1 })).toMatchObject({
    bore: expect.closeTo(result.bore, 7),
  })
  for (const change of [
    { lo: 37.5 },
    { last: 3.39 },
    { depth: 76 },
    { depth: 61 },
    { mg: 0 },
    { od: 24 },
    { hi: NaN },
    { base: -2 },
    { guard: Number.POSITIVE_INFINITY },
  ]) {
    expect(typeof measure({ ...example, ...change })).toBe("string")
  }
})
