import { test, expect } from "vitest"
import { readFileSync } from "node:fs"
import {
  cases,
  frequency,
  examine,
  records,
  timeAt,
  direction,
  point,
  radial,
} from "../app/fountain/sectors/values"
import { metalHeights, vertex, frames } from "../app/fountain/rock/mesh"
import optics from "../app/data/sectorsLight.json"
import charge from "../app/data/sectorsCharge.json"

test("each detected optical spot has its own image coordinates and corresponding mass moment", () => {
  const lines = readFileSync("workshop/public/plans/sectors-light.csv", "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1)
  expect(lines).toHaveLength(288)
  expect(optics.frames).toHaveLength(96)
  expect(optics.thresholds).toEqual([235, 240, 245])
  for (const [i, u] of optics.thresholds.entries()) {
    const rows = lines.map((l) => l.split(",")).filter((r) => Number(r[2]) === u)
    expect(rows).toHaveLength(96)
    const p = optics.metrics[i]
    const x = rows.map((r) => Number(r[4]))
    const y = rows.map((r) => Number(r[5]))
    for (const [k, w] of [x, y].entries()) expect(Math.max(...w) - Math.min(...w)).toBeCloseTo(p.span[k], 4)
    let turns = 0
    for (const [j, r] of rows.entries()) {
      expect(Number(r[0])).toBe(j)
      expect(Number(r[3])).toBeGreaterThanOrEqual(optics.minArea)
      expect(Number(r[6])).toBeCloseTo(cases[0].xy[j][0], 7)
      expect(Number(r[7])).toBeCloseTo(cases[0].xy[j][1], 7)
      const control = optics.control.includes(j)
      expect(r[8]).toBe(control ? "0" : "")
      if (u === 245) expect(optics.frames[j].control).toBe(control ? 0 : null)
      const a = (n: number) => Math.atan2(p.center[1] - y[n], x[n] - p.center[0])
      const d = a((j + 1) % 96) - a(j)
      turns += Math.atan2(Math.sin(d), Math.cos(d)) / (2 * Math.PI)
    }
    expect(p.maxStep).toBeLessThan(45)
    expect(p.minRadius).toBeGreaterThan(1)
    expect(turns).toBeCloseTo(p.turns, 6)
  }
})

test("the same contact law, mirrored wall fractions and opposite sense", () => {
  const [tilt, mirror, axis, bare, low] = cases
  expect([direction(tilt.row.turns), direction(mirror.row.turns)]).toEqual(["반시계 방향", "시계 방향"])
  expect([direction(axis.row.turns), direction(bare.row.turns)]).toEqual(["좌우 왕복", "좌우 왕복"])
  expect(low.row.peak).toBeLessThan(0.001)
  expect(tilt.row.active * 47).toBeCloseTo(16, 6)
  expect(point(0, 100)[1]).toBeLessThan(point(0, 0)[1])
  expect(radial(Math.PI / 2, 20)[1]).toBe(143)
  for (let j = 0; j < 47; j++) expect(tilt.fraction[j]).toBeCloseTo(mirror.fraction[46 - j], 7)
  for (let i = 0; i < 96; i++) {
    expect(tilt.xy[i][0]).toBeCloseTo(mirror.xy[i][0], 8)
    expect(tilt.xy[i][1]).toBeCloseTo(-mirror.xy[i][1], 8)
    expect(axis.xy[i][1]).toBeCloseTo(0, 8)
    expect(bare.xy[i][1]).toBeCloseTo(0, 8)
  }
})
test("all 480 WebGL frames have the same x,y axes as mass moments in the solver", () => {
  const file = readFileSync("workshop/public/plans/sectors-surface.f32")
  const bytes = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer
  const h = metalHeights(bytes, "sectors")
  expect(() => metalHeights(bytes, "single")).toThrow()
  expect(() => h(5 * frames)).toThrow()
  const columns = Array.from({ length: 96 }, (_, i) => {
    const a = (2 * Math.PI * i) / 96
    return {
      x: Math.cos(a),
      y: Math.sin(a),
      end: vertex(11.496 * Math.cos(a), -11.496 * Math.sin(a), "sectors"),
    }
  })
  let err = 0
  const weights = Array.from({ length: 97 }, (_, r) => {
    const k = r === 0 || r === 96 ? 1 : r % 2 === 0 ? 2 : 4
    const radius = (r * 11.5) / 96
    return [k * radius, k * radius * radius]
  })
  for (const [k, v] of cases.entries()) {
    for (let t = 0; t < frames; t++) {
      const surface = h(k * frames + t)
      let vol = 0,
        X = 0,
        Y = 0
      for (const { x, y, end } of columns) {
        let m = 0
        for (let r = 0; r <= 96; r++) {
          const height = surface[end - 96 + r] - 9
          vol += weights[r][0] * height
          m += weights[r][1] * height
        }
        X += x * m
        Y += y * m
      }
      err = Math.max(err, Math.hypot(X / vol - v.xy[t][0], Y / vol - v.xy[t][1]))
    }
  }
  expect(err).toBeLessThan(0.0001)
})
test("two step sweep and sampled reference times across 2880 steps", () => {
  const rows = readFileSync("workshop/public/plans/sectors-wall.csv", "utf8").trim().split(/\r?\n/).slice(1)
  expect(rows.length).toBe(2880)
  for (const [k, v] of cases.entries()) {
    for (let i = 0; i < frames; i++) {
      const [id, , time, x, y, , , ...rise] = rows[576 * k + i * 6].split(",")
      expect(id).toBe(v.key)
      expect(Number(time)).toBeCloseTo(timeAt(k, i), 6)
      expect(Number(x)).toBeCloseTo(v.xy[i][0], 7)
      expect(Number(y)).toBeCloseTo(v.xy[i][1], 7)
      expect(Number(rise[i % 47])).toBeCloseTo(v.rise[i][i % 47] + v.wall, 6)
    }
  }
  expect(frequency.length).toBe(16)
  const values = frequency.map((f) => examine(f))
  expect(values.reduce((a, b) => (a.minor > b.minor ? a : b)).hz).toBe(8.0)
  expect(values.reduce((a, b) => (a.mean > b.mean ? a : b)).hz).toBe(7.65)
  expect(Object.keys(records)).toHaveLength(68)
  expect(frequency.every((h) => examine(h, true).boundV < 12.0001)).toBe(true)
})
test("the selected charge loss matches the frame with maximum gas span", () => {
  const rows = readFileSync("workshop/public/plans/sectors-charge.csv", "utf8")
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((s) => s.split(","))
  expect(charge).toHaveLength(12)
  for (const c of charge) {
    const q = rows.filter((r) => r[0] === c.source && Number(r[1]) === c.tau && Number(r[4]) === 0.9)
    for (const [arcs, want] of [
      [31, c.coarseMotion],
      [47, c.span],
      [63, c.fineMotion],
    ]) {
      const picks = q.filter((r) => Number(r[3]) === arcs)
      expect(picks).toHaveLength(48)
      const best = picks.reduce((a, b) => (Number(a[9]) > Number(b[9]) ? a : b))
      expect(Number(best[9])).toBeCloseTo(want, 7)
      if (arcs === 47) expect(Number(best[2])).toBe(c.frame)
    }
  }
})
