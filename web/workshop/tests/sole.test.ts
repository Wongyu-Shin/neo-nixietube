import { test, expect } from "vitest"
import { initialize, total } from "../app/build/bill"
import { sample, read, keys, rotateRoom } from "../app/fountain/sole/measure"
import d from "../app/data/sole.json"
import wire from "../app/data/soleWire.json"
import m from "../app/data/soleField.json"
test("end points of rod size and slit motion agree with CAD and geometry checks", () => {
  for (const [diameter, length, pad, wrap, socket, gap] of d.fit) {
    const r = read(
      { ...sample, diameter: String(diameter), length: String(length), pad: String(pad) },
      0.05,
    )!
    expect(r.tip).toBeCloseTo(9.2)
    expect(r.lid).toBeCloseTo(gap)
    expect(r.socket).toBeCloseTo(socket)
    expect(r.shim).toBeCloseTo(pad)
    expect((10.2 - diameter) / 2).toBeCloseTo(wrap)
    expect(r.issues).toHaveLength(0)
  }
  for (const [width, x, side, angle] of d.slots) {
    const r = rotateRoom(width, x)
    expect(r.remaining).toBeCloseTo(side, 5)
    expect(r.angle).toBeCloseTo(angle, 5)
  }
  expect(d.fits[0][3]).toBeLessThan(0)
  expect(d.fits[36][3]).toBeCloseTo(0.090262, 5)
})
test("a nominal tip cannot override a trapped lead, oversize post, collapsed cap or uncertainty", () => {
  const run = (v = {}, u = 0.05) => read({ ...sample, ...v }, u)!
  expect(run().lower).toEqual([0.35, 1.05, 0.05, 2.265, 1.59].map((v) => expect.closeTo(v, 6)))
  expect(run({ length: "26.2" }).lid).toBeCloseTo(-0.25)
  expect(run({ length: "26.2" }).shim).toBeCloseTo(0.4)
  for (const v of [
    { length: "26.2" },
    { stack: "9.7" },
    { bore: "10.3" },
    { top: "0" },
    { side: "0.04" },
    { pad: "0" },
    { diameter: "9.9" },
    { wrap: "10.4" },
    { ceiling: "9.3" },
    { depth: "0.3" },
  ])
    expect(run(v).issues.length).toBeGreaterThan(0)
  expect(run({}, 0.1).issues.length).toBeGreaterThan(0)
  for (const k of keys) {
    for (const q of [" ", "-0.2", "NaN", "1e3", "..4", "9999"]) expect(run({ [k]: q })).toBeNull()
  }
  expect(run({}, NaN)).toBeNull()
})
test("the cost page does not include a motor, real ferrite, bottle or drive", () => {
  const plain = initialize("silhouette"),
    dry = initialize("sole")
  expect(plain.map((i) => i.key).sort()).toEqual(["print", "tape"])
  expect(total(plain, {}).known).toBe(4000)
  expect(total(dry, {}).known).toBe(18140)
  expect(total(dry, {}).unknown).toHaveLength(2)
  expect(wire.solids).toBe(11)
  expect(wire.lower).toBeGreaterThan(0.027)
  for (const [, length, v, solid] of wire.wires) {
    expect(length * Math.PI * 0.535 ** 2).toBeCloseTo(v, 4)
    expect(Math.abs(v - solid) / v).toBeLessThan(1e-5)
  }
  for (const h of [0, 3, 6]) {
    const get = (name: string) => Number(m.find((row) => row[0] === name && row[3] === h)![9])
    expect(get("fine")).toBeGreaterThan(get("centred"))
    expect(Math.abs(get("dense") - get("fine"))).toBeLessThan(0.00005)
    expect(Math.abs(get("long") - get("fine"))).toBeLessThan(0.00007)
    expect(get("fine")).toBeLessThan(0.01)
  }
})
