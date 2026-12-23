import data from "../vane-time.json";
import live from "../vane-early.json";

export const run = data;
export const variants = data.trained;
export const labels = ["두 선 · 0.30 mm", "두 선 · 1.00 mm", "원판 한 선 · 0.30 mm"];
export const modes = ["기준 치수 · 직선 제거", "조건 변화 · 직선 제거", "조건 변화 · 곡선 제거"];
export const names = ["유리 안쪽 고리", "유리 안쪽 원판", "바깥 모사 분포", "바깥 중심", "바깥 최악 위치"];
export const first = live;
export const forRead = (i: number, early: boolean) => (early ? first.choices[i] : variants[i]);
export const point = (x: number) => (x * data.tau).toFixed(5);
const dot = (a: number[], b: number[]) => a.reduce((s, x, i) => s + x * b[i], 0);
export const order = (i: number) => variants[i].degree;
export function reading(
  i: number,
  method: number,
  metal: number,
  q: number,
  origin: number,
  drift: number,
  early = false,
) {
  const d = forRead(i, early);
  const k = d.summary[method].k;
  const outside = d.radius.map((_, j) => k.reduce((s, x, h) => s + x * d.dry[h][j], 0));
  const peak = outside.reduce((j, x, h) => (Math.abs(x) > Math.abs(outside[j]) ? h : j), 0);
  const values = d.Y.map((y, j) => {
    const time = run.times[Math.floor(j / 2)] / run.times.at(-1)!;
    const slope = j % 2 ? (d.key === "coin" ? 0 : -0.6) : 1;
    const add = time * time * drift * slope;
    return y[0] * metal + q * [y[1], y[3], y[2], y[4], d.dry[j][peak]][origin] + add;
  });
  const trace = values.map((a, j) => a - values[j % 2]);
  const count = q * (origin === 2 ? d.aliasTotal : 1);
  return { k, trace, y: dot(k, trace), h: d.radius[peak], dry: outside[peak], count };
}

export const header = (i: number) => "seconds,R_pC" + (i === 2 ? "" : ",Q_pC");
export function template(i: number, q = 1, metal = 40, tau = run.tau, spike = false, early = false) {
  const a = reading(i, order(i), metal, q, 0, 0, early);
  return [
    header(i),
    ...run.times.map((x, j) => {
      const v = a.trace.slice(j * 2, j * 2 + 2);
      if (spike && j === 9) v[0] += 6;
      return [(x * tau).toFixed(7), ...v.slice(0, i === 2 ? 1 : 2).map((z) => z.toFixed(9))].join(",");
    }),
  ].join("\n");
}
export function analyze(i: number, raw: string, tau: number, early = false) {
  const d = forRead(i, early);
  if (early && tau !== run.tau)
    return { error: "도착 시점 판독에서는 계산에 쓴 기준 시계를 유지해야 합니다." };
  if (!Number.isFinite(tau) || tau < 0.001 || tau > 1e9)
    return { error: "완화 시간은 0.001~10억 초로 적어 주세요." };
  if (raw.length > 16000) return { error: "표 머리와 정해진 24행만 붙여 넣으세요." };
  const rows = raw
    .trim()
    .split(/\r?\n/)
    .map((v) => v.split(/,|\t/).map((x) => x.trim()));
  const n = i === 2 ? 2 : 3;
  if (rows[0].join(",") !== header(i)) return { error: "첫 줄은 " + header(i) + " 순서입니다." };
  if (rows.length !== run.times.length + 1) return { error: "표 머리 아래 24줄이 필요합니다." };
  const ys: number[] = [];
  for (let j = 0; j < run.times.length; j++) {
    const r = rows[j + 1];
    if (
      r.length !== n ||
      r.some((s) => !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(s) || !Number.isFinite(Number(s)))
    )
      return { error: j + 2 + "번째 줄에서 숫자와 열 수를 확인하세요." };
    const t = +r[0];
    if (Math.abs(t - run.times[j] * tau) > Math.max(0.00000051, 1e-7 * Math.abs(t)))
      return { error: j + 2 + "번째 줄 시각이 이 계수표와 다릅니다." };
    if (r.slice(1).some((x) => Math.abs(+x) > 10000)) return { error: "pC 단위와 계측 범위를 확인하세요." };
    ys.push(+r[1], n === 3 ? +r[2] : 0);
  }
  // Center the trace before applying the stored projector. Every
  // estimator used here rejects a constant offset independently on R,Q.
  const u = ys.map((v, k) => v - ys[k % 2]);
  const filtered = u.map((_, k) =>
    d.highpass[Math.floor(k / 2)].reduce((s, x, j) => s + x * u[2 * j + (k % 2)], 0),
  );
  const peak = filtered.reduce((r, x, j) => Math.max(r, Math.abs(x) / d.envelope[j]), 0);
  const y = dot(d.fit, filtered);
  const errorMax = early ? first.choices[i].summary[d.degree].error : variants[i].summary[d.degree].largest;
  const lower = Math.max(-1, y - errorMax),
    upper = Math.min(1, y + errorMax);
  return {
    y,
    lower,
    upper,
    peak,
    ok: peak <= 1 + 1e-5 && lower <= upper,
    which: [-1, 0, 1].filter((v) => v >= lower && v <= upper),
    errorMax,
  };
}
export function rates(which: number) {
  const d = variants[which];
  return run.grid.filter((p) => p.key === d.key);
}
export function bounds(i: number) {
  return run.check.filter((x) => x.key === variants[i].key);
}
