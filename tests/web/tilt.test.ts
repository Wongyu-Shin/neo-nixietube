import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import inv from "../../web/app/gallium/tilt/inverse.json";
import modal from "../../web/app/gallium/tilt/modal.json";
import prof from "../../web/app/gallium/tilt/profiles.json";
import dose from "../../web/app/gallium/tilt/dose.json";
import skin from "../../web/app/gallium/tilt/skin.json";
import { basisTable, lineSheet, rowFit } from "../../web/app/gallium/tilt/profile";
import {
  gap,
  decode,
  trained,
  gains,
  rms,
  minus,
  mean,
  reader,
  sheet,
  repeats,
  type Arms,
} from "../../web/app/gallium/tilt/decode";
const src = inv.data;
const raw = (trial = src.truth.pair) =>
  sheet({ blank: src.blank.pair, trial, plus: src.plus.pair, minus: src.minus.pair });
const basis = basisTable(readFileSync(new URL("../../web/public/lab/metal-tilt-basis.csv", import.meta.url), "utf8"));
describe("유리에 남은 전하를 두 반사광의 밝기로 추정", () => {
  it("아홉 점의 75가지 광선 조합을 독립 역변환과 대조", () => {
    for (const rec of inv.metrics) {
      const row = src[rec.key as keyof typeof src];
      const d = decode(gap(row.pair), inv.kernel, rec.arms as Arms);
      expect(rms(minus(d.q, row.q))).toBeCloseTo(rec.rmse, 8);
      expect(d.both).toBeCloseTo(rec.both, 8);
      expect(d.used).toBeCloseTo(rec.used, 8);
    }
    for (const { a, b, mode } of gains(inv.kernel)) {
      expect(a).toBeCloseTo(inv.amp[0][mode], 10);
      expect(b).toBeCloseTo(inv.amp[1][mode], 10);
    }
  });
  it("파동과 광선의 검증 입력과 교정표를 독립적으로 교환", () => {
    for (const rec of modal.test) {
      const signal = modal[rec.sensor as "wave" | "ray"][rec.key as "truth" | "mix" | "fold" | "six"];
      const k = modal[rec.cal as "wave" | "ray"];
      const d = decode(signal.value, trained(k.plus.value, k.minus.value, 0.3), rec.arms as Arms);
      expect(rms(minus(d.q, signal.q))).toBeCloseTo(rec.rmse, 9);
      expect(d.used).toBeCloseTo(rec.used, 9);
    }
  });
  it("고립 금속의 평균 모드와 묽은 신호를 구별", () => {
    const a = reader(raw(src.free.pair), 0.3, true),
      b = reader(raw(src.free0.pair), 0.3, true);
    expect(mean(a.q)).toBeCloseTo(0, 10);
    expect(rms(minus(a.q, b.q))).toBeLessThan(1e-8);
    expect(mean(reader(raw(src.mean.pair), 0.3, false).q)).toBeGreaterThan(4.5);
    expect(mean(reader(raw(src.mean.pair), 0.3, true).q)).toBeCloseTo(0, 9);
  });
  it("잘린 밝기와 누락·중복·약한 교정·수식은 거부", () => {
    const text = raw(),
      rows = text.trim().split("\n");
    const good = reader("\uFEFF" + text.replaceAll("\n", "\r\n"), 0.3, false);
    expect(rms(minus(good.q, src.truth.q))).toBeCloseTo(0.0924, 4);
    for (const s of [
      text.slice(100),
      text + rows[1],
      text.replace(rows[1], rows[2]),
      ...["", "0", "1", "NaN", "=5", "1.", "0xff", "2e999"].map((x) => text.replace(/blank,0,[^,]+/, "blank,0," + x)),
    ]) {
      expect(() => reader(s, 0.3, false)).toThrow();
    }
    expect(() => reader(text, 0, false)).toThrow();
    expect(() =>
      reader(
        sheet({ blank: src.blank.pair, trial: src.blank.pair, plus: src.blank.pair, minus: src.blank.pair }),
        0.3,
        false,
      ),
    ).toThrow();
  });
  it("반 칸 보정 전후 72개 잔막 조건을 대조", () => {
    for (const row of skin.rows) {
      const s = skin.data.find((v) => v.key === row.key && v.film === row.film)!;
      const d = reader(raw(s.pair), 0.3, false, 4, !!row.align);
      expect(rms(minus(d.q, src[row.key as keyof typeof src].q))).toBeCloseTo(row.error, 8);
      expect(d.both).toBeCloseTo(row.rms, 8);
    }
  });
  it("두 줄을 전부 쓰면 Python 계산과 반올림 한계 안에서 일치", () => {
    for (const line of prof.data) {
      const s = lineSheet(prof.data[0].line, line.line);
      const p = rowFit(basis, s);
      expect(rms(minus(p.q, line.pred))).toBeLessThan(0.00001);
      expect(rms(minus(p.film, line.glass))).toBeLessThan(0.00001);
      expect(p.residue).toBeLessThanOrEqual(rowFit(basis, s, false).residue + 0.0001);
      expect(rowFit(basis, s, false).film.length).toBe(0);
    }
  });
  it("가로 한 줄의 위치 누락·순서와 과노출을 검출", () => {
    const v = prof.data[0].line,
      s = lineSheet(v, v);
    for (const bad of [
      s.replace("A,0", "B,0"),
      s.replace("A,1,", "A,0,"),
      s.replace(/A,1,[^,]+/, "A,1,1"),
      s + "\nB,1,.5,.5",
      s.replace("blank", "empty"),
    ])
      expect(() => rowFit(basis, bad)).toThrow();
    expect(() => rowFit([], s)).toThrow();
  });
  it("반복 계획은 각 무늬마다 반올림하며 촬영 수를 과소평가하지 않는다", () => {
    for (const r of dose.counts) {
      expect(repeats(r.isolated, 0.1)).toBe(r.cycles);
      expect(repeats(r.initial, 0.1)).toBe(r.point);
    }
    expect(() => repeats(0.1, 0)).toThrow();
  });
});
