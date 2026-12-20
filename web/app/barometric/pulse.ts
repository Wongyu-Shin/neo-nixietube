import { capacitive } from "../lab/model";

export type Stroke = {
  charge: number; // nC delivered by the source over a full stroke, before parallel leakage
  duration: number; // ms
  resistance: number; // GΩ
  extra: number; // pF across both terminals, including the source and instrument
  onset: number; // assumed gap voltages in V
  extinction: number;
};

export const reference: Stroke = {
  charge: 2,
  duration: 100,
  resistance: 100,
  extra: 5,
  onset: 200,
  extinction: 100,
};

// Uncharged walls. During the stroke, replace the source by a rectangular current pulse.
// During the much faster first discharge the source and leak carry negligible charge.
export function firstPulse(s: Stroke) {
  if (
    ![s.duration, s.resistance, s.onset].every((x) => Number.isFinite(x) && x > 0) ||
    ![s.extra, s.charge, s.extinction].every((x) => Number.isFinite(x) && x >= 0) ||
    s.extinction >= s.onset
  )
    throw new RangeError("입력 범위와 소호 전압을 확인하세요.");
  const { cw, cg, cs, total } = capacitive(300, 1.5, 8, s.extra, s.charge, s.onset);
  const wallPair = cw / 2;
  const fraction = cs / cg;
  const tau = total * s.resistance; // pF × GΩ = ms
  const limit = ((1000 * s.charge) / s.duration) * s.resistance * fraction; // nA × GΩ = V
  const gapAt = (ms: number) => -limit * Math.expm1(-ms / tau);
  const ceiling = gapAt(s.duration);
  const hits = ceiling >= s.onset;
  const time = hits ? Math.min(s.duration, -tau * Math.log1p(-s.onset / limit)) : null;
  const gap = Math.min(ceiling, s.onset);
  const terminal = gap / fraction;
  // At fixed terminal charge the return path consists of the two walls and Cp in series.
  const seenByGap = cg + (wallPair * s.extra) / (wallPair + s.extra);
  const after = hits ? s.extinction : gap;
  const terminalAfter = terminal - (wallPair * (gap - after)) / (wallPair + s.extra);
  const transferred = seenByGap * (gap - after); // pC
  const released = (transferred * (gap + after)) / 2000; // nJ
  const stored = (total * terminal ** 2) / 2000;
  return { gapAt, time, ceiling, terminal, terminalAfter, tau, transferred, released, stored };
}

// Compare points on a fabrication/measurement budget. At a given onset and extinction,
// more Cp gives more pulse energy but reduces voltage. Allow some stroke variation.
export function chargeMargin(s: Stroke) {
  const points = Array.from({ length: 60 }, (_, i) => {
    const extra = (i + 1) / 2;
    const nominal = firstPulse({ ...s, extra });
    const stable = firstPulse({ ...s, extra, charge: 0.8 * s.charge }).time !== null;
    return { extra, energy: nominal.released, stable };
  });
  return { points, best: points.filter((x) => x.stable).at(-1) };
}

// Isotropic point source, detector facing it. d >= 10 mm; area small relative to d².
// nJ × 10^-6 (ppm) × A/W = fC. Transmission and responsivity are assumed.
export function opticalSignal(energy: number, ppm: number, distance: number, noise: number) {
  const fraction = 7.5 / (4 * Math.PI * distance ** 2);
  const detectorCharge = energy * ppm * fraction * 0.5 * 0.3;
  const requiredPPM = energy > 0 ? (5 * noise) / (energy * fraction * 0.5 * 0.3) : null;
  return { fraction, detectorCharge, requiredPPM };
}
