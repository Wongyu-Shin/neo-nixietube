import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import sharp from "sharp"
import { pulse, initial, field, packs, frameMs, endMs } from "../app/fountain/swing/circuit"
import { detect, compare, verdict } from "../app/fountain/swing/read"

const root = "workshop/public/"

test("interpolated coupling is reciprocal and energy stays positive", () => {
  for (const { drive, ring, values } of packs) {
    for (const d of [4.1, 5.57, 6, 7.937, 8, 12, 23.85]) {
      const { M, D } = field(values, d)
      expect(M).toBeGreaterThan(0)
      expect(D).toBeLessThan(0)
      expect(M * M).toBeLessThan(drive.L * ring.L)
      expect(D).toBeCloseTo((field(values, d + 0.00001).M - field(values, d - 0.00001).M) / 0.00002, 6)
    }
    expect(() => field(values, 3.9)).toThrow()
    expect(() => field(values, 24.1)).toThrow()
  }
})

test("switch-resolved integration matches 30 clamped-cycle reference trajectories", () => {
  const rows = readFileSync(root + "plans/swing-check.csv", "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1)
  expect(rows).toHaveLength(30)
  expect(frameMs).toBeCloseTo(200.015625, 6)
  expect(endMs).toBeCloseTo(249.9, 6)
  for (const row of rows) {
    const [scale, gap, contact, , , , , , reference] = row.split(",").map(Number)
    const q = pulse({ ...initial, scale, gap, contact })
    expect(Math.abs(q.x - reference)).toBeLessThan(0.00048)
    expect(Math.abs(q.residual)).toBeLessThan(0.000005)
    expect(q.rebound).toBeGreaterThan(Math.abs(q.stopPosition))
    expect(q.rebound).toBeGreaterThan(q.x)
    expect(q.history.at(-1)).toEqual([frameMs, q.x, q.v])
  }
})

test("opening the hanging circuit removes the force, not the primary drive", () => {
  const q = pulse({ ...initial, open: true })
  expect(q.current).toBeGreaterThan(0)
  expect([q.secondary, q.average, q.x, q.rebound]).toEqual([0, 0, 0, 0])
  for (const packing of [0, 1, 2]) {
    const s = { ...initial, packing }
    const regular = pulse(s),
      fine = pulse(s, 16)
    expect(Math.abs(regular.x - fine.x)).toBeLessThan(0.000005)
    expect(Math.abs(regular.rebound - fine.rebound)).toBeLessThan(0.00001)
    expect(pulse({ ...s, contact: 0.1 }).x).toBeLessThan(regular.x)
  }
  expect(pulse(initial).clearance).toBeCloseTo(0.185, 3)
  expect(pulse({ ...initial, period: 1.2, remain: 1, grams: 3.6, contact: 0 }).clearance).toBeLessThan(0)
})

async function picture(name: string, width: number) {
  const { data, info } = await sharp(root + "views/swing-" + name + ".webp")
    .resize({ width })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return detect({ ...info, data: new Uint8ClampedArray(data) })
}
test("locate the three paper bars in both exported Cycles scenes", async () => {
  for (const [before, after, shift] of [
    ["side-0", "side-384", 0.384],
    ["mirror-0", "mirror--384", -0.384],
  ] as const) {
    const a = await picture(before, 1700)
    const b = await picture(after, 1700)
    expect(a).toBeTruthy()
    expect(b).toBeTruthy()
    const r = compare(a!, b!, 0.5)
    expect(r.stable).toBe(true)
    expect(Math.abs(r.delta - shift)).toBeLessThan(0.004)
    expect(Math.abs(r.delta - shift)).toBeLessThan(r.uncertainty)
    expect(r.uncertainty).toBeLessThan(0.08)
    expect(compare(a!, { ...b!, span: b!.span * 1.02 }, 0.5).stable).toBe(false)
    expect(compare(a!, { ...b!, scatter: 0.06 }, 0.5).stable).toBe(false)
  }
  expect(await picture("rig", 1000)).toBeNull()
  expect(await picture("side-0", 420)).toBeNull()
})

test("block comparison requires two signs, three repeats and a positive error bound", () => {
  const trial = ".38 .01 -.35 -.01 .02\n"
  expect(verdict(trial, 0.1)?.ok).toBe(false)
  expect(verdict(trial.repeat(3), 0.1)?.ok).toBe(true)
  expect(verdict(trial.repeat(3), 0.2)?.ok).toBe(false)
  for (const q of [".38 .01 .35 -.01 .02", ".38 .01 -.35 -.01 -.31", ".38 .01 -.11 -.01 .02"]) {
    expect(verdict(trial.repeat(3) + q, 0.1)?.ok).toBe(false)
  }
  for (const q of ["", "1,2,3,4", "1,,2,3,4", "1 2 NaN 3 4", "1,2,3,4,5", "1 2 3 4 NaN"])
    expect(verdict(q, 0.01)).toBeNull()
  expect(verdict(trial, 0)).toBeNull()
  expect(verdict(trial, NaN)).toBeNull()
})
