import { test, expect } from "vitest"
import { readFileSync } from "node:fs"
import { initialize, total } from "../app/build/bill"
import { height, regular, samples, readCoin, compare } from "../app/fountain/coin/survey"
import { analyse } from "../app/fountain/probe/estimate"
import field from "../app/data/coin.json"
import cases from "../app/data/coinTrials.json"
const record = (key: string) => readFileSync("workshop/public/plans/coin-" + key + ".txt", "ascii")
const a = record("two")

test("the browser reproduces every published trace, including the two-component counterexample", () => {
  for (const [id] of samples) {
    const r = readCoin(record(id))
    const c = cases.examples[id]
    expect(r.rows).toHaveLength(5)
    expect(r.valid).toBe(true)
    expect(r.delta).toBeCloseTo(c.delta[1], 4)
    expect(r.change).toBeCloseTo(c.change[1], 3)
    expect(r.signal).toBe(!!c.signal)
    expect(r.separated).toBe(!!c.separated)
  }
  expect(readCoin(a).signal).toBe(true)
  expect(readCoin(record("fixed")).issues.join("")).toContain("멀리")
  expect(readCoin(record("empty")).close).toBe(false)
  expect(readCoin(record("capacity"))).toMatchObject({ signal: false, separated: true })
  expect(readCoin(record("both")).signal).toBe(true)
  const { two, capacity, both } = cases.summary
  expect(two.signal).toBeGreaterThan(0.9 * cases.count)
  expect(capacity.signal).toBeLessThan(capacity.separated)
  expect(both.signal).toBeGreaterThan(capacity.signal)
})

test("a pair of coils cannot be used in place of the coin protocol", () => {
  const first = a.indexOf("COIN1,R")
  expect(() => readCoin(a.slice(first) + a.slice(0, first))).toThrow(/순서/)
  expect(() => readCoin(a.slice(0, first))).toThrow(/필요/)
  expect(() => readCoin(a.replace("COIN1,Q", "RING1,Q"))).toThrow()
  expect(() => readCoin(a.replace("COIN1,Q", "COIN1,B"))).toThrow()
  expect(() => readCoin(a.replace("COIN1,Q", "STOP\nCOIN1,Q"))).toThrow()
  expect(() => analyse(a)).toThrow()
  const fake = readCoin(a.replace(/^COIN1,Q,\d{3}/, "COIN1,Q,490"))
  expect(fake.signal).toBe(false)
  expect(fake.issues.join("")).toContain("기준")
})

test("cost excludes recovered pieces without buying an extra coil, motor or bottle", () => {
  const items = initialize("coin")
  expect(items.map((v) => v.key)).toEqual(initialize("probe").map((v) => v.key))
  expect(total(items, {}).known).toBe(33746)
  expect(total(items, {}).unknown).toHaveLength(4)
  const nominal = height(regular)!
  expect(nominal.top).toBeCloseTo(17.2)
  expect(nominal.post).toBeCloseTo(16.2)
  expect(nominal.high).toBeCloseTo(46.2)
  expect(nominal.clearance).toBeCloseTo(7.6)
  expect(height({ ...regular, bundle: 0 })).toBeNull()
  expect(height({ ...regular, cap: NaN })).toBeNull()
  expect(height({ ...regular, board: 9 })!.blocked).toBe(true)
  expect(height({ ...regular, bundle: 7.3, board: 1.7 })!.post).toBeCloseTo(16.2)
})

test("separate heating in the target from the change at the coil terminals", () => {
  for (const gap of field.gaps) {
    const all = Array.from({ length: 7 }, (_, count) => compare(count, gap))
    const base = all[0]
    for (const q of all) {
      expect(q.shift).toBeGreaterThan(0)
      expect(q.force).toBeGreaterThan(0)
      expect(q.induct).toBeLessThan(0)
      expect(q.copper35 + q.warm35 - q.real35).toBeCloseTo(base.copper35 + base.warm35 - base.real35, 6)
    }
  }
  const near = compare(2, 9.6),
    other = compare(2, 39.6),
    pool = compare(0, 9.6)
  expect(near.shift / pool.shift).toBeCloseTo(1.007, 3)
  expect(near.force / pool.force).toBeCloseTo(0.519, 3)
  expect(near.warm35).toBeGreaterThan(near.real35)
  expect(near.shift / other.shift).toBeGreaterThan(100)
  expect(() => compare(7, 9.6)).toThrow()
  expect(() => compare(2, 1.6)).toThrow()
})
