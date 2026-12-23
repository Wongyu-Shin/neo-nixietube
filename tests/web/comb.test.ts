import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  crosses,
  address,
  digits,
  projections,
  measured,
  pointing,
  radiance,
  run,
} from "../../web/app/planar/comb/model";
import { altered, conditions, paired, gap, passes } from "../../web/app/planar/comb/field/model";
import { hot, early, compensate, pulse, sequence, trials } from "../../web/app/planar/comb/clock/logic";
import { exposure, baseline, filterCodes, lines, order, depthChoices } from "../../web/app/planar/comb/optics/model";
import { price, keys, form, collect, limits } from "../../web/app/planar/comb/bench/collect";
import clock from "../../web/app/planar/comb-clock.json";
import history from "../../web/app/planar/comb-repeat.json";
import spectra from "../../web/app/planar/comb-filter.json";
import light from "../../web/app/planar/comb-light.json";
import cad from "../../web/app/planar/comb-cad.json";
import heat from "../../web/app/planar/comb-heat.json";
import circuit from "../../web/app/planar/comb-circuit.json";
import gas from "../../web/app/planar/comb-gas.json";
import verify from "../../web/app/planar/comb-gas-verify.json";
import screen from "../../web/app/planar/comb-screen.json";
import stress from "../../web/app/planar/comb-gas-stress.json";
import balance from "../../web/app/planar/comb-gas-balance.json";

describe("열선으로 읽는 두 행", () => {
  it("3D 좌표와 열선, 행 주소가 같은 숫자를 가리킨다", () => {
    expect(cad.check.parts).toBe(45);
    for (const d of digits) {
      const a = address(d),
        [l, r] = cad.centers[a.column];
      expect(l + r).toBeCloseTo(2 * a.x);
      expect(r - l).toBeCloseTo(3.6);
      expect(light[d].center[0]).toBeCloseTo(a.x);
      expect(light[d].center[1]).toBeCloseTo(-a.y);
      expect(a.row * 5 + a.column).toBe(d);
    }
    expect(() => address(10)).toThrow();
    expect(() => run("not-a-case")).toThrow();
  });
  it("전하 수지와 90개 관찰 방향을 보존한다", () => {
    expect(gas.index.length).toBe(276);
    expect(gas.check.n).toBe(82088000);
    expect(projections.length).toBe(90);
    expect(projections.every(measured)).toBe(true);
    for (const r of crosses) {
      expect(r.hits.reduce((a, b) => a + b, 0)).toBeCloseTo(1 + r.born / r.n, 10);
      expect(r.face + r.rear + r.side).toBeCloseTo(r.hits[2], 9);
      expect(pointing(r.d, 0, 0).cd).toBeCloseTo(r.cd, 5);
      expect(radiance(r.cd)).toBeCloseTo(0.675 * r.cd, 9);
      expect(r.cdSE).toBeGreaterThan(0);
      expect(r.rms).toBeLessThan(0.01);
    }
    expect(() => pointing(1, 20, 0)).toThrow();
  });
  it("전기장에 가림판 전압과 두 가닥의 비대칭을 반영한다", () => {
    expect(conditions).toHaveProperty("guard-low");
    expect(Object.keys(conditions).length * 3).toBe(stress.index.length);
    expect(stress.index.filter(passes)).toHaveLength(91);
    expect(gap(23.92, 3.2).potential).toBeCloseTo(20.72);
    expect(gap(23.92, 3.2).visible).toBeGreaterThan(0);
    expect(gap(23.92, 3.2).ion).toBeLessThan(0);
    expect(altered(1, "nomix").coverage).toBeLessThan(0.6);
    expect(altered(1, "base").coverage).toBeGreaterThan(0.99);
    for (const key of Object.keys(conditions))
      for (const d of [1, 4, 6]) {
        const x = altered(d, key);
        expect(x.tile).toBeGreaterThanOrEqual(0);
        expect(x.tile).toBeLessThan(stress.maps);
      }
    for (const x of balance.index) expect(paired(x.d, -x.meV).left + x.left).toBeCloseTo(1, 7);
    expect(passes(paired(6, 50))).toBe(false);
    expect(paired(2, 20).coverage).toBeLessThan(0.95);
    expect(() => paired(3, 5)).toThrow();
  });
  it("빛을 가리는 실험과 전자 경로를 바꾼 실험을 구별하고 새 난수와 격자를 확인한다", () => {
    expect(screen).toMatchObject({ count: 137, n: 50400000 });
    expect(screen.options).toHaveLength(27);
    expect(screen.views).toHaveLength(250);
    const max = (id: string, front = false) =>
      Math.max(...screen.views.filter((v) => v.variant === id && (!front || !v.angle)).map((v) => v.spill));
    expect(max("aperture", true)).toBeLessThan(0.003);
    expect(max("aperture")).toBeGreaterThan(0.05);
    expect(max("clear")).toBeCloseTo(max("ground"), 5);
    expect(verify.check).toMatchObject({ n: 28600000, groups: 40, loops: 480 });
    const pairs = (a: typeof projections) => a.map((r) => [r.d, r.ax, r.ay].join("/")).sort();
    for (const tag of ["new", "fine", "trim", "trimfine"]) {
      const a = verify.angles.filter((r) => r.study === tag);
      expect(pairs(a)).toEqual(pairs(projections));
      expect(a.every(measured)).toBe(true);
    }
    expect(Math.min(...verify.angles.map((x) => x.covered))).toBeCloseTo(0.952927, 6);
  });
  it("가우스 흐림과 8비트 양자화 뒤에도 기체 부피의 밝기가 유지된다", () => {
    const tex = readFileSync(resolve(process.cwd(), "public/optics/comb.bin"));
    const size = 19 * 90 * 144;
    expect(tex.length).toBe(size * 10 + 500 * 440);
    for (const a of light) {
      const v = tex.subarray(size * a.digit, size * (a.digit + 1));
      const sum = (v.reduce((acc, f) => acc + f * f, 0) * 0.004 * a.peak) / (255 * 255);
      expect(Math.abs(sum / (a.neon * a.retained) - 1)).toBeLessThan(a.byteError + 1e-6);
      expect(a.byteError).toBeLessThan(0.02);
    }
  });
});

