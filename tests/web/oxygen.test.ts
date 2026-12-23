import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  amount,
  at,
  inventory,
  crossing,
  choose,
  indexMap,
  data,
  seconds,
  display,
  last,
} from "../../web/app/gallium/oxygen/model";
import pull from "../../web/app/gallium/oil-pull.json";
const raw = readFileSync(resolve(process.cwd(), "public/lab/metal-oxygen.bin"));
describe("산소 재고와 국소 이동", () => {
  it("다른 기준 온도의 공기와 용존량을 구별한다", () => {
    const x = inventory(1, 0),
      y = inventory(0, 1);
    expect(x.dissolved).toBeCloseTo(6507.66, -1);
    expect(y.bubble).toBeCloseTo(8.56, 1);
    expect(x.shell).toBeCloseTo(1.0165, 3);
    expect(y.dissolved).toBe(0);
    expect(inventory(0, 0).skins).toBe(0);
    expect(() => inventory(1, 3000)).toThrow();
    expect(() => inventory(-1, 0)).toThrow();
  });
  it("지도와 모든 선택 조건이 대응하고 시작 농도가 같다", () => {
    const offsets = new Set<number>();
    expect(data.peak).toBeLessThan(1e-8);
    expect(raw.length).toBe(data.bytes);
    expect(data.slots).toHaveLength(data.count);
    expect(seconds[last]).toBe(2);
    for (const mode in display)
      for (const i of [0, 1])
        for (const d of [500, 2000, 4000]) {
          const x = choose(i, mode, d);
          expect(x.nm).toHaveLength(data.times.length);
          expect(x.nm.every((a, j) => !j || a >= x.nm[j - 1])).toBe(true);
          expect(indexMap(raw, x.offset, 0).every((n) => n === 255)).toBe(true);
          expect(Math.min(...indexMap(raw, x.offset, last))).toBeLessThan(255);
          offsets.add(x.offset);
        }
    expect(offsets.size).toBe(42);
    expect(() => indexMap(raw.subarray(1), 0, 1)).toThrow();
    expect(() => indexMap(raw, 1, 1)).toThrow();
    expect(() => indexMap(raw, 0, last + 1)).toThrow();
    expect(() => choose(1, "missing")).toThrow();
  });
  it("폭에 따른 총량·면적당 양과 주변부 소비의 순위가 다르다", () => {
    const a = at(0, "ring", 0.55),
      b = at(1, "ring", 0.55);
    expect(b / a).toBeGreaterThan(7);
    expect(amount(0, a).pmol).toBeGreaterThan(amount(1, b).pmol);
    expect(at(0, "all", 0.55)).toBeGreaterThan(at(1, "all", 0.55));
    expect(crossing(choose(1, "ring").nm)).toEqual([0.15, 0.2]);
    expect(crossing(choose(1, "ring").nm, 0.05)).toBeNull();
    expect(Math.abs(at(1, "fine", 2) / at(1, "ring", 2) - 1)).toBeLessThan(0.005);
    expect(Math.abs(at(1, "flat", 5.63) / at(1, "ring", 5.63) - 1)).toBeGreaterThan(0.3);
  });
  it("전하가 강한 계산은 중단 이후를 비우고 별도 기준선과 대조한다", () => {
    const f = (q: number) => pull.find((c) => c.ring === 1 && c.pC === q && c.n === 2160 && c.t === 2);
    expect(f(40)).toBeUndefined();
    expect(f(30)!.nm / f(0)!.nm).toBeCloseTo(0.677, 3);
    expect(Math.abs(f(1)!.nm / f(0)!.nm - 1)).toBeLessThan(0.0001);
    expect(pull.every((c) => c.minGap > 0.1 && Math.abs(c.error) < 1e-7)).toBe(true);
  });
});
