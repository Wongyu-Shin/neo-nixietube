import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import sharp from "sharp"
import { align, coupon, locate } from "../app/scan"
import { project } from "../app/rays"
import { fixture, motion, pattern } from "../app/nixie/bend/fold"
import * as rim from "../app/nixie/gas/rim"
import { initialize, total, valueOf } from "../app/build/bill"
import { bits, draw, hex, order, patterns, scan, sketch } from "../app/matrix/scan"
import wire from "../app/data/wire.json"
import bank from "../app/data/bank.json"
import {
  compareBlocks,
  parseBlocks,
  torque,
  displacement,
  travel,
  requiredRadius,
} from "../app/fountain/physics"
import { match } from "../app/fountain/test/match"
import { inventory, ignition, cases, gasVolumes } from "../app/fountain/charge"
import { areaBudget, decay } from "../app/fountain/waves/frequency"
import { sample } from "../app/fountain/optics/sample"

const publicDir = "workshop/public/"
const plan = (id: string) => readFileSync(publicDir + "plans/" + id, "utf-8").replace(/\r/g, "")
async function photo(name: string) {
  const {
    info: { width, height },
    data,
  } = await sharp(publicDir + "views/" + name)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { width, height, data: new Uint8ClampedArray(data) }
}
test("1,536 samples per numeral agree with independently traced C++ rays", () => {
  const rows = plan("bank-views.csv").trim().split("\n").slice(1)
  expect(rows).toHaveLength(3675)
  for (const i of [0, 612, 1224, 1225, 1837, 2111, 2450, 3213, 3674]) {
    const [pitch, yaw, tilt, ...visible] = rows[i].split(",").map(Number)
    expect(visible).toHaveLength(10)
    for (const [digit, v] of visible.entries()) {
      expect(project(wire.rows, bank.order, digit, pitch, yaw, tilt).clear).toBeCloseTo(v, 5)
    }
  }
  expect(project(wire.rows, [8, 9, 6], 6, 1.5, 11.5, -4.5).clear).toBeCloseTo(0.83724, 5)
})
test("springback changes tool travel and preserves the released wire length", () => {
  for (const delta of [0, 3, 8]) {
    for (const d of bank.order) {
      const g = fixture(d, delta)
      const svg = pattern(d, delta)
      expect(svg).toContain("210mm")
      expect(svg).not.toContain("NaN")
      expect(g.ops.at(-1)!.through).toBeLessThan(g.length)
      for (const [step, bend] of g.ops.entries()) {
        const v = motion(g, step, 100)
        expect(((Math.abs(v.angle) * Math.PI) / 180) * 1.7).toBeCloseTo(bend.through - bend.at, 4)
      }
    }
  }
  expect(fixture(6, 0).length).toBeCloseTo(247.6, 1)
})
test("camera recovers the test bend and distinguishes pose from a local kink", async () => {
  const frame = async (s: string) => locate(await photo("scan-" + s + ".webp"))
  for (const d of [0, 4, 8]) expect(coupon(await frame("coupon-" + (d + 10))).open).toBeCloseTo(d, 0)
  for (const d of bank.order)
    expect(align(await frame("zero-" + d), wire.rows[d].points).p95).toBeLessThan(0.23)
  const moved = align(await frame("shift-5"), wire.rows[5].points)
  expect(moved.pose.dx).toBeCloseTo(0.63, 1)
  expect(moved.p95).toBeLessThan(0.23)
  expect(align(await frame("bent-4"), wire.rows[4].points).p95).toBeGreaterThan(0.32)
}, 20000)
test("the limiting digit and the assumed secondary yield both affect the comparison", () => {
  const all = rim.scan(6, bank.order, false)
  expect(rim.thresholds(all, 0.2)).toEqual([190, 180])
  expect(rim.thresholds(all, 0.18)).toEqual([190, 190])
  expect(all[0].V).toBe(24)
  expect(Math.max(...all[0].pair.map((q) => q.rho))).toBeLessThan(1)
  const rows = rim.test(6)
  expect(Math.min(...rows.map((r) => rim.low(r[2])))).toBeCloseTo(4.823, 3)
  expect(rim.test(12).some((r) => rim.low(r[2]) < rim.low(r[0]))).toBe(true)
})
test("exported LED sketch and the 64 single-dot states", () => {
  expect(sketch(patterns["한"]).trim()).toEqual(plan("NeoPixels.ino").trim())
  for (let i = 0; i < 64; i++) {
    const mask = Array.from({ length: 64 }, (_, j) => i === j)
    expect(draw(hex(order(mask, 0, false)))).toEqual(mask)
    for (let j = 0; j < 4; j++) {
      const changed = bits(order(mask, j, true))
      expect(bits(order(changed, j, true))).toEqual(mask)
    }
    const cells = scan(mask, i >> 3, 1 / 3, 90)
    expect(cells[i]).toBe(90)
    expect(Math.max(...cells.map((v, j) => (j === i ? 0 : Math.abs(v))))).toBeCloseTo(30)
  }
  expect(draw("0xFe")).toBeNull()
})
test("open circuit, sign reversal, common drift and resolution floor", () => {
  expect(torque(0, "f").nm).toBeCloseTo(0.17085, 5)
  expect(torque(0, "r").nm).toBeCloseTo(-torque(0, "f").nm)
  expect(torque(16, "열린 고리").nm).toBe(0)
  expect(parseBlocks("1,2,3")).toBeNull()
  const valid = parseBlocks("10 -10 -10 10 0 0 0 0\n".repeat(3))!
  expect(compareBlocks(valid, 1).clear).toBe(true)
  expect(compareBlocks(valid, 4).clear).toBe(false)
  expect(compareBlocks(valid, 1, 12).clear).toBe(false)
  expect(
    compareBlocks(
      valid.map((row) => row.map((v, i) => (i < 4 ? v + 11 : v))),
      1,
    ).clear,
  ).toBe(false)
  expect(displacement([5, 5], [6, 6], [9, 9], 1)).toBeNull()
})
test("rotation tracker measures the ten-degree render without using its label", async () => {
  const a = await photo("rig-measure-0.webp"),
    b = await photo("rig-measure-10.webp")
  const c: [number, number] = [550, 550],
    p: [number, number] = [550, 726]
  const hit = match([a, b], c, p)!
  expect(hit.angle).toBeCloseTo(10, 1)
  expect(displacement(c, p, hit.result, 2)?.uncertainty).toBeCloseTo(2.6, 1)
  expect(match([a, b], c, c)).toBeNull()
})
test("dark subtraction, wrong order, scale and brightness centroid in mm", async () => {
  const [d, a, b] = await Promise.all([0, 1, 2].map((i) => photo("read-" + i + ".png")))
  const read = (image: typeof d) => sample(d, image, [72, 36], [172, 636], 0.003)
  expect(read(a).center).toBeCloseTo(54.95, 1)
  expect(read(b).center).toBeCloseTo(8.47, 1)
  expect(read(d).error).toBeTruthy()
  expect(sample(a, d, [72, 36], [172, 636], 0.003).error).toBeTruthy()
  expect(sample(d, b, [72, 36], [172, 136], 0.003).error).toBeTruthy()
  a.data.fill(255)
  expect(read(a).clip).toBe(100)
})
test("shortening the gas space changes oxygen inventory but not differential pressure", () => {
  const a = inventory(4, 209500, 30)
  const b = inventory(4, 209500, 30, 0.5, gasVolumes["짧은 원통"])
  expect(b.volume).toBeCloseTo((Math.PI * 9 ** 2 * 29) / 1000, 6)
  expect(b.oxide / a.oxide).toBeCloseTo(b.volume / a.volume, 10)
  expect(b.dP).toBe(a.dP)
  expect(b.load).toBe(a.load)
  expect(b.allowed).toBe(a.allowed)
  expect(b.partial).toBe(a.partial)
})
test("pressure load, gas composition, charge floor and energy units", () => {
  const a = inventory(4, 209500, 30),
    b = inventory(4, 1, 30)
  expect(a.dP).toBeCloseTo(100.79, 2)
  expect(a.oxide / b.oxide).toBeCloseTo(209500)
  expect(a.oxide).toBeCloseTo(58.04, 2)
  expect(ignition(cases[1], 16, 20, "N2", 0.01).state).toBe("floor")
  const u = ignition(cases[1], 16, 30, "N2", 0.01)
  expect(u.best.known).toBeCloseTo(5.671, 3)
  expect(u.uJ).toBeCloseTo(0.324, 3)
  expect(u.meanLight).toBeCloseTo(24.6, 1)
})
test("surface resonance cannot pay the full stroke cost in the reference case", () => {
  const r = areaBudget(1.2, 0, 1)
  expect(r.energy).toBeCloseTo(9.51, 2)
  expect(r.upper).toBeCloseTo(2.35, 2)
  expect(r.pass).toBe(false)
  expect(decay(1, 0.5, 60, 10, 120)?.hz).toBe(20)
  expect(decay(1, 1, 60, 10, 120)).toBeUndefined()
})
test("unknown costs remain visible and shared delivery is charged only once", () => {
  const costs = {
    pair: 13880,
    twin: 14396,
    cards: 13817,
    paper: 20001,
    led: 11200,
    optics: 8301,
    bench: 35100,
    alloy: 3028310,
    quote: 209230,
    small: 209230,
  }
  for (const [id, amount] of Object.entries(costs)) {
    const bill = total(initialize(id), {})
    expect(bill.known).toBe(amount)
    expect(bill.unknown.length).toBeGreaterThan(0)
  }
  const parts = initialize("bench").filter((x) => x.group === "device")
  expect(total(parts, {}).ship).toBe(2700)
  const ic = parts.find((x) => x.key === "ic")!
  expect(total(parts, { ic: { ...valueOf(ic), qty: 6 } }).ship).toBe(0)
})