describe("시간, 열, 배선", () => {
  it("열수지와 냉간 돌입전류를 따로 계산한다", () => {
    const h = heat.base;
    expect(h.input).toBeCloseTo(h.radiation + h.gas + h.ends, 8);
    expect(h.vrms ** 2 / h.pairR).toBeCloseTo(h.total);
    expect(h.peak / h.coldPair).toBeCloseTo(h.rush);
    expect(heat.drive[3].ready).toBeCloseTo(7.2);
    expect(heat.drive[1].ready).toBeGreaterThan(60);
    expect(heat.drive.find((x) => x.name === "pairing" && x.calibrated)?.ratio).toBeGreaterThan(1.28);
    expect(heat.support.some((r) => r.hot <= 0 && r.sag === null)).toBe(true);
  });
  it("40 µs 안에 가열과 표시가 겹치지 않으며 기준 파형과 겹친 파형을 구분한다", () => {
    const lookup = (key: string) => circuit.runs.find((v) => v.key === key)!;
    expect(lookup("nominal").vRow).toBeCloseTo(23.92, 2);
    expect(lookup("nominal").skew).toBeLessThan(0.001);
    expect(lookup("overlap").skew).toBeGreaterThan(1.5);
    expect(lookup("edge").maxA).toBeGreaterThan(24.5);
    // Includes wire inductance and charging currents at the pulse edges.
    expect(lookup("broken").iH / lookup("nominal").iH).toBeCloseTo(0.50582, 4);
    for (const a of clock.check) {
      expect(a.span + 2 * a.dead + clock.read).toBe(clock.period);
      expect(a.dead).toBeGreaterThanOrEqual(256);
      expect(a.skew).toBeLessThan(0.001);
    }
  });
  it("표 양쪽의 기억을 보간하고 타이머의 양자화와 잘림을 구별한다", () => {
    for (const [ms, , , value] of clock.lookup) expect(compensate(ms, hot).delta).toBeCloseTo(value, 9);
    for (const [ms, , , value] of history.early) expect(compensate(ms, early).delta).toBeCloseTo(value, 9);
    for (const t of [8, 12, 20, 30, 40, 60, 100]) {
      const row = trials.get("memory" + t)!;
      const r = compensate(t, hot);
      expect(r.threshold).toBeCloseTo(row.threshold, 8);
      expect(pulse(0, r.delta).width).toBe(row.first);
      expect(row.ready).toBeLessThan(7.25);
    }
    expect(pulse(0, 0.033, 10.8).clipped).toBe(true);
    expect(pulse(180, 0.033).dead).toBeGreaterThan(900);
    expect(() => pulse(0, 0.3)).toThrow();
    expect(() => compensate(-2, 60)).toThrow();
  });
  it("세 번째 전환의 이전 이력을 유지하며 보정 실패도 센다", () => {
    expect(history.rows.length).toBe(312);
    expect(sequence(10, "time").rows[2].lo).toBeCloseTo(0.8548, 4);
    for (const t of [10, 16, 20, 40]) expect(sequence(t, "stored").count).toBe(12);
    expect(sequence(10, "stored").lit).toBeCloseTo(0.2);
    expect(sequence(10, "stored", "warm").count).toBe(12);
    expect(sequence(10, "stored", "warmer").count).toBe(0);
    expect(sequence(10, "stored", "loss").count).toBe(8);
    expect(sequence(10, "stored", "vhi").count).toBe(1);
    expect(sequence(10, "stored", "senseHi").count).toBe(12);
    expect(() => sequence(9, "stored")).toThrow();
  });
});

