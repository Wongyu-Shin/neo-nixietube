import { readFileSync } from "node:fs"
import { test, expect } from "vitest"
import { adjust, regular, readPair, gaps, files } from "../app/fountain/probe/bench"
import { analyse, compare, contrast, fit, judge, matched, readBlocks } from "../app/fountain/probe/estimate"
import { initialize, total } from "../app/build/bill"
import plan from "../app/data/probe-link.json"
import tests from "../app/data/dryTest.json"

const examples = files.map((f) => readFileSync("workshop/public/plans/" + f, "ascii"))
const normal = examples.map(analyse)

test("four independently generated signal packets survive the entire reader", () => {
  expect(judge(normal)).toBe(matched)
  expect(judge(normal.slice(0, 3))).not.toBe(matched)
  expect(judge([...normal.slice(0, 3), normal[0]])).not.toBe(matched)
  expect(compare(normal.slice(0, 3).reverse())).not.toBe(matched)
  const [a, , b, c] = normal
  expect(a.diff).toBeGreaterThan(0.025)
  expect(b.diff).toBeLessThan(-0.025)
  expect(Math.abs(c.right)).toBeLessThan(0.012)
  a.results.forEach(({ corr }, j) =>
    expect(Math.abs(corr.f * 1000 - plan.plan[j].distributed.hz)).toBeLessThan(120),
  )
  const { standard, single, copper, lead, mimic, still } = tests.summary
  expect(standard.matched).toBe(tests.sets)
  expect(still.matched + lead.matched).toBe(0)
  expect(mimic.matched).toBeGreaterThan(0)
  expect(lead.prior).toBeGreaterThan(0)
  expect(copper.matched).toBeGreaterThan(single.matched)
})

test("do not interpolate a missing block, broken sample, early stop, or foreign label", () => {
  const a = examples[0]
  expect(readBlocks("READY\r\n" + a.replaceAll("\n", "\r\n"))).toHaveLength(4)
  for (const err of [
    "",
    "STOP",
    a + a,
    a.replace("END,B", "END,C"),
    a.replace("RING1,C", "COIN1,Q"),
    a.replace(/,A,\d{3}/, ",A,409"),
    a.replace(/\n0,\d+,\d+/, "\n0,409,1035"),
    a.replace(/\n25,.+\n/, "\n"),
    a.slice(0, a.indexOf("RING1,D")),
  ]) {
    expect(() => readBlocks(err)).toThrow()
  }
  const reversed = a.replaceAll(",C", ",Z").replaceAll(",D", ",C").replaceAll(",Z", ",D")
  expect(analyse(reversed).issues.join("")).toContain("방향")
  expect(() => fit(Array(192).fill(507))).toThrow()
  expect(() => fit([11, 12, 13])).toThrow()
  expect(() => contrast(0, 10)).toThrow()
})

test("recover a damped sine despite phase, bias and linear drift", () => {
  const f = 34.731,
    rate = 0.0178
  const z = fit(
    Array.from(
      { length: 192 },
      (_, i) => 504 + 0.017 * i + 14.2 * Math.exp(-rate * i) * Math.cos(0.002 * Math.PI * f * i + 2.7),
    ),
  )
  expect(z.f).toBeCloseTo(f, 3)
  expect(z.a).toBeCloseTo(rate, 5)
  expect(z.tilt).toBeCloseTo(0.017, 4)
  expect(z.noise).toBeLessThan(0.001)
})

test("gaps refer to the copper envelopes, not to the caps or sheets", () => {
  const d = adjust(regular)!
  expect(d.foot).toBeCloseTo(15.2)
  expect(d.gap).toBeCloseTo(9.6)
  expect(d.room).toBeCloseTo(6.6)
  expect(adjust({ ...regular, board: 8 })?.blocked).toBe(true)
  expect(adjust({ ...regular, top: NaN })).toBeNull()
  expect(adjust({ ...regular, upper: 7, base: 1.2 })?.height).toBeCloseTo(d.height)
  for (const h of gaps)
    for (const x of [-10, 0, 6]) {
      const { right } = readPair(x, h),
        { left } = readPair(-x, h)
      expect(right.M).toBeCloseTo(left.M, 8)
      expect(contrast(right.plus, right.minus)).toBeCloseTo(right.ratio, 8)
    }
  expect(() => readPair(11, 9.6)).toThrow()
  expect(() => readPair(0, 9.7)).toThrow()
  const bill = total(initialize("probe"), {})
  expect(bill.known).toBe(33746)
  expect(bill.unknown).toHaveLength(4)
})
