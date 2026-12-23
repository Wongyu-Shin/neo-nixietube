export type Matrix = number[][];
export type Pair = number[][][];
export type Arms = "A" | "B" | "AB";
export const N = 9;

const circle = 2 * Math.PI;
export const points = Array.from({ length: N }, (_, i) => i);
export const bands = points.slice(0, 5);
export function mean(x: number[]) {
  return x.reduce((a, b) => a + b, 0) / x.length;
}
export function rms(x: number[]) {
  return Math.sqrt(mean(x.map((v) => v * v)));
}
export function minus(x: number[], y: number[]) {
  return x.map((v, i) => v - y[i]);
}
export function gap(p: Pair, align = false): Matrix {
  return p.map((side) => {
    const raw = side.map((row) => row[1]);
    const right = align
      ? inverse(
          fft(raw).map(({ x, y }, m) => {
            const phase = (-Math.PI * (m <= 4 ? m : m - N)) / N;
            return { x: x * Math.cos(phase) - y * Math.sin(phase), y: x * Math.sin(phase) + y * Math.cos(phase) };
          }),
        )
      : raw;
    return side.map((v, i) => 50 * (v[0] - right[i]));
  });
}
export function labels(i: number) {
  return i === 0 ? "평균" : (1.8 / i).toFixed(2) + " mm";
}
type Complex = { x: number; y: number };
function fft(signal: number[]): Complex[] {
  return points.map((m) => {
    let x = 0,
      y = 0;
    for (const i of points) {
      x += signal[i] * Math.cos((circle * m * i) / N);
      y -= signal[i] * Math.sin((circle * m * i) / N);
    }
    return { x, y };
  });
}
function inverse(data: Complex[]) {
  return points.map((i) =>
    mean(data.map(({ x, y }, m) => x * Math.cos((circle * m * i) / N) - y * Math.sin((circle * m * i) / N))),
  );
}
export function gains(kernel: Matrix) {
  const [a, b] = kernel.map(fft);
  return bands.map((i) => ({ mode: i, a: Math.hypot(a[i].x, a[i].y), b: Math.hypot(b[i].x, b[i].y) }));
}
export function trained(p: Matrix, m: Matrix, step: number) {
  return p.map((side, j) => minus(side, m[j]).map((v) => v / (2 * step)));
}
export function forward(q: number[], kernel: Matrix): Matrix {
  return kernel.map((h) => points.map((j) => q.reduce((a, v, i) => a + v * h[(j - i + N) % N], 0)));
}
export function decode(y: Matrix, kernel: Matrix, arms: Arms = "AB", ridge = 0.025, band = 4, unknown = false) {
  const h = kernel.map(fft),
    f = y.map(fft),
    use = arms === "AB" ? [0, 1] : [arms === "A" ? 0 : 1];
  const spectrum = points.map((i) => {
    if ((i === 0 && unknown) || Math.min(i, N - i) > band) return { x: 0, y: 0 };
    let x = 0,
      im = 0,
      z = ridge * ridge;
    for (const j of use) {
      const m = h[j][i],
        a = f[j][i];
      x += a.x * m.x + a.y * m.y;
      im += a.y * m.x - a.x * m.y;
      z += m.x * m.x + m.y * m.y;
    }
    if (z < 1e-16) throw Error("이 무늬에 대한 교정 응답이 없습니다.");
    return { x: x / z, y: im / z };
  });
  const q = inverse(spectrum);
  const predicted = forward(q, kernel);
  const residue = y.map((x, i) => minus(x, predicted[i]));
  return { q, predicted, residue, both: rms(residue.flat()), used: rms(use.flatMap((i) => residue[i])) };
}
const header = "role,index,A_L,A_R,B_L,B_R";
const roles = ["blank", "plus", "minus", "trial"] as const;
type Records = Record<(typeof roles)[number], Pair>;
export function sheet(b: Records) {
  return (
    [
      header,
      ...roles.flatMap((role) => points.map((n) => [role, n, ...b[role][0][n], ...b[role][1][n]].join(","))),
    ].join("\n") + "\n"
  );
}
export function reader(raw: string, step: number, unknown: boolean, band = 4, align = false) {
  if (raw.length > 40000) throw Error("40,000자 이내의 CSV만 사용할 수 있습니다.");
  const rows = raw
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  if (rows.shift() !== header || rows.length !== 4 * N) throw Error("예제와 같은 머리글과 36개 행이 필요합니다.");
  if (!Number.isFinite(step) || step <= 0 || step > 10) throw Error("교정 입력은 0보다 크고 10 µC/m² 이하여야 합니다.");
  const values = {} as Records;
  const seen = new Set<string>();
  for (const role of roles) values[role] = [[], []];
  rows.forEach((line, i) => {
    const [name, n, ...sample] = line.split(",").map((v) => v.trim());
    const role = roles.find((k) => k === name);
    const key = name + "/" + n;
    if (!role || !/^[0-8]$/.test(n) || sample.length !== 4 || seen.has(key))
      throw Error(i + 2 + "행의 구분, 열 수, 위치 번호와 중복 여부를 확인하세요.");
    if (sample.some((v) => !/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(v) || !(Number(v) > 0 && Number(v) < 1)))
      throw Error(i + 2 + "행의 밝기는 0과 1 사이의 선형값이어야 합니다. 양 끝의 잘린 값은 제외하세요.");
    seen.add(key);
    values[role][0][Number(n)] = sample.slice(0, 2).map(Number);
    values[role][1][Number(n)] = sample.slice(2).map(Number);
  });
  const zero = gap(values.blank, align);
  const adjust = (key: keyof Records) => gap(values[key], align).map((line, i) => minus(line, zero[i]));
  const [plus, minusRow, y] = [adjust("plus"), adjust("minus"), adjust("trial")];
  const kernel = trained(plus, minusRow, step);
  const gain = gains(kernel)
    .filter((p) => p.mode <= band && (p.mode > 0 || !unknown))
    .map((p) => Math.hypot(p.a, p.b));
  if (gain.some((g) => !Number.isFinite(g) || g <= 0.025))
    throw Error(
      "남길 무늬 중 교정 이득이 0.025 이하인 항목이 있습니다. 교정 진폭, 두 경로, 위치와 단위를 다시 확인하세요.",
    );
  const even = rms(plus.flatMap((line, i) => line.map((v, j) => (v + minusRow[i][j]) / 2)));
  const size = rms(plus.flatMap((line, i) => line.map((v, j) => (v - minusRow[i][j]) / 2)));
  return { kernel, gain: Math.min(...gain), even: even / size, ...decode(y, kernel, "AB", 0.025, band, unknown) };
}

export function repeats(noise: number, target: number) {
  if (!Number.isFinite(noise + target) || target <= 0 || noise < 0) throw Error("반복 횟수를 계산할 수 없습니다.");
  return Math.max(1, Math.ceil((noise / target) ** 2));
}