describe("방과 눈, 시험편", () => {
  it("기체 발광은 필터를 한 번, 전극에서 반사된 방의 빛은 두 번 통과한다", () => {
    for (const d of digits) {
      expect(lines(d).reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 8);
      expect(lines(d)).toHaveLength(spectra.wavelengths.length);
      for (const depth of depthChoices) {
        const v = { ...baseline, digit: d, depth };
        const sorted = order(v);
        expect(sorted.length).toBe(filterCodes.length);
        const plain = exposure({ ...v, code: "open" });
        expect(plain.once).toBe(1);
        expect(plain.twice).toBe(1);
        for (const option of sorted) {
          expect(sorted[0].ratio).toBeGreaterThanOrEqual(option.ratio);
          expect(option.emitted).toBeCloseTo(plain.emitted * option.once);
          expect(option.plate).toBeCloseTo(plain.plate * option.twice);
          expect(exposure({ ...v, code: option.code, lux: option.limit }).ratio).toBeCloseTo(3);
        }
      }
    }
    expect(exposure({ ...baseline, extra: 1 }).ratio).toBeLessThan(exposure(baseline).ratio);
    expect(() => exposure({ ...baseline, depth: -5 })).toThrow();
    expect(() => exposure({ ...baseline, code: "wrong" })).toThrow();
  });
  it("가공비 미입력과 무료를 구분하고 수량·배송료를 더한다", () => {
    const missing = price({}, 3, 1, 50000);
    expect(missing.per).toBeNull();
    expect(missing.missing).toHaveLength(keys.length);
    expect(missing.known).toBe(14580);
    const bid = Object.fromEntries(keys.map((k) => [k, "0"]));
    expect(price(bid, 3, 6, 50000)).toMatchObject({ per: 23760, delivery: 0, gap: -21280 });
    expect(price(bid, 3, 0, 50000).delivery).toBe(0);
    expect(() => price({ prep: "-100" }, 3, 1, 50000)).toThrow();
    expect(() => price(bid, 0, 1, 50000)).toThrow();
  });
  it("시험표를 같은 시편·같은 숫자의 초기값과 비교하고 측정 오차를 차감한다", () => {
    for (const pilot of [true, false]) {
      const f = form(pilot, true);
      const result = collect(pilot, "\uFEFF" + f);
      expect(result.complete).toHaveLength(pilot ? 18 : 90);
      expect(result.fail).toHaveLength(1);
      expect(result.fail[0]).toMatchObject({ u: 2, d: 6, h: 100, faults: ["대비 부족", "광량 감소 가능"] });
      const [header, ...body] = f.trim().split("\r\n");
      expect(collect(pilot, [header, ...body.reverse()].join("\n"))).toEqual(result);
      expect(collect(pilot, f.replace("0.48", "1.2")).fail).toHaveLength(0);
    }
    expect(limits({ on: 1, off: 0.2, err: 0.05 }).min).toBeCloseTo(0.7);
    expect(limits({ on: 1, off: 0.2, err: 0.05 }).contrast).toBeCloseTo(3.8);
  });
  it("중단, 누락, 조도 변경, 중복, 미발광을 숨기지 않는다", () => {
    const f = form(true, true);
    const [head, first, ...tail] = f.trim().split("\r\n");
    for (const [input, reason] of [
      [f.replace("OK", "STOP"), "중단"],
      [f.replace("OK", "GHOST"), "1회"],
      [f.replace("OK", "MISS"), "1회"],
      [f.replace(",10\r", ",12\r"), "조도"],
      [f.replace("23.92", ""), "빈칸"],
      [f + first, "이미"],
      [[head, ...tail].join("\n"), "부족"],
      [form(true), "상태"],
    ]) {
      expect(() => collect(true, input)).toThrow(reason);
    }
  });
});
