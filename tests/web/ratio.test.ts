import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import {
  decode,
  initial,
  margins,
  travel,
  solve,
  tests,
  audit,
  parse,
  toText,
  sample,
  type Kind,
  type Setup,
} from "../../web/app/gallium/ratio/model";
const buf = Uint8Array.from(
  readFileSync(new URL("../../web/public/optics/ratio-load.bin", import.meta.url)),
).buffer;
const table = decode(buf);
describe("AC pickup on a two-board contact reader", () => {
  it("agrees with exhaustive Python pairs even at negative margins", () => {
    for (const {
      name,
      step,
      window,
      err,
      gain,
      tau,
      sync,
      qerr,
      gate,
      mv,
      bias,
      e,
      need,
      nullLimit,
      signal,
      last,
      compatible,
    } of tests) {
      const s: Setup = { step, window, err, gain, tau, sync, qerr, gate, mv, bias };
      const result = solve(table, sample(name as Kind, step), s);
      expect(result.compatible).toBe(compatible);
      expect(result.e, name + " " + step).toBeCloseTo(e, 7);
      expect(result.frames.at(-1)!.at).toBe(last);
      expect(result.signal).toBeCloseTo(signal, 7);
      if (need == null) expect(result.need).toBeNull();
      else expect(result.need).toBeCloseTo(need, 5);
      if (nullLimit == null) expect(result.nullLimit).toBeNull();
      else expect(result.nullLimit).toBeCloseTo(nullLimit, 5);
    }
  });
  it("selects the worst error and trigger magnitude independently", () => {
    const rows = Array.from({ length: 17 }, (_, i) => ({
      id: i,
      alpha: 0.18 + 0.003 * i,
      signal: 0.01 + 0.05 * Math.sin(i) ** 2,
      band: 0.001 + i * 0.002,
    }));
    const ps = rows.flatMap((x) =>
      rows.map((y) => [
        y.signal,
        x.band + y.band + Math.abs(x.alpha - y.alpha) * 0.32,
        2 + x.alpha + y.alpha,
      ]),
    );
    const z = margins(rows, 0.32, 0.03);
    expect(z.need).toBeCloseTo(Math.max(...ps.map(([s, b, m]) => (6 * (b + 0.03 * m)) / s)), 11);
    expect(z.e).toBeCloseTo(Math.min(...ps.map(([s, b, m]) => (s - b) / m)), 11);
    expect(margins([rows[0]], 0, 0.1).e).toBeCloseTo((0.01 - 0.002) / 2.36, 12);
  });
  it("never uses an invalid time or a counterexample as a certified measurement", () => {
    const a = sample("free", 10);
    expect(solve(table, parse(toText(a)), initial).nullLimit).toBeCloseTo(2.8147, 4);
    expect(solve(table, sample("pin", 10), initial).nullLimit).toBeNull();
    expect(solve(table, sample("stop", 10), initial).e).toBeLessThan(0.01);
    expect(audit.at(-1)!.over).toBe(293);
    expect(() => travel(a, { ...initial, bias: 6 })).toThrow();
    expect(() => travel(a, { ...initial, gain: 100 })).toThrow();
    expect(() => travel([a[0], a[0]], initial)).toThrow();
    expect(() => travel([a[0], { ...a[1], q: 1700 }], initial)).toThrow();
    expect(() => travel(parse("0 5250 1200\n50 6150 1300"), initial)).toThrow(/변화율/);
    expect(() => travel(parse("0 15 11\n10 16 12"), { ...initial, window: 0 })).toThrow(/현재 용량/);
    expect(() => parse("0,,1")).toThrow();
    expect(() => decode(buf.slice(0, -1))).toThrow();
    const bad = buf.slice(0);
    new DataView(bad).setFloat64(24, -1, true);
    expect(() => decode(bad)).toThrow();
  });
});

import { contactGeometry } from "../../web/app/study/bridge";
import shapes from "../../web/app/gallium/ratio-shapes.json";
it("closes all four contacts with the same mass as the optical profile", () => {
  for (let i = 0; i < shapes.length; i++) {
    const m = contactGeometry(i);
    const p = m.getAttribute("position");
    const a = m.index!.array;
    let volume = 0;
    for (let k = 0; k < a.length; k += 3) {
      const v = a[k],
        w = a[k + 1],
        z = a[k + 2];
      volume +=
        p.getX(v) * (p.getY(w) * p.getZ(z) - p.getZ(w) * p.getY(z)) +
        p.getY(v) * (p.getZ(w) * p.getX(z) - p.getX(w) * p.getZ(z)) +
        p.getZ(v) * (p.getX(w) * p.getY(z) - p.getY(w) * p.getX(z));
    }
    expect((volume * 6440) / 6e6).toBeCloseTo(0.5, 3);
    expect(p.getY(100)).toBeCloseTo(i ? 1.06 : 1.08, 6);
    expect(p.getZ(0)).toBeCloseTo(shapes[i].r, 6);
    m.dispose();
  }
  expect(() => contactGeometry(4)).toThrow();
});
