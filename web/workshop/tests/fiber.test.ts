import { readFileSync } from "node:fs"
import { test, expect } from "vitest"
import { initialize, total } from "../app/build/bill"
import {
  d,
  electric,
  sight,
  placement,
  sample,
  series,
  taus,
  gapCase,
  sizeKey,
  id,
} from "../app/fountain/fiber/values"
import { fiberSurface } from "../app/fountain/fiber/mesh"
import { chance } from "../app/fountain/fiber/chance"
import gas from "../app/data/fiberGas.json"
import photos from "../app/data/fiberSight.json"
import paths from "../app/data/fiberPaths.json"
import check from "../app/data/fiberCheck.json"
import { groups } from "../app/fountain/fiber/gas"

function data(name: string) {
  const bytes = readFileSync("workshop/public/plans/fiber-" + name)
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
}

test("only the 250 mL body is tall enough over this seat and it overhangs the old base", () => {
  expect(placement(100, 8, 0, 0)).toMatchObject({
    floor: 6,
    tip: 8,
    mouth: 64,
    top: 108,
    room: -8,
    slip: 0.5,
  })
  expect(placement(138, 8, 0, 0).spare).toBeCloseTo(24.57, 3)
  expect(placement(138, 8, 25, 0.5).spare).toBeLessThan(0)
  expect(placement(138, 8, 25, 0.5).slip).toBe(0)
  const parts = initialize("fiber"),
    labels = parts.map((x) => x.key)
  for (const k of [
    "rod",
    "SCV2660",
    "strand",
    "clip",
    "tallGlass",
    "shellCap",
    "coilPower",
    "seal",
    "protected",
  ])
    expect(labels.filter((a) => a === k)).toHaveLength(1)
  expect(labels).not.toContain("shellGlass")
  expect(labels).not.toContain("drive")
  expect(total(parts, {})).toMatchObject({ known: 150772, cost: 115272, ship: 35500 })
  expect(total(parts, {}).unknown).toHaveLength(8)
})

test("frequencies, thickness and shape selection point to the matching solve", () => {
  for (const key of d.sizes) expect(sample(sizeKey(key)).a * 20).toBe(key)
  for (const f of d.frequencies) {
    for (const a of ["f", "outer", "deep"]) expect(sample(id(a, f)).hz).toBe(f / 100)
    if (f >= 815)
      for (let gap = 8; gap <= 12; gap++) expect(gapCase(gap, f)).toMatchObject({ gap, hz: f / 100 })
  }
  expect(() => sample("bare")).toThrow()
  expect(() => gapCase(11, 800)).toThrow()
  expect(sample("size10").line).toBeCloseTo(0, 6)
  expect(gapCase(8, 820).line).toBeCloseTo(0.751, 3)
  expect(sample("outer835").line).toBeLessThan(0.11)
  expect(sample("resist").line).toBeLessThan(sample("deep820").line)
})

test("the optical film, geometry lookup and reflected mesh read identical samples", () => {
  const file = data("surface.f32")
  const mesh = fiberSurface(file)
  const positions = new Float32Array(file)
  const points = positions.length / 98
  expect(points).toBe(d.mesh.points)
  const edge = new Uint32Array(data("mesh.u32"))
  expect(edge[0]).toBe(points)
  let miss = 0
  const height = mesh.at(73)
  for (let i = 0; i < points; i++) {
    const x = positions[i],
      z = positions[i + points]
    const k = Math.abs(Math.hypot(x, z) - 11.5) < 1e-5 ? 11.496 / 11.5 : 1
    if (
      mesh.vertex(Math.fround(k * x), Math.fround(-k * z)) !== i ||
      mesh.vertex(x * k, z * k) !== i ||
      Math.abs(height[i] - 5 - positions[75 * points + i]) > 1e-6
    )
      miss++
  }
  expect(miss).toBe(0)
  expect(() => mesh.vertex(134, 0)).toThrow()
  expect(() => mesh.at(96)).toThrow()
  expect(() => fiberSurface(file.slice(4))).toThrow()
  const frame = d.path.level.filter((_, j) => j % 3 === 0)
  expect([frame.indexOf(Math.min(...frame)), frame.indexOf(Math.max(...frame))]).toEqual([25, 73])
})

