import { test, expect } from "vitest"
import trials from "../app/data/pailCircuit.json"
import { initialize, total } from "../app/build/bill"
import { reduce, example, observation, blank, record } from "../app/fountain/contact/pail/measure"

test("four times remove linear drift including at the intermediate read", () => {
  const a = observation([11, -46, -43, 23])
  expect(a).toEqual({ signal: 60, drift: 12, shift: 0 })
})
test("SPICE polarity, gain and reference measurements agree for both signs", () => {
  expect(trials.length).toBe(16)
  for (const trial of trials) {
    for (const inverse of [false, true]) {
      const v = reduce(example(trial, inverse))
      expect(v.charge).toBeCloseTo(inverse ? trial.reverse : trial.read, 2)
      expect(v.k).toBeCloseTo(trial.gain, 4)
    }
  }
  const v = reduce(example(trials[0]))
  expect(v.charge).toBeCloseTo(99.94, 2)
  expect(v.warnings).toHaveLength(0)
})
test("a symmetric calibration can hide losses before the last read", () => {
  const v = reduce(example(trials.find((t) => t.key === "both_10G")!))
  expect(Math.abs(v.k - 1)).toBeLessThan(0.001)
  expect(v.charge).toBeCloseTo(93, 1)
  expect(v.warnings.some((t) => t.includes("머무는"))).toBe(true)
  const leaky = reduce(example(trials.find((t) => t.key === "board_1G")!))
  expect(leaky.warnings.some((t) => t.includes("교정 감도"))).toBe(true)
})
test("the calibration capacitance has to be measured", () => {
  const x = example(trials.find((t) => t.key === "small_ck")!)
  expect(reduce(x).charge).toBeGreaterThan(105)
  x.settings[0] = "0.95"
  expect(reduce(x).charge).toBeCloseTo(99.94, 2)
})
test("before and after controls are subtracted before applying gain", () => {
  const x = example(trials[0])
  x.rows[2] = ["0", "-5", "-5", "0"]
  x.rows[3] = ["0", "-14", "-14", "0"]
  x.rows[4] = ["0", "7", "7", "0"]
  x.rows[5] = ["0", "-80", "-80", "0"]
  const a = reduce(x)
  expect(a.charge).toBeCloseTo(78, 2)
  expect(a.limit).toBeCloseTo(18, 2)
  x.rows[5] = ["0", "0", "0", "0"]
  expect(reduce(x).warnings.join(" ")).toContain("대조 변화")
  expect(record(x, "manual")).toContain("net_pC")
})
test("never treat a missing number, overload or reversed calibrator as an observation", () => {
  expect(() => reduce(blank())).toThrow(/십진수/)
  const x = example(trials[0])
  x.settings[2] = "95"
  expect(() => reduce(x)).toThrow(/음의/)
  x.settings[2] = "-95"
  x.rows[2][1] = "199.92"
  expect(() => reduce(x)).toThrow(/한계/)
  x.rows[2][1] = "-"
  expect(() => reduce(x)).toThrow(/십진수/)
  x.rows[2][1] = "=2"
  expect(() => record(x, "manual")).toThrow()
  x.rows[2][1] = "0"
  x.rows[1] = x.rows[0]
  expect(() => reduce(x)).toThrow(/부호/)
})
test("Korean basket includes five packs, one shipment and two films per channel", () => {
  const p = initialize("pail")
  expect(p.find((x) => x.key === "signalCap")!.quantity).toBe(2)
  const v = total(p, {})
  expect([v.ship, v.known, v.unknown.length]).toEqual([2700, 8802, 3])
  expect(total(initialize("pailGlass"), {}).known).toBe(22002)
  const lab = initialize("egain")
  const estimate = total(lab, {})
  expect(estimate.known).toBe(246976)
  expect(estimate.unknown).toContain("시험실용 갈륨·인듐")
  expect(total(lab, { egain: { own: true, qty: 1, price: 224974, fee: "" } }).known).toBe(22002)
  expect(initialize("contact").some((a) => a.key === "egain")).toBe(false)
  expect(total(initialize("signal"), {}).known).toBe(5428)
  expect(total(initialize("contact"), {}).known).toBe(86628)
})
