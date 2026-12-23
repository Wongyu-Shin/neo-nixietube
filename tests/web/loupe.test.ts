import { it, describe, expect } from "vitest";
import {
  bessel,
  sample,
  anchored,
  fold,
  estimate,
  encode,
  linear,
  measure,
  stats,
  seat,
  targetGap,
  grams,
  data,
} from "../../web/app/gallium/loupe/desk/model";
import {
  book,
  gas,
  limits,
  sweep,
  sat,
  guide,
  plate,
  coil,
  choose,
  defaults,
} from "../../web/app/gallium/loupe/seal/model";
import { pathAt, packs, defaultView, visible } from "../../web/app/gallium/loupe/seal/pack";
import view from "../../web/app/gallium/loupe-view.json";
import masks from "../../web/app/gallium/loupe-mask.json";
describe("확대경과 접은 거울", () => {
  it("기준면과 두 초점의 교환 관계", () => {
    const q = bessel(sample)!;
    expect(q.f).toBeCloseTo(100, 3);
    expect(q.thin).toBeGreaterThan(100.8);
    expect(q.gap).toBeCloseTo(2.751, 3);
    expect(q.lo).toBeLessThan(q.f);
    expect(q.hi).toBeGreaterThan(q.f);
    const a = anchored(sample, true)!,
      b = anchored(sample, false)!;
    expect(a.scale * b.scale).toBeCloseTo(1, 6);
    expect(a.line).toBeCloseTo(q.f, 6);
    expect(targetGap).toBeCloseTo(50.31, 2);
    expect(bessel([550, 150, 402, 1])?.consistent).toBe(false);
    for (const values of [
      [550, 280, 280, 1],
      [550, 125, 560, 1],
      [650, NaN, 350, 1],
      [55, 4, 9, 8],
      [50, 1, 45, 0],
    ])
      expect(bessel(values)).toBeUndefined();
  });
  it("모든 각도에서 같은 경로와 필름 조건을 사용한다", () => {
    expect(data.rows).toHaveLength(11 * 9 * 7);
    for (const a of data.angles)
      for (const t of data.turn)
        for (const n of data.ratios) {
          const v = fold(a, t, n);
          expect(v.raw).toBeGreaterThan(v.power);
          expect(v.worst).toBeGreaterThanOrEqual(v.ghost);
          expect(v.both).toBeGreaterThanOrEqual(v.maxExtra);
        }
    expect(fold(67, 5, 50).both).toBeGreaterThan(0.01);
    expect(fold(67, 5, 100).both).toBeLessThan(0.01);
    expect(fold(67, 0, 100).ghost).toBeCloseTo(0.002008, 6);
    expect(seat(67, 450).z).toBeCloseTo(394.394, 3);
    expect(() => fold(62, 0, 100)).toThrow();
  });
  it("영상을 만든 형상과 독립 윤곽의 공통 영역", () => {
    expect(masks).toHaveLength(6);
    for (const m of masks) {
      expect(m.overlap).toBeGreaterThan(0.9979);
      expect(m.maximum).toBeLessThanOrEqual(1);
    }
    expect(Math.max(...masks.map((m) => m.flatMax))).toBeGreaterThan(4);
    expect(view.targets.find((r) => r.d === 350 && r.gap === 44)?.mag).toBeCloseTo(1.96963, 5);
    expect(view.sweep.map((r) => r.length)).toEqual([25, 25]);
  });
  it("견적이 없거나 0일 때 완제품 합계를 만들지 않는다", () => {
    for (const q of [null, 0]) {
      const v = estimate(1, true, false, 7000, 3000, 5000, 50000, q)!;
      expect(v.parts).toEqual(5200);
      expect(v.trial).toEqual(15200);
      expect(v.free).toEqual(29800);
      expect(v.all).toBeNull();
    }
    expect(estimate(1, true, false, 7000, 3000, 5000, 50000, 25000)?.all).toBe(45200);
    expect(estimate(0, false, true, -1, 0, 0, 50000, null)).toBeUndefined();
    expect(grams).toBeCloseTo(0.21044482, 8);
  });
});
describe("사진의 측정 범위", () => {
  const pins = [1, 4, 7].map((x) => ({ x, y: 1 }));
  function image(levels: number[]) {
    const data = new Uint8ClampedArray(9 * 3 * 4);
    for (let i = 0; i < 27; i++) {
      const v = encode(levels[Math.floor((i % 9) / 3)]);
      data.set([v, v, v, 255], 4 * i);
    }
    return { data, width: 9, height: 3 };
  }
  it("세 구역에서 sRGB를 역변환하고 배경을 뺀다", () => {
    for (let b = 0; b < 256; b++) expect(encode(linear(b / 255))).toBe(b);
    const img = image([0.04, 0.74, 0.11]);
    expect(measure(img, pins, 1).ratio).toBeCloseTo(0.1, 2);
    expect(stats(img, pins[2], 1)?.n).toBe(9);
  });
  it("교차·끝값·노이즈·범위 밖은 보류한다", () => {
    for (const v of [
      [0.01, 0.8, 0.01],
      [0.01, 0.8, 0.010001],
      [0.01, 0.8, 0.9],
      [0.01, 1, 0.07],
      [0, 0.8, 0.01],
      [0.01, 0.01, 0.01],
    ])
      expect(measure(image(v), pins, 1).ratio).toBeUndefined();
    const img = image([0.04, 0.74, 0.11]);
    expect(measure(img, [...pins.slice(0, 2), pins[1]], 1).ratio).toBeUndefined();
    expect(measure(img, pins, 2).ratio).toBeUndefined();
    img.data[0] = 244;
    expect(measure(img, pins, 1).ratio).toBeUndefined();
  });
});
describe("열팽창, 산소와 밀봉 도면", () => {
  it("막의 끝점과 압력 부호를 보존한다", () => {
    expect(book.plates).toHaveLength(52);
    for (const p of book.plates) {
      const q = plate(p.kind, p.T);
      expect(q.profile.at(0)![1]).toBeCloseTo(0);
      expect(q.profile.at(-1)![1]).toBeCloseTo(0);
      expect(p.gas + p.pressure).toBeCloseTo(p.absolute, 3);
      expect(p.wall).toBeCloseTo(p.low + 0.65, 5);
      expect(Math.sign(p.total)).toBe(Math.sign(p.T - 25));
    }
    expect(plate("pair", 18).row.vm).toBeGreaterThan(12);
    expect(plate("wide", 18).row.vm).toBeLessThan(4);
    expect(() => plate("wide", 33)).toThrow();
  });
  it("산소 잔량과 누적 공급을 구분한다", () => {
    expect(book.wet).toHaveLength(64);
    for (const p of book.wet) {
      expect(p.idle).toHaveLength(7);
      expect(p.sink.every((v, j) => v >= 0 && (!j || v >= p.sink[j - 1]))).toBe(true);
    }
    expect(gas("steel", "saturated", 0).idle[3].o).toBeCloseTo(sat, 5);
    expect(gas("steel", "air", 5).idle.at(-1)?.o).toBe(0);
    expect(gas("steel", "bond", 5).idle[3].o).toBeGreaterThan(0);
    expect(limits("air", 0.02).feasible).toBe(1);
    expect(limits("air", 0.03).feasible).toBe(0);
    expect(limits("sealed", 0).maxLeak).toBeGreaterThan(limits("air", 0).maxLeak);
    expect(guide).toBeCloseTo(sweep.limit, 8);
    expect(coil(2, 0.15, 0).at30).toBeLessThan(coil(2, 0.4, 0).at30);
    expect(coil(2, 0.15, 5).at30).toBeGreaterThan(coil(2, 0.4, 5).at30);
  });
  it("거리 최적화에서 허용차와 산소 누설을 따로 적용한다", () => {
    expect(sweep.series).toHaveLength(2052);
    expect(choose(defaults).pass).toBe(0);
    const full = { ...defaults, depth: 3 };
    const v = choose(full);
    expect(v.options.length).toBe(51);
    expect(v.chosen?.size).toBe(36);
    expect(v.chosen?.r).toBe(0.625);
    expect(v.chosen?.ok).toBe(true);
    expect(v.chosen?.high).toBeCloseTo(0.262297, 5);
    expect(choose({ ...full, fill: 1 }).pass).toBe(0);
    expect(choose({ ...full, year: true }).pass).toBe(0);
    expect(choose({ ...full, fill: 2 }).chosen?.t).toBe(1);
    expect(choose({ ...full, pressure: 100, speed: 2 }).chosen).toBeUndefined();
    expect(choose({ ...full, tolerance: false, d: 2, ambient: 0 }).chosen?.size).toBe(1);
  });
  it("3D 통로의 중심선은 매 층 끊김 없이 막까지 닿는다", () => {
    for (const p of Object.values(packs)) {
      expect(pathAt(0, p.turns)).toEqual({ x: 6, y: 7, z: -0, level: -1 });
      const final = pathAt(p.length, p.turns);
      expect(final.y).toBeCloseTo(10.35 + 2.5 * p.turns, 6);
      expect(Math.hypot(final.x, final.z)).toBeCloseTo(6);
      expect(Math.abs(p.delta) / p.model).toBeLessThan(0.003);
      const names = Object.entries(p.order);
      expect(names.filter(([k, v]) => visible({ ...defaultView, stage: "solid" }, String(v[0]), k))).toHaveLength(
        p.parts,
      );
      for (let step = 0; step < p.turns; step++)
        expect(
          names.filter(([k, v]) => visible({ ...defaultView, stage: "pair", step }, String(v[0]), k)),
        ).toHaveLength(2);
      let last = pathAt(0, p.turns),
        error = 0;
      for (let k = 1; k <= 2000; k++) {
        const q = pathAt((p.length * k) / 2000, p.turns);
        error = Math.max(error, Math.hypot(q.x - last.x, q.y - last.y, q.z - last.z) - p.length / 2000);
        last = q;
      }
      expect(error).toBeLessThan(1e-8);
    }
  });
});
