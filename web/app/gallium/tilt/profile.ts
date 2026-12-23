import { rms, minus, type Matrix } from "./decode";
const pixels = 180,
  samples = 2 * pixels,
  cols = 36;
const names = (n: number, base: string) => Array.from({ length: n }, (_, i) => base + i);
const table = "arm,pixel,q0,q1,q2,q3,q4,q5,q6,q7,q8," + names(27, "t").join(",");
const header = "arm,pixel,blank,trial";
export function lineSheet(zero: Matrix, signal: Matrix) {
  return (
    [header, ...signal.flatMap((d, k) => d.map((v, i) => ["AB"[k], i, zero[k][i], v].join(",")))].join("\n") + "\n"
  );
}
function read(raw: string, basis: boolean) {
  const list = raw
    .trim()
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  if (list.shift() !== (basis ? table : header) || list.length !== samples)
    throw Error("예제 머리글과 A 180행, B 180행이 필요합니다.");
  return list.map((s, i) => {
    const [ch, j, ...args] = s.split(",").map((t) => t.trim());
    if (ch !== "AB"[Math.floor(i / pixels)] || String(i % pixels) !== j || args.length !== (basis ? cols : 2))
      throw Error(i + 2 + "행의 경로, 위치 번호, 열 수 또는 행 순서가 다릅니다.");
    const input = args.map((a) => Number(a));
    if (
      args.some(
        (v, k) =>
          !v ||
          !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(v) ||
          !Number.isFinite(input[k]) ||
          (!basis && !(input[k] > 0 && input[k] < 1)),
      )
    )
      throw Error(i + 2 + "행의 수치가 잘못되었습니다. 밝기에는 0과 1 사이의 선형값만 쓸 수 있습니다.");
    return input;
  });
}
export const basisTable = (raw: string) => read(raw, true);
export function rowFit(a: Matrix, raw: string, coating = true, penalty = 0.05) {
  if (raw.length > 45000) throw Error("45,000자 이내의 예제 형식만 사용할 수 있습니다.");
  if (!Number.isFinite(penalty) || penalty < 0) throw Error("벌점의 크기를 확인하세요.");
  const y = read(raw, false).map(([b, t]) => 100 * (t - b));
  const m = coating ? cols : 9;
  const l = Array.from({ length: m }, () => Array<number>(m).fill(0));
  const x = Array<number>(m).fill(0);
  if (a.length !== samples || a.some((line) => line.length !== cols)) throw Error("교정 행렬의 크기가 맞지 않습니다.");
  for (let r = 0; r < samples; r++) {
    for (let i = 0; i < m; i++) {
      const v = a[r][i];
      x[i] += v * y[r];
      for (let j = 0; j <= i; j++) l[i][j] += v * a[r][j];
    }
  }
  // Solve (AᵀA + λ²I)x = Aᵀy. The supplied matrix has condition number < 9.
  for (let i = 0; i < m; i++) {
    l[i][i] += penalty * penalty;
    for (let j = 0; j <= i; j++) {
      let w = l[i][j];
      for (let k = 0; k < j; k++) w -= l[i][k] * l[j][k];
      if (i === j && !(w > 1e-14)) throw Error("독립적인 교정 열이 부족합니다.");
      l[i][j] = i === j ? Math.sqrt(w) : w / l[j][j];
    }
    for (let j = 0; j < i; j++) x[i] -= l[i][j] * x[j];
    x[i] /= l[i][i];
  }
  for (let i = m - 1; i >= 0; i--) {
    for (let j = i + 1; j < m; j++) x[i] -= l[j][i] * x[j];
    x[i] /= l[i][i];
  }
  const pred = a.map((row) => x.reduce((s, v, i) => s + v * row[i], 0));
  return { q: x.slice(0, 9), film: x.slice(9), residue: rms(minus(pred, y)), pred, y };
}
