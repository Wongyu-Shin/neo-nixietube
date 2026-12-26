import { test, expect } from "vitest"
import { total, initialize } from "../app/build/bill"
import { baseArea } from "../app/fountain/convection"
import { cups } from "../app/fountain/bottle/catalog"
import { blank, demo, inspect, offset, press } from "../app/fountain/bottle/fitting"
import { ingress, storage } from "../app/fountain/bottle/permeation"

test("a nominal 27 mm hole accepts the small envelopes but blocks the 30 mm sheet", () => {
  expect(press(0, 0)).toMatchObject({ radial: -1.5, blocked: true, lift: 100.1, inside: false })
  expect(press(1, 0)).toMatchObject({ radial: 0.5, lift: 0, inside: true })
  expect(press(2, 75)).toMatchObject({ radial: 2.5, inside: false })
  expect(press(2, 52)).toMatchObject({ inside: true })
  expect(press(0, 103)).toMatchObject({ blocked: false, lift: 103 })
  expect(() => press(3, 5)).toThrow()
  expect(() => press(0, NaN)).toThrow()
  expect(() => press(1, -1)).toThrow()
  cups.forEach((c, i) => {
    expect(press(i, 0).strip / Math.PI + 0.1).toBeCloseTo(c.width, 9)
    const d = offset("tube" + c.width, c.width, 17)!
    expect(d[1]).toBe(17)
    const opposite = offset("tube26", c.width, 0)!
    expect(d[0] + opposite[0]).toBeCloseTo(0, 9)
    expect(d[2] + opposite[2]).toBeCloseTo(0, 9)
  })
  expect(offset("aperture", 30, 35)).toBeUndefined()
})
test("clearance includes the return tool, overhead, both floors and the seat", () => {
  const small = demo(1)
  expect(inspect(blank, 0.5, 3)).toMatchObject({ status: "치수 미확인", gap: null })
  const measured = inspect(small, 0.5, 3)
  expect(measured).toMatchObject({
    status: "여유 부족",
    side: 0.5,
    takeout: expect.closeTo(0.3, 5),
    gap: 9,
  })
  expect(inspect(small, 0.3, 3)).toMatchObject({ status: "치수상 후보" })
  expect(inspect({ ...small, seat: "" }, 0.3, 3)).toMatchObject({ status: "치수 미확인", gap: null })
  expect(inspect(demo(0), 0.1, 2)).toMatchObject({ status: "여유 부족" })
  expect(inspect(demo(2), 0.5, 3)).toMatchObject({ status: "치수상 후보" })
  expect(inspect({ ...small, room: "60" }, 0.1, 1)).toMatchObject({ status: "여유 부족" })
  expect(inspect({ ...small, path: "26.4" }, 0, 0)).toMatchObject({ status: "여유 부족" })
  expect(inspect({ ...small, recovery: "24" }, 0.5, 3)).toContain("회수")
  for (const mark of ["–", "∞", "1e9", "0x20", "0", "-1", " 2.2m"])
    expect(typeof inspect({ ...small, inner: mark }, 0.5, 3)).toBe("string")
  expect(inspect({ ...small, stock: "15" }, 0.5, 3, 15)).toContain("목 안지름")
  expect(typeof inspect({ ...small, room: "96.5" }, 0.5, 3)).toBe("string")
  expect(typeof inspect({ ...small, path: "56" }, 0.5, 3)).toBe("string")
  expect(typeof inspect({ ...small, room: "98" }, 0.5, 3)).toBe("string")
  expect(inspect({ ...small, seat: "0" }, 0.3, 3)).toMatchObject({ gap: 8.5 })
})
test("compare alternative vessels singly, include only one shipping charge per seller and flag the unquoted closure", () => {
  const base = total(initialize("rod"), {}),
    lab = total(initialize("lab"), {}),
    shell = initialize("shell")
  expect(base.known).toBe(69428)
  expect(lab.known).toBe(443788)
  expect(total(initialize("vials"), {}).known).toBe(4880)
  expect(shell.some((a) => a.key === "outer")).toBe(false)
  expect(shell.some((a) => a.key === "openVial")).toBe(false)
  const calc = total(shell, {})
  expect(calc.known).toBe(69428 + 4500 + 14690 + 79630 + 3500)
  expect(calc.known).toBe(171748)
  expect(calc.unknown).toContain("조립체 검증과 연결 부품")
  expect(calc.unknown).toContain("시험실 시설 및 보호")
  expect(total(shell, { shellCap: { price: 79630, fee: 3500, own: true, qty: 1 } }).known).toBe(92118)
  const ko = shell.filter((i) => i.group === "kolab")
  for (const [price, ship] of [
    [85310, 3500],
    [85311, 0],
  ])
    expect(total(ko, { shellCap: { price, qty: 1, fee: 3500, own: false } }).ship).toBe(ship)
})

