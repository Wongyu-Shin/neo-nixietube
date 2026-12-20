import { scoreClip } from "../../web/app/barometric/flashes";
import { describe, expect, it } from "vitest";
import { chargeMargin, firstPulse, opticalSignal, reference } from "../../web/app/barometric/pulse";
import { capacitive } from "../../web/app/lab/model";

describe("무수은 셀의 첫 펄스", () => {
  it("누설이 사라질 때 정전기 계산과 일치한다", () => {
    const s = { ...reference, resistance: 1e13, extra: 10 };
    const ideal = capacitive(300, 1.5, 8, s.extra, s.charge, s.onset);
    const calc = firstPulse(s);
    expect(calc.ceiling).toBeCloseTo(ideal.gas, 8);
    expect(calc.stored).toBeCloseTo(ideal.energy * 1000, 8);
    expect(calc.time).toBeNull();
    expect(calc.released).toBe(0);
  });
  it("첫 문턱 시각을 재현하고 계측기 부하 또는 누설로 점화가 사라진다", () => {
    const calc = firstPulse(reference);
    expect(calc.time).toBeGreaterThan(0);
    expect(calc.time).toBeLessThan(reference.duration);
    expect(calc.gapAt(calc.time!)).toBeCloseTo(reference.onset, 8);
    for (const edit of [{ extra: 15 }, { resistance: 10 }, { duration: 1000 }, { charge: 0 }]) {
      const off = firstPulse({ ...reference, ...edit });
      expect(off.time).toBeNull();
      expect(off.transferred).toBe(0);
      expect(off.terminalAfter).toBe(off.terminal);
    }
  });
  it("외부 전하를 보존하고 유리·가스·기생 용량의 에너지 감소만큼만 방전한다", () => {
    for (const extra of [0, 0.5, 5, 10, 30]) {
      const s = { ...reference, extra, charge: 10 };
      const { cw, cg } = capacitive(300, 1.5, 8, extra, s.charge, s.onset);
      const r = firstPulse(s);
      expect(r.time).not.toBeNull();
      const charge = (v: number, gap: number) => extra * v + (cw / 2) * (v - gap);
      const energy = (v: number, gap: number) =>
        (extra * v ** 2 + (cw / 2) * (v - gap) ** 2 + cg * gap ** 2) / 2000;
      expect(charge(r.terminal, s.onset)).toBeCloseTo(charge(r.terminalAfter, s.extinction), 8);
      const before = energy(r.terminal, s.onset);
      const after = energy(r.terminalAfter, s.extinction);
      expect(before).toBeCloseTo(r.stored, 8);
      expect(before - after).toBeCloseTo(r.released, 8);
      expect(after).toBeGreaterThan(0);
      if (extra === 0) expect(r.transferred).toBeCloseTo(cg * (s.onset - s.extinction), 8);
    }
  });
  it("전하가 20% 줄어도 문턱에 닿는 점 중 에너지가 가장 큰 후보를 고른다", () => {
    const { points, best } = chargeMargin(reference);
    expect(points).toHaveLength(60);
    expect(best?.energy).toBe(Math.max(...points.filter((p) => p.stable).map((p) => p.energy)));
    expect(points.some((p) => !p.stable && p.energy > 0)).toBe(true);
    expect(chargeMargin({ ...reference, charge: 0 }).best).toBeUndefined();
  });
  it("신호가 거리의 제곱에 반비례하며 5σ에 필요한 광량을 역산한다", () => {
    const energy = 60,
      noise = 2;
    const close = opticalSignal(energy, 1000, 20, noise);
    const far = opticalSignal(energy, 1000, 40, noise);
    expect(close.detectorCharge / far.detectorCharge).toBeCloseTo(4);
    expect(opticalSignal(energy, close.requiredPPM!, 20, noise).detectorCharge).toBeCloseTo(5 * noise);
    expect(opticalSignal(0, 1000, 20, noise).requiredPPM).toBeNull();
  });
  it("소호 전압이 점화 전압보다 높거나 입력이 범위를 벗어나면 거부한다", () => {
    for (const edit of [{ extinction: 200 }, { duration: 0 }, { extra: -1 }, { resistance: NaN }])
      expect(() => firstPulse({ ...reference, ...edit })).toThrow(RangeError);
  });
});

describe("영상과 반전 시간 대조", () => {
  const turns = Array.from({ length: 20 }, (_, i) => 31 + i);
  const stamps = turns.join(", ");
  function clip(options: { cutoff?: number; clipped?: number; gap?: number; baseline?: number } = {}) {
    const rows: (number | string)[][] = [
      ["time_s", "sample", "reference", "difference", "saturated_fraction", "threshold", "baseline_s"],
    ];
    for (let i = 0; i <= (options.cutoff ?? 510); i++) {
      if (i === options.gap) continue;
      const high = [302, 310, 312, 315, 325, 332, 341, 342].includes(i);
      const diff = high ? 3 : i === 350 ? 2 : 0;
      rows.push([i / 10, 50 + diff, 50, diff, options.clipped === i ? 0.01 : 0, 2, options.baseline ?? 30]);
    }
    return "\ufeff" + rows.map((r) => r.map((x) => '"' + x + '"').join(",")).join("\r\n");
  }
  it("같은 반전의 여러 섬광과 오래 지속된 섬광은 한 번씩만 세고 문턱과 같은 밝기는 제외한다", () => {
    const r = scoreClip(clip(), stamps);
    expect(r.hits).toBe(4);
    expect(r.delays.slice(0, 5)).toEqual([0, 500, 200, 100, null]);
    expect(r.median).toBe(150);
    expect(r.outside).toBe(1);
  });
  it("30초 기준, 표본 공백, 포화, 마지막 0.5초를 검사한다", () => {
    expect(() => scoreClip(clip({ baseline: 3 }), stamps)).toThrow(/30초/);
    expect(() => scoreClip(clip({ gap: 312 }), stamps)).toThrow(/공백/);
    expect(() => scoreClip(clip({ clipped: 435 }), stamps)).toThrow(/포화/);
    expect(() => scoreClip(clip({ cutoff: 504 }), stamps)).toThrow(/마지막/);
  });
  it("조각난 파일, 겹치는 구간, 잘못된 시각을 거부한다", () => {
    expect(() => scoreClip("x,y\n1,2", stamps)).toThrow(/원본/);
    expect(() => scoreClip(clip(), [31.5, ...turns.slice(1)].join(" "))).toThrow(/간격/);
    expect(() => scoreClip(clip(), "30 31 32")).toThrow(/20개/);
  });
});
