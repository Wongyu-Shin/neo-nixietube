import { describe, it, expect } from "vitest";
import {
  angles,
  measured,
  lossOf,
  optBound,
  area,
  levels,
  designs,
  scenes,
  prismRay,
  factor,
  reading,
  photons,
  example,
  chargeCeiling,
  chargeDensity,
} from "../../web/app/gallium/halo/model";
import { capture } from "../../web/app/gallium/halo/raster";
import data from "../../web/app/gallium/orbit-prism.json";

describe("오일의 반사와 면적 상한", () => {
  it("70° 이상의 프리즘 광선이 양쪽 빗면 안에서 굴절한다", () => {
    for (const [i, theta] of angles.entries()) {
      const r = prismRay(i);
      expect((Math.atan2(r.x, r.y) * 180) / Math.PI).toBeCloseTo(theta, 6);
      expect(r.side).toBeGreaterThan(3);
      expect(factor[i]).toBeGreaterThan(0.1);
      expect(factor[i]).toBeLessThan(0.3);
      expect(reading(i, 300)).toBeLessThan(reading(i, 1200));
    }
    expect(reading(0, 0)).toBeCloseTo(0.606146, 5);
    expect(reading(0, 300)).toBeCloseTo(0.004748, 5);
  });
  it("여섯 단면의 입력 면적이 두 가지 종류의 각도별 범위에 들어온다", () => {
    for (const [index, q] of scenes.entries()) {
      const loss = measured(index).map((x) => lossOf(x / 100));
      for (const wide of [false, true])
        for (const i of designs.keys())
          for (const [j, level] of levels.entries()) {
            const result = optBound(loss, i, wide, level)!;
            expect(result.invalid).toBe(false);
            expect(result.lo).toBeLessThanOrEqual(q.area[j] + 0.0005);
            expect(result.hi).toBeGreaterThanOrEqual(q.area[j] - 0.0005);
            expect(result.hi).toBeLessThanOrEqual(area);
          }
    }
  });
  it("범위 밖의 입력은 계산하지 않고, 계수 변화에도 물리 단위가 보존된다", () => {
    const q = scenes[1];
    const example = optBound(q.loss, 1, true, 10)!;
    expect(example.hi).toBeCloseTo(0.02118, 5);
    expect(chargeCeiling(example.hi, 40)).toBeCloseTo(0.8474, 3);
    expect(chargeDensity(40, example.hi)).toBeGreaterThan(1800);
    expect(chargeDensity(40, 0)).toBeNull();
    expect(optBound(q.loss, 1, true, 10, 0.01)!.hi).toBeGreaterThan(example.hi);
    expect(
      optBound(
        q.loss.map(() => -1),
        1,
        true,
        10,
      ),
    ).toBeNull();
    expect(
      optBound(
        q.loss.map(() => NaN),
        1,
        true,
        10,
      ),
    ).toBeNull();
    expect(photons(1, 0.001)).toBeCloseTo(1458000000, 1);
    expect(optBound([0, 9, 0, 9, 0], 4, true, 10)!.invalid).toBe(true);
  });
  it("밝기 합계와 최대 국소 대비는 서로 다른 양이다", () => {
    for (const row of data.camera.filter((q) => q.angle === 72 && q.offset !== 0.55)) {
      const p = capture(1, 0, row.sigma, row.offset, 256);
      expect(Math.abs(p.loss - row.loss)).toBeLessThan(0.0001);
      expect(Math.abs(p.peak - row.peak)).toBeLessThan(0.003);
    }
    const loss = capture(1, 4, 24, 0.7).loss;
    expect(loss).toBeLessThan(scenes[1].loss[4] * 0.9);
  });
  it("서로 다른 분포가 세 채널의 같은 신호를 만들 수 있다", () => {
    const q = example(4, 3)!;
    expect(q.near).toBeCloseTo(0.034081, 6);
    expect(q.areas.reduce((sum, a) => sum + a, 0) + q.remaining).toBeCloseTo(area, 5);
    expect(q.maximumError).toBeLessThan(1e-8);
    expect(example(2, 0)).toBeUndefined();
  });
});