test("the larger bottle covers part of the old top annulus", () => {
  const b = baseArea(68, 56, 15, 10, 4)
  expect(b.watts).toBeCloseTo(150 * Math.PI * (68 * 34.75 + (68 ** 2 - 56 ** 2) / 4) * 1e-6, 9)
  expect(b.watts).toBeLessThan(baseArea(68, 30, 15, 10, 4).watts)
  expect(b.watts).toBeGreaterThan(1.25)
  expect(b.watts).toBeLessThan(1.3)
  expect(baseArea(b.target, 56, 15, 10, 4).watts).toBeCloseTo(4, 8)
  expect(() => baseArea(55, 56, 15, 10, 4)).toThrow()
  expect(() => baseArea(68, 56, 15, NaN, 4)).toThrow()
})
test("finite-volume balance reproduces published storage calculations, not the measured 98-day performance", () => {
  const v = storage(98, 0.08)
  expect(-v.one).toBeCloseTo(455.28, 1)
  expect(-v.two).toBeCloseTo(180.9, 1)
  expect(v.ratio).toBeGreaterThan(470 / 280)
  expect(storage(30, 0.6, 1400, 2000, 1000).ratio).toBeCloseTo(29.23, 2)
  expect(storage(365, 0.6, 1400, 2000, 1000).ratio).toBeCloseTo(3.56, 2)
  expect(storage(365, 0.6, 500, 720, 950).one).toBeCloseTo(379, 0)
  expect(storage(1, 0.6, 350, 1000, 1000)).toEqual({ one: 0, two: 0, ratio: null })
  expect(() => storage(30, 0)).toThrow()
})

test("gas throughput and solid-volume conversion use different pressure and length units", () => {
  const s = ingress(30, 0.6, 0, 0)
  expect(s.single).toBeCloseTo(14.69225, 4)
  expect(s.pair).toBeCloseTo(0.3958, 4)
  expect(s.reference).toBeCloseTo(2.74709956e-9, 13)
  expect(ingress(30, 0.6, 0, s.remaining!).pair).toBeCloseTo(1, 7)
  expect(ingress(30, 0.6, 0, 0, 46).single).toBeCloseTo(s.single / 4, 7)
  expect(ingress(30, 0.6, 1, 0).pair + s.pair).toBeCloseTo(s.single, 8)
  expect(ingress(30, 0.6, 1, 0).remaining).toBeNull()
  expect(ingress(30, 0.6, 0.5, 0).factor).toEqual(2)
  expect(ingress(30, 0.6, 0, 1).factor).toBeLessThan(2)
  expect(ingress(30, 10, 0, 0).pair).toBeLessThan(s.pair)
  expect(ingress(365, 0.6, 0, 0).factor).toBeLessThan(s.factor)
  expect(ingress(1, 500, 0, 0).pair).toBeGreaterThan(0)
  expect(() => ingress(-1, 0, 0, 0)).toThrow()
})

test("a time-marched guard pressure and integrated uptake agree with the analytical solution", () => {
  const ref = ingress(98, 0.08, 0, 0)
  let q = 0,
    gas = 0
  const dt = 60,
    c = 1.1e-15 * 1000 * (20e-6 / 0.0017)
  for (let i = 0; i < (98 * 86400) / dt; i++) {
    gas += c * q * dt
    q += (c * (0.2095 * 101325 - 2 * q) * dt) / 0.08e-6
  }
  expect(q / ref.end).toBeCloseTo(1, 4)
  expect(gas / (8.314462618 * 298.15 * ref.pairMoles)).toBeCloseTo(1, 4)
})