test("the slope limit catches a hidden edge and an independent image checks the ideal path", () => {
  expect(photos.runs.map((t) => t.clear)).toEqual([0, 0, 45, 96])
  expect(photos.runs[0].span).toBeGreaterThan(photos.runs[0].stroke + 0.07)
  expect(photos.runs.at(-1)!.span).toBeCloseTo(photos.runs.at(-1)!.stroke, 6)
  expect(check).toHaveLength(8)
  for (const run of photos.runs)
    for (const point of run.rows) {
      const image = check.find((a) => a.frame === point.frame && a.deg === run.deg)!
      for (const t of [...image.original, ...image.web]) expect(Math.abs(point.edge - t)).toBeLessThan(1)
      expect(point.apparent).toBeGreaterThanOrEqual(point.actual - 1e-7)
    }
})

test("charge, voltage, energy and photon interception preserve their own scalings", () => {
  for (const k of series)
    for (const tau of taus) {
      const q = electric(k, tau, 10),
        p = electric(k, tau, 30)
      expect(p.v).toBeCloseTo(q.v * 3, 8)
      expect(p.q).toBeCloseTo(q.q * 3, 8)
      expect(p.energy).toBeCloseTo(q.energy * 9, 8)
      expect(p.power).toBeCloseTo(p.energy * d.cases[k].hz, 8)
      expect(p.stored).toBeLessThanOrEqual(p.energy)
    }
  expect(electric("main", 0, 30).v).toBeCloseTo(437, 0)
  expect(electric("main", 0.01, 30).v).toBeLessThan(100)
  expect(electric("outer835", 0, 30).q).toBeCloseTo(3, 1)
  expect(() => electric("main", 0, -0.1)).toThrow()
  const a = electric("deep820", 0, 30).energy
  const k = sight(a, 0.01, 1, 7)
  expect(k.count).toBeCloseTo(298.04, 1)
  expect(sight(a, 0.01, 2, 7).count / k.count).toBeCloseTo(0.25, 5)
  expect(k.low * k.full).toBeCloseTo(54, 7)
  expect(sight(0, 0.01, 1, 7).count).toBe(0)
  expect(() => sight(a, 0.01, 0, 7)).toThrow()
  expect(paths.lines).toHaveLength(12)
  for (const p of paths.lines) {
    expect(p.sweep.some((q) => q.p === p.best.p)).toBe(true)
    expect(p.best.alpha).toBeCloseTo(Math.max(...p.sweep.map((q) => q.alpha)), 6)
  }
})

test("every displayed experiment has two polarities, valid maps and a finite-generation calculation", () => {
  const maps = new Uint32Array(data("impact.u32"))
  const response = new Float32Array(data("chance.f32"))
  expect(maps.length).toBe(gas.maps * 6400)
  expect(response.length).toBe(gas.maps * 101 * 6)
  const trials = gas.items.filter((m) => m.image >= 0)
  for (const k of series)
    for (const row of groups(k)) {
      const selected = trials.filter(
        (m) => m.key === row.key && m.atom === row.atom && m.tau === row.tau && m.q === row.q,
      )
      for (const sign of [-1, 1]) expect(selected.some((m) => m.sign === sign && m.torr === 100)).toBe(true)
    }
  for (const t of trials) {
    expect(maps.subarray(6400 * t.image, 6400 * (1 + t.image)).reduce((x, y) => x + y, 0)).toBe(t.mapped)
    expect(chance(response, t.image, 0, 1).several).toEqual([0, 0, 0, 0])
    expect(chance(response, t.image, 10, 1).several[0]).toBeLessThanOrEqual(t.events + 0.000001)
  }
  const b = trials.find(
    (t) => t.key === "deep820" && t.sign === -1 && t.torr === 100 && !t.tau && t.q === 30,
  )!
  const { one, several } = chance(response, b.image, 1, 3)
  expect(b.gain).toBeGreaterThan(160)
  expect(one[3]).toBeCloseTo(0.25798, 4)
  expect(several[3]).toBeCloseTo(1 - (1 - one[3]) ** 3, 9)
  expect(() => chance(response, b.image, 0.111, 4)).toThrow()
  expect(() => chance(response, 102, 1, 4)).toThrow()
  expect(() => chance(response, 0, 2, 0)).toThrow()
})
