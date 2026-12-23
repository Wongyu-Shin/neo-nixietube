import amp from "../vane-amp.json";
import record from "../vane-current.json";
import motion from "../vane-early.json";
export const design = record;
export const circuit = amp;
export const examples = motion.choices;
export const count = (key: string) => (key === "coin" ? 1 : 2);
export type Fit = (typeof record.grid)[number];
export const success = (j: Fit) => Math.max(j.maximum, j.bound) < 0.5 && j.peak < 2;
export const fit = (i: number, cap: number, drift: number, n: number) => {
  const d = design.grid.find(
    (a) => a.key === examples[i].key && a.c === cap && a.current === drift && a.n === n,
  )!;
  return { ...d, peak: d.peak + (Math.max(0, drift - 0.1) * 0.001 * d.duration) / d.c };
};
export const grid = (i: number, c: number, r: number) =>
  amp.grid.find((x) => x.key === examples[i].key && x.c === c && x.r === r)!;
export const seconds = (n: number) => {
  const a = Math.round(amp.sec[n - 1]);
  return Math.floor(a / 60) + "분 " + String(a % 60).padStart(2, "0") + "초";
};
export function demo(i: number, cap: number, rf: number, bias: number, q = 1, m = 40) {
  const t = amp.sec,
    src = examples[i];
  const rows = Array.from({ length: count(src.key) }, (_, j) => {
    const charge = t.map(
      (s, h) =>
        m * (src.Y[h * 2 + j][0] - src.Y[j][0]) + q * (src.Y[h * 2 + j][1] - src.Y[j][1]) + (s * bias) / 1000,
    );
    const v = [0],
      leak = [0],
      coarse = [0];
    for (let a = 1; a < t.length; a++) {
      const dt = t[a] - t[a - 1],
        target = (rf * (charge[a] - charge[a - 1])) / dt;
      v.push(v[a - 1] + (v[a - 1] - target) * Math.expm1(-dt / (rf * cap)));
      leak.push(charge[a] - cap * v[a]);
      coarse.push(coarse[a - 1] + (dt * (v[a - 1] + v[a])) / (2 * rf));
    }
    return { charge, v, leak, coarse };
  });
  const peak = Math.max(...rows.flatMap((x) => x.v.map(Math.abs)));
  return { rows, peak };
}
export const title = (key: string) => "seconds,R_V" + (key === "coin" ? "" : ",Q_V");
export function make(j: Fit, q = 1, bias = 20, tick = 16, round = true, uv = 62.5) {
  const bin = uv * 1e-6;
  const i = examples.findIndex((x) => x.key === j.key),
    r = 1000;
  const { rows } = demo(i, j.c, r, bias, q);
  const output = [title(j.key), rows.length === 1 ? "0,0" : "0,0,0"];
  const t = amp.sec;
  for (let a = 1; a < j.n; a++) {
    const dt = t[a] - t[a - 1],
      n = Math.ceil(dt * tick);
    for (let p = 1; p <= n; p++) {
      const h = (dt * p) / n;
      const v = rows.map((x) => {
        const target = (r * (x.charge[a] - x.charge[a - 1])) / dt;
        const value = x.v[a - 1] + (x.v[a - 1] - target) * Math.expm1(-h / (r * j.c));
        return (round ? Math.round(value / bin) * bin : value).toFixed(10);
      });
      output.push([(t[a - 1] + h).toFixed(9), ...v].join(","));
    }
  }
  return output.join("\n");
}
function centered(k: number[], t: number[]) {
  const center = t.reduce((s, x) => s + x, 0) / t.length;
  const u = t.map((x) => x - center),
    den = u.reduce((s, x) => s + x * x, 0);
  const kk = k.slice();
  for (let c = 0; c < 2; c++) {
    const m = t.reduce((s, _, h) => s + k[h * 2 + c], 0) / t.length;
    const b = t.reduce((s, _, h) => s + k[h * 2 + c] * u[h], 0) / den;
    t.forEach((_, h) => {
      kk[h * 2 + c] -= m + u[h] * b;
    });
  }
  return kk;
}
const number = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/;
export function estimate(j: Fit, raw: string, override?: number[]) {
  if (raw.length > 4000000) return { error: "표가 너무 큽니다. 4 MB 아래로 한 회차만 선택하세요." };
  const n = count(j.key),
    t = amp.sec.slice(0, j.n);
  const lines = raw.trim().split(/\r?\n/);
  const cols = (i: number) => lines[i].split(/,|\t/).map((x) => x.trim());
  if (cols(0).join(",") !== title(j.key)) return { error: "첫 줄은 " + title(j.key) + " 순서입니다." };
  if (lines.length < 3 || lines.length > 90000)
    return { error: "한 회차의 측정값을 2~89,999줄로 넣어 주세요." };
  const Q: number[][] = [Array(n).fill(0)];
  let v0: number[] = [],
    vprev: number[] = [],
    s = 0,
    peak = 0,
    maxStep = 0;
  const area = Array(n).fill(0);
  for (let a = 1; a < lines.length; a++) {
    const z = cols(a);
    if (z.length !== n + 1 || z.some((x) => !number.test(x) || !Number.isFinite(+x)))
      return { error: a + 1 + "행 숫자나 열 수를 확인하세요." };
    const v = z.slice(1).map(Number),
      time = Number(z[0]);
    peak = Math.max(peak, ...v.map(Math.abs));
    if (peak >= 2)
      return { error: a + 1 + "행에서 ±2 V 한계에 도달했습니다. 포화된 기록은 사용하지 않습니다." };
    if (a === 1) {
      if (time !== 0) return { error: "기록은 0초부터 시작해야 합니다." };
      vprev = v;
      v0 = v;
      continue;
    }
    const dt = time - s;
    maxStep = Math.max(maxStep, dt);
    if (dt <= 0 || dt > 0.062501)
      return { error: a + 1 + "행 시각이 증가하지 않거나 간격이 62.5 ms를 넘습니다." };
    while (Q.length < t.length && t[Q.length] <= time + 1e-8) {
      const h = Math.min(dt, t[Q.length] - s);
      const q = v.map((x, c) => {
        const z = vprev[c] + ((x - vprev[c]) * h) / dt;
        return j.c * (z - v0[c]) + (area[c] + 0.5 * h * (vprev[c] + z)) / 1000;
      });
      Q.push(q);
    }
    for (let c = 0; c < n; c++) area[c] += 0.5 * dt * (vprev[c] + v[c]);
    vprev = v;
    s = time;
  }
  if (Q.length !== t.length || Math.abs(s - t.at(-1)!) > 0.062501)
    return {
      error: "선택한 " + j.n + "개 시각을 포함하고 " + t.at(-1) + "초에서 한 표본 이내로 끝나야 합니다.",
    };
  const k = centered(override ?? j.k, t);
  const out = Q.reduce((total, q, h) => total + q[0] * k[2 * h] + (q[1] ?? 0) * k[2 * h + 1], 0);
  return { value: out, rows: lines.length - 1, peak, maxStep, Q };
}
