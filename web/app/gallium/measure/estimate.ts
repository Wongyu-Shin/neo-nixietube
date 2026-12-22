import paired from "../paired.json";
import gate from "../gate.json";

export type Scenario = keyof typeof paired.matrix;
export type Trace = [number[], number[]];
export const positions = Array.from({ length: 41 }, (_, i) => i / 2 - 10);
export const header = "x_mm,A_pC,B_pC";
export function parse(text: string): Trace {
  const lines = text
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  if (lines[0]?.trim() !== header) throw Error("첫 줄을 " + header + " 로 맞춰 주세요.");
  if (lines.length !== positions.length + 1) throw Error("머리글과 41개 위치의 행이 필요합니다.");
  const a: number[] = [],
    b: number[] = [];
  for (let i = 0; i < positions.length; i++) {
    const parts = lines[i + 1].split(",").map((s) => s.trim());
    if (parts.length !== 3 || parts.some((s) => !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[Ee][-+]?\d+)?$/.test(s)))
      throw Error(i + 2 + "행에 빈칸이나 숫자가 아닌 값이 있습니다.");
    const [x, y, z] = parts.map(Number);
    if (x !== positions[i]) throw Error(i + 2 + "행의 위치는 " + positions[i] + " mm여야 합니다.");
    if (![y, z].every((v) => Number.isFinite(v) && Math.abs(v) <= 1e9))
      throw Error(i + 2 + "행에서 pC 단위를 확인하세요.");
    a.push(y);
    b.push(z);
  }
  return [a, b];
}
export function exportTrace(data?: Trace) {
  return (
    header +
    "\n" +
    positions.map((x, i) => [x, ...(data ? [data[0][i], data[1][i]] : ["", ""])].join(",")).join("\n") +
    "\n"
  );
}
export function predict(q0: number, transfer: number, scenario: Scenario = "nominal"): Trace {
  return paired.matrix[scenario].map((c) => c.map(([pre, fresh]) => q0 * pre + transfer * fresh)) as Trace;
}
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
const norm = (a: number[]) => Math.sqrt(dot(a, a));
export const center = (a: number[]) => {
  const mean = a.reduce((s, x) => s + x, 0) / a.length;
  return a.map((x) => x - mean);
};
const a = predict(1, 0).flat(),
  b = predict(0, 1).flat();
const aa = dot(a, a),
  ab = dot(a, b),
  bb = dot(b, b);
export function estimate(measured: Trace) {
  if (
    measured.length !== 2 ||
    measured.some((c) => c.length !== positions.length || !c.every(Number.isFinite))
  )
    throw Error("두 채널의 길이와 값을 확인하세요.");
  const channels = measured.map(center) as Trace;
  const y = channels.flat();
  const pre = (dot(y, a) * bb - dot(y, b) * ab) / (aa * bb - ab * ab);
  const estimates = paired.weights.map((w) => dot(y, w.flat()));
  const fitted = predict(pre, estimates[0]);
  const residual = y.map((u, i) => u - a[i] * pre - b[i] * estimates[0]);
  const rms = norm(residual) / Math.sqrt(y.length);
  return {
    pre,
    estimates,
    channels,
    fitted,
    rms,
    window: dot(y, gate.weights[0]),
    relative: norm(y) > 1e-9 ? norm(residual) / norm(y) : null,
  };
}
export function sensitivities(group: "held" | "train") {
  return paired.weights.map((_, i) => {
    const values = paired[group].map((k) => paired.cases[k as Scenario][i]);
    return {
      leak: Math.max(...values.map((r) => Math.abs(r[0]))),
      gainMin: Math.min(...values.map((r) => r[1])),
      gainMax: Math.max(...values.map((r) => r[1])),
    };
  });
}
