import { bounds, H, envelope } from "../balance/intervals";
import scan from "../rim-board.json";
import variations from "../rim-board-variation.json";
import accumulated from "../rim-board-integral.json";
import flex from "../rim-board-flex.json";

export const { sizes, choices } = scan;
export const { distance } = variations;
export const bends = flex;
export const variants = variations.cases.map((v, i) => ({ ...v, idx: i, data: accumulated.square_um[i] }));
export type Trial = (typeof variants)[number];

export function conditions(gap: number, group = "all") {
  if (!Number.isFinite(gap)) throw RangeError("gap");
  const r = variants.filter(
    (z) => z.gap * 1000 <= gap + 1e-7 && (group === "all" || z.group === "base" || z.group === group),
  );
  if (!r.length || (group !== "all" && !r.some((z) => z.group === group))) throw RangeError("variant");
  return r;
}
export function implied(a: Trial[], q: number, r: number, mv: number, e: number) {
  if (!a.length || ![q, r, mv, e].every(Number.isFinite) || mv < 0 || e < 0) throw RangeError("reading");
  const residual = a.map((z) =>
    Math.max(0, Math.abs(q - z.alpha * r) - H({ ...z, signal: 0 }, mv) - (1 + Math.abs(z.alpha)) * e),
  );
  const mass = Math.min(...residual.map((w, i) => w / a[i].peak));
  const density = Math.min(...residual.map((w, i) => w / a[i].area));
  const signal = Math.min(...residual);
  const zero = envelope(
    a.map((z) => ({ ...z, signal: 0 })),
    r,
    mv,
    e,
  ).zero;
  return { mass, density, signal, zero };
}

export function screen(a: Trial[], gate: number, mv: number, e: number) {
  if (!(e >= 0 && Number.isFinite(e))) throw RangeError("terminal limit");
  const tests = distance.map((d, j) => {
    const out = bounds(
      a.map((z) => ({ ...z, signal: z.lower[j] })),
      gate,
      mv,
    );
    return { d, ...out };
  });
  return { tests, pass: tests.find((z) => z.e > e) };
}

export type Frame = { age: number; travel: number };
export function parse(text: string): Frame[] {
  const a = text
    .trim()
    .split(/\r?\n/)
    .map((row) => {
      const z = row.trim().split(/(?:\s*,\s*|\s+)/);
      if (z.length !== 2 || z.some((s) => !s || !Number.isFinite(+s)))
        throw RangeError("각 줄에 경과 시간과 이동 거리 두 숫자를 써 주세요.");
      return { age: +z[0], travel: +z[1] };
    });
  if (!a.length || a.length > 300) throw RangeError("한 번에 1~300줄을 넣을 수 있습니다.");
  return a;
}
export function history(
  a: Trial[],
  profile: Frame[],
  resolution: number,
  tau: number,
  lag: number,
  gate: number,
  mv: number,
) {
  if (
    !a.length ||
    !(resolution >= 0 && tau > 0 && lag >= 0) ||
    ![tau, resolution, lag].every(Number.isFinite) ||
    !profile.length
  )
    throw RangeError("입력 범위를 확인해 주세요.");
  let last = 0,
    lower = -resolution,
    sup = resolution;
  const frames = profile.map(({ age, travel }) => {
    if (!Number.isFinite(age) || !Number.isFinite(travel) || age <= last)
      throw RangeError("시간은 양수로, 현재에 가까운 시점부터 오름차순으로 입력하세요.");
    // All displacements share a noisy present radius. Bound the common
    // zero error jointly as well as each preceding pair for a receding edge.
    if (travel < lower - resolution)
      throw RangeError(
        "오차를 허용해도 뒤로 갈수록 접촉 반지름이 작아집니다. 다시 젖은 구간은 사용할 수 없습니다.",
      );
    last = age;
    lower = Math.max(lower, travel - resolution);
    sup = Math.min(sup, travel + resolution);
    if (sup < -resolution) throw RangeError("오차 범위를 벗어난 역방향 이동입니다.");
    return {
      age,
      travel,
      at: Math.min(Math.floor(Math.max(0, lower - resolution)), accumulated.um.length - 1),
      frac: Math.exp(-(age + lag) / tau),
    };
  });
  const reach = lower - Math.min(resolution, sup);
  const compatible = a.filter((z) => (z.old - z.r0) * 1000 >= reach - 0.001);
  if (!compatible.length)
    throw RangeError("이동 거리가 계산한 모든 접촉 폭을 넘습니다. 기판과 방울의 조건을 다시 정해야 합니다.");
  const rows = compatible.map((z) => {
    let last = 0,
      total = 0;
    for (const f of frames) {
      const slab = z.data[f.at];
      total += (slab - last) * f.frac;
      last = slab;
    }
    return { ...z, signal: total * 6e-6 };
  });
  return { rows, frames, lo: Math.min(...rows.map((z) => z.signal)), ...bounds(rows, gate, mv) };
}
export function uniform(interval: number, speed: number) {
  if (
    !(Number.isFinite(speed) && speed >= 0 && Number.isFinite(interval) && interval >= 1 && interval <= 300)
  )
    throw RangeError("speed");
  return Array.from({ length: Math.floor(300 / interval) }, (_, i) => ({
    age: (i + 1) * interval,
    travel: +(((i + 1) * interval * speed) / 1000).toFixed(6),
  }));
}
