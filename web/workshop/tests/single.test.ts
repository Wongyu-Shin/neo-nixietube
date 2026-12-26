import { readFileSync } from "node:fs"
import { expect, test } from "vitest"
import { metalHeights, vertex, frames } from "../app/fountain/rock/mesh"
import { labs, loadAt, lengths, variants } from "../app/fountain/single/values"
import { charging, times, volts } from "../app/fountain/single/threshold"
import { initialize, total } from "../app/build/bill"
import screen from "../app/data/single-scan.json"
import highlights from "../app/data/singleLight.json"
import { split, crossing, methods } from "../app/fountain/single/lift"
import lift from "../app/data/singleLift.json"

test("work bound follows every exported end state, branch and crossing", () => {
  const lines = readFileSync("workshop/public/plans/single-lift.csv", "utf-8")
    .trim()
    .split(/\r?\n/)
    .slice(1)
  expect(lines).toHaveLength(96)
  for (const row of lines) {
    const [i, , , , , d, h, ...fields] = row.split(",").map(Number)
    const check = split(i, d, h)
    Object.values(check).forEach((v, k) => expect(v).toBeCloseTo(fields[k], 6))
  }
  for (const [i, row] of lift.cases.entries())
    for (const mode of methods)
      for (const h of [5, 10, 35]) {
        const root = crossing(i, mode, h)
        if (root === null) expect(split(i, 0.5, h).total).toBeGreaterThan(row[mode].peak)
        else expect(split(i, root, h).total).toBeCloseTo(row[mode].peak, 8)
        expect(row[mode].work).toBeGreaterThan(row[mode].end)
      }
  expect(split(0, 2, 10).total).toBeCloseTo(9.1048857, 6)
  expect(() => split(0, 0, 10)).toThrow()
  expect(() => split(1, 1, Number.NaN)).toThrow()
})

test("four sampled surfaces and the open-cup floor in Cycles coordinates", () => {
  const b = readFileSync("workshop/public/plans/single-surface.f32")
  const bytes = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
  const shape = metalHeights(bytes, "single")
  expect(() => metalHeights(bytes, "rock")).toThrow()
  expect(() => shape(384)).toThrow()
  expect(() => shape(-1)).toThrow()
  const r = 11.496
  expect(vertex(r, 0, "single")).toBe(96)
  expect(vertex(0, r, "single")).toBe(24 * 97 + 96)
  for (const [k, lab] of labs.entries()) {
    expect(lab.radius).toBe(k > 1 ? 11.475 : 11.5)
    for (let j = 0; j < frames; j++) {
      const H = shape(k * frames + j)
      expect(H.length).toBe(96 * 97)
      for (let t = 0; t < 24; t += 3) {
        const a = (Math.PI * (t + 0.5)) / 24
        for (const sign of [-1, 1]) {
          const i = vertex(r * Math.cos(a), sign * r * Math.sin(a), "single")
          expect(H[i] - 9).toBeCloseTo(lab.data.exposed[j][t], 5)
        }
      }
    }
  }
})
test("728 candidates, wire resistance and wall motion are not interchanged", () => {
  const pick = screen.top.reduce((a, b) => (a.selected > b.selected ? a : b))
  expect([screen.rows, pick.rows, pick.layers, pick.hz, pick.shift]).toEqual([728, 12, 6, 4500, 10])
  for (const [k, { main: d, variants: rows }] of labs.entries()) {
    expect(d.area).toBeCloseTo(d.mean * d.circumference, 5)
    expect(rows.filter((r) => r.group === "detail")).toHaveLength(7)
    expect(d.mean).toBeCloseTo(Math.max(...rows.filter((r) => r.group === "detail").map((r) => r.mean)), 7)
    expect(d.whole).toBeLessThan(0.001)
    for (const [, r] of variants(k)) expect(r.mean).toBeLessThanOrEqual(r.peak)
    for (const wire of lengths) {
      const a = loadAt(k, wire)
      const b = loadAt(k, wire, false)
      expect(a.name).toEqual(d.material)
      expect(a.hz).toBe(d.speed)
      expect(a.total).toBeLessThanOrEqual(d.power)
      expect(a.maxZ / a.weight).toBeLessThan(0.06)
      expect(Math.abs(a.maxZ / b.maxZ - 1)).toBeLessThan(0.05)
      expect(b.motion).toBe(null)
      if (wire === "peak") {
        expect(a.peakA).toBeLessThanOrEqual(3)
        expect(a.boundV).toBeLessThanOrEqual(12)
        expect(a.motion![1]).toBeLessThan(0.001)
      }
      if (wire === "rings") expect(a.motion![0]).toBeCloseTo(d.mean, 7)
    }
  }
})
test("photometry frame and independently saved contact line align", () => {
  const x = highlights.frames.map((f) => f.x)
  expect(Math.max(...x) - Math.min(...x)).toBeCloseTo(highlights.spans[2], 4)
  for (const [i, r] of highlights.frames.entries()) {
    expect(r.dark).toBe(highlights.control.includes(i) ? 0 : null)
    expect(r.area).toBeGreaterThan(highlights.minArea)
    expect(r.east).toBe(labs[0].data.exposed[i][0])
    expect(r.west).toBe(labs[0].data.exposed[i][23])
  }
})
test("tracking the same electrical moment with and without charge loss", () => {
  expect(volts("공기", 0.01)).toBeCloseTo(305.27, 0)
  for (let k = 0; k < 4; k++) {
    let prev = Infinity
    for (const tau of times) {
      const a = charging(k, tau, 30, "공기", 0.01),
        b = charging(k, tau, 60, "질소", 0.1)
      expect(a.trace).toHaveLength(48)
      expect(a.max).toBeLessThan(prev)
      prev = a.max
      expect(b.max).toBeCloseTo(2 * a.max)
      expect(b.energy).toBeCloseTo(4 * a.energy)
      expect(a.nearby.original).toBeCloseTo(a.main.maxGas)
      expect(a.fine.frame).toBe(a.main.frame)
      expect(Math.abs(a.nearby.delta)).toBeLessThanOrEqual(6)
      expect(a.reached).toBe(a.density <= 30)
      expect(a.checks.length).toBeGreaterThan(0)
      if (tau === 0) {
        expect(a.checks.some((x) => !x.outer)).toBe(true)
        expect(a.checks.some((x) => x.eps === 7)).toBe(true)
      }
    }
  }
  expect(() => charging(0, 0.004, 1, "공기", 0.01)).toThrow()
  expect(() => charging(0, 0, 1, "공기", 0)).toThrow()
  expect(charging(0, 0, 30, "공기", 0.01).max).toBeCloseTo(62.22, 1)
  expect(charging(3, 0, 30, "공기", 0.01).reached).toBe(true)
  expect(charging(3, 0.01, 30, "공기", 0.01).reached).toBe(false)
})
test("one single-channel quote does not include the dry rig or four poles", () => {
  const rows = initialize("single")
  expect(rows.find((x) => x.key === "rod")?.quantity).toBe(1)
  expect(initialize("shell").find((x) => x.key === "rod")?.quantity).toBe(4)
  expect(rows.map((r) => r.key)).toContain("sample16")
  expect(rows.map((r) => r.key)).not.toContain("soleParts")
  expect(rows.map((r) => r.key)).not.toContain("sample")
  expect(total(rows, {})).toMatchObject({ cost: 108402, ship: 31500, known: 139902 })
  expect(total(rows, {}).unknown).toHaveLength(6)
})
