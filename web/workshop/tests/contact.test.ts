import { readFileSync } from "node:fs"
import { test, expect } from "vitest"
import data from "../app/data/contactBench.json"
import evidence from "../app/data/contactEvidence.json"
import {
  row,
  inverse,
  readCharges,
  criterion,
  initial,
  uniformRelease,
} from "../app/fountain/contact/field"
import { parse, integrate, nominal, analyze } from "../app/fountain/contact/recover"
const demo = readFileSync("workshop/public/plans/contact-demo.csv", "utf8")
test("recover independent charge of metal and glass for every instrumented cell", () => {
  expect(data.cases).toHaveLength(225)
  for (const s of data.cases)
    for (const w of [s.ring, s.two]) {
      const { glass, metal } = inverse(w, ...readCharges(w, -120, 90))
      expect(glass).toBeCloseTo(-120, 6)
      expect(metal).toBeCloseTo(90, 6)
    }
})
test("instrumentation changes the field and breakdown screen", () => {
  const s = row(initial)
  expect(s.bare.volt).toBeGreaterThan(s.freeRing.volt)
  expect(s.freeRing.volt).toBeGreaterThan(s.ring.volt)
  expect(s.ring.volt).toBeGreaterThan(s.two.volt)
  expect(criterion(s.bare, 0.01)!.sigma).toBeCloseTo(5.96571, 4)
  expect(criterion(s.bare, 0.1)!.sigma).toBeLessThan(criterion(s.bare, 0.01)!.sigma)
  expect(criterion({ volt: 5, energy: 5 }, 0.05)).toBeNull()
  expect(uniformRelease(0, 3, 3)).toBeCloseTo(Math.exp(-1))
  expect(uniformRelease(10, 1, 10)).toBeCloseTo((1 - Math.exp(-1)) * Math.exp(-0.1))
  expect(uniformRelease(0.2, 0, 1e14)).toBeCloseTo(1, 10)
})
test("source data are observations, not a speed cutoff", () => {
  expect(evidence.speed.filter(([x, ok]) => x > 0.1 && ok)).toHaveLength(3)
  expect(evidence.lines.filter((x) => x[0] === 70).map((x) => x[5])).toEqual([105, 0, 105, 0])
})
test("recover Python analytic current, cancelling nuisance peaks, offsets and RC decay", () => {
  const out = analyze(parse(demo), nominal)
  expect(out.demo).toBe(true)
  expect(out.valid && out.result?.clear && out.result.matched).toBe(true)
  const r = out.result!
  expect(r.density).toBeCloseTo(6, 1)
  expect(r.measured[2].density).toBeCloseTo(6.3, 1)
  expect(out.trials.find((x) => x.name === "sample1")!.top.stored).toBeLessThan(r.measured[0].a / 2)
  expect(analyze(parse(demo), { ...nominal, r: [6, 6] }).valid).toBe(false)
  expect(analyze(parse(demo), { ...nominal, lsb: 5 }).result?.clear).toBe(false)
  expect(analyze(parse(demo.replaceAll("demo.", "")), nominal).demo).toBe(false)
})
test("neither clipping, truncated traces nor test mixing should masquerade as success", () => {
  expect(() => parse(demo.replace("demo.top+", "top+"))).toThrow(/섞/)
  expect(() => parse(demo.replace(",-10.0,", ",1,"))).toThrow(/증가/)
  expect(() => parse(demo.replace(",-10.0,", ",,"))).toThrow(/숫자/)
  expect(() => analyze(parse(demo), { ...nominal, clip: 20 })).toThrow(/한계/)
  const partial = parse(demo)
  partial.traces.delete("top-")
  expect(() => analyze(partial, nominal)).toThrow(/교정/)
  const short = parse(demo)
  short.traces.get("sample1")!.pop()
  expect(() => analyze(short, nominal)).toThrow(/종료/)
  const sparse = parse(demo)
  sparse.traces.get("blank1")!.splice(116, 5)
  expect(() => analyze(sparse, nominal)).toThrow(/간격/)
  const input = parse(demo)
  for (const k of input.traces.keys())
    if (!k.startsWith("top") && !k.startsWith("bottom")) input.traces.delete(k)
  expect(analyze(input, nominal).result).toBeNull()
})
test("an isolated conductor-only signal is rejected even if it appears on both channels", () => {
  const x = parse(demo)
  const ref = row(initial).ring
  for (const [id, trace] of x.traces) {
    if (!id.startsWith("sample")) continue
    for (const p of trace) {
      const a = p[0] <= 0 ? 0 : 6
      p[1] = a * ref.mt
      p[2] = a * ref.mb
    }
  }
  const result = analyze(x, nominal).result!
  expect(result.clear).toBe(false)
  expect(result.matched).toBe(false)
  expect(Math.abs(result.density)).toBeLessThan(0.1)
})
test("the meter integral accounts for a non-zero starting value", () => {
  const p = parse(demo).traces.get("top+")!
  const offset = integrate(
    p.map(([t, a, b]) => [t, a + 8, b + 4]),
    nominal,
  )
  expect(offset.top.total).toBeCloseTo(integrate(p, nominal).top.total, 6)
})