test("moving loop, both directions and each height match the independent ODE calculation", () => {
  const rows = readFileSync("workshop/public/plans/loop-height.csv", "utf8").trim().split(/\r?\n/).slice(1)
  expect(rows).toHaveLength(48)
  for (const line of rows) {
    const [lift, center, amps, T, remaining, , start, fwd, rev] = line.split(",").map(Number)
    expect(center).toBeCloseTo(12.1 + lift)
    expect(torque(0, "f", amps, 0.01, lift / 4).nm).toBeCloseTo(start, 6)
    expect(travel(0, "f", amps, 0.01, lift / 4, T, remaining)).toBeCloseTo(fwd, 4)
    expect(travel(0, "r", amps, 0.01, lift / 4, T, remaining)).toBeCloseTo(rev, 4)
    const r = requiredRadius(fwd, 2)!
    expect(3 * displacement([0, 0], [r, 0], [r, 0], 2)!.uncertainty).toBeLessThan(Math.abs(fwd))
    expect(3 * displacement([0, 0], [r - 1, 0], [r - 1, 0], 2)!.uncertainty).toBeGreaterThanOrEqual(
      Math.abs(fwd),
    )
  }
  expect(travel(0, "열린 고리", 0.32, 0.01, 0, 1, 0.5)).toBe(0)
  expect(requiredRadius(0, 2)).toBeNull()
})
