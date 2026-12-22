import book from "../edge-light.json";
import { envelope, schedule, type Frame, type Spot } from "./model";

export const {
  bands: grids,
  check,
  replay,
  errors: deviations,
  rays,
  reference,
  config,
  hits,
  beams,
  frames,
  spec,
  bent,
} = book;
export type Coating = keyof typeof grids;
export const types: Record<Coating, string> = {
  near: "틈 0~3 · 막 3 nm",
  skin: "틈 0~3 · 막 2~4 nm",
  five: "틈 0~5 · 막 3 nm",
  wide: "틈 0~10 · 막 3 nm",
};
export type Setting = {
  key: Coating;
  angle: number;
  step: number;
  exposure: number;
  trans: number;
  eta: number;
  system: number;
  speed: number;
  lag: number;
  factor: number;
};
export const start: Setting = {
  key: "near",
  angle: 20,
  step: 5,
  exposure: 5,
  trans: 0.6,
  eta: 0.7,
  system: 0.0005,
  speed: 200,
  lag: 0,
  factor: 2,
};
export function readout({ q, u }: Spot, angle: number) {
  const a = (angle * Math.PI) / 90;
  return q * Math.cos(a) + u * Math.sin(a);
}
export function sample(s: Setting) {
  const list = frames.filter((v) => v.exposure === s.exposure && v.age % s.step === 0);
  if (
    !list.length ||
    ![5, 10, 15, 25].includes(s.step) ||
    s.exposure > s.step ||
    s.exposure < 1 ||
    ![s.trans, s.eta].every((v) => v > 0 && v <= 1)
  )
    throw RangeError("노출과 수광 조건을 확인하세요.");
  const scale =
    ((spec.aimed * 1e-6 * s.trans * s.eta * 625e-9) / (6.62607015e-34 * 299792458)) * s.exposure * 1e-6;
  const counts = Math.floor(scale * Math.min(...list.map((a) => a.through)));
  const dry = Math.floor(scale * reference.dry);
  return { counts, dry, line: list.map((a) => ({ age: a.age, q: readout(a, s.angle), u: 0 })) };
}
export function confidence(counts: number, dry: number, size: number) {
  if (![counts, dry, size].every((n) => Number.isSafeInteger(n) && n > 0))
    throw RangeError("각 검출 수는 1 이상의 정수여야 합니다.");
  return Math.sqrt(2 * Math.log((2 * size) / 0.05) * (1 / counts + 1.2 ** 2 / dry));
}
export function minimum(error: number, size: number, ratio: number) {
  if (
    !(
      error > 0 &&
      Number.isFinite(error) &&
      Number.isSafeInteger(size) &&
      size > 0 &&
      ratio > 0 &&
      Number.isFinite(ratio)
    )
  )
    throw RangeError("검출 수 조건");
  return Math.ceil((2 * Math.log((2 * size) / 0.05) * (1 + 1.2 ** 2 / ratio)) / error ** 2);
}
export function parse(t: string) {
  let age0 = -Infinity;
  const rows = t
    .trim()
    .split(/\r?\n/)
    .map((v, i) => {
      const fields = v.trim().split(/\s*,\s*|\s+/);
      const [age, q, n, r] = fields.map(Number);
      if (
        fields.length !== 4 ||
        fields.includes("") ||
        !Number.isFinite(age + q) ||
        Math.abs(q) > 3 ||
        ![n, r].every((a) => Number.isSafeInteger(a) && a > 0) ||
        age <= age0 ||
        (i === 0 && age !== 0)
      )
        throw RangeError(i + 1 + "번째 줄의 시간, 보정한 차이, 두 검출 수를 확인하세요.");
      age0 = age;
      return { age, q, u: 0, n, r };
    });
  if (rows.length < 2 || rows.length > 301) throw RangeError("현재를 포함해 2~301줄을 넣어 주세요.");
  return { line: rows, counts: Math.min(...rows.map((a) => a.n)), dry: Math.min(...rows.map((a) => a.r)) };
}
export function text(s: Setting) {
  const { line, counts, dry } = sample(s);
  return line.map((z) => [z.age, z.q.toFixed(8), counts, dry].join(", ")).join("\n");
}
function execute(s: Setting, line: Frame[], e: number) {
  const model = grids[s.key].find((z) => z.angle === s.angle);
  if (!model || ![1, 2].includes(s.factor) || !(s.system >= 0 && Number.isFinite(s.system) && s.exposure > 0))
    throw RangeError("가정과 표를 확인하세요.");
  const d = Int32Array.from([...model.lo, ...model.hi]);
  if (line.some((v, j) => j && v.age - line[j - 1].age < s.exposure))
    throw RangeError("같은 검출기에서 두 노출이 겹칩니다.");
  return schedule(d, e * s.factor, s.exposure, s.speed, line, s.lag, (l, p, b, t = 0) =>
    envelope(l, [p.q * 1e6], b, t),
  );
}
export function judge(s: Setting, custom?: { line: Frame[]; counts: number; dry: number }) {
  const { counts, dry, line } = custom ?? sample(s);
  const noise = confidence(counts, dry, line.length);
  const e = noise + s.system;
  return { counts, dry, noise, e, ...execute(s, line, e) };
}

export function threshold(s: Setting, tolerance = 0.05) {
  const data = sample(s);
  let low = 0,
    high = 0.2;
  for (let j = 0; j < 17; j++) {
    const system = (low + high) * 0.5;
    try {
      const result = execute(s, data.line, system);
      if (result.compare.e > tolerance) low = system;
      else high = system;
    } catch {
      high = system;
    }
  }
  const stat = low - s.system;
  if (!(stat > 0)) return null;
  const main = minimum(stat, data.line.length, data.dry / data.counts);
  return { limit: low, counts: main, dry: Math.ceil((main * data.dry) / data.counts) };
}
