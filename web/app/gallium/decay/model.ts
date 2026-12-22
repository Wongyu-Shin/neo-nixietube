const vacuum = 8.8541878188e-12;
const epsilon = 4.6;
export const defaultMode = { period: 200, speed: 10, rs: 1e13, glass: 1, backed: false };
export type Mode = typeof defaultMode;
const wavenumber = (um: number) => (2 * Math.PI * 1e6) / um;

export function separate({ period, speed, rs, glass, backed }: Mode) {
  if (![period, speed, rs, glass].every((v) => v > 0 && Number.isFinite(v)))
    throw Error("모든 물성은 양수여야 합니다.");
  const k = wavenumber(period);
  const t = Math.tanh((k * glass) / 1000);
  const y = backed ? epsilon / t : (epsilon * (1 + epsilon * t)) / (epsilon + t);
  const tau = (1000 * vacuum * rs * (1 + y)) / k;
  const d = (vacuum * rs * speed) / 1000;
  const r = (y - 1) / (y + 1);
  const gap = (1e6 * Math.asinh(Math.sqrt(d))) / k;
  const peakMs = gap / speed;
  function at(ms: number) {
    if (!(ms >= 0 && Number.isFinite(ms))) throw Error("이탈 이후의 시간을 입력하세요.");
    const a = (k * speed * ms) / 1e6;
    const p = -Math.expm1(-2 * a);
    // Integral of (1+Y)/(Y+coth(a)) from 0 to a.
    const exposure = Math.max(a - ((1 - r) / (2 * r)) * Math.log1p((r * p) / (1 - r)), 0);
    const charge = Math.exp(-exposure / (d * (1 + y)));
    const bare = p / (1 - r + r * p);
    return { charge, bare, field: bare * charge };
  }
  return { tau, gap, y, d, peakMs, peak: at(peakMs), at };
}

export const head = "period_um,time_ms,amplitude_mV";
const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
function linear(x: number[], y: number[]) {
  const mx = mean(x),
    my = mean(y);
  const xx = mean(x.map((v) => (v - mx) ** 2));
  if (!(xx > 0)) throw Error("같은 좌표가 반복됩니다.");
  const slope = mean(x.map((v, i) => (v - mx) * (y[i] - my))) / xx;
  const intercept = my - slope * mx;
  const errors = x.map((v, i) => y[i] - intercept - slope * v);
  const rmse = Math.sqrt(mean(errors.map((z) => z * z)));
  return { slope, intercept, rmse };
}

// Post-passage, one homogeneous glass slab with a grounded backplane.
// x [1/m] = k tanh(kd), y [S/m] = ε0 (εg + tanh kd) / τ.
function constants(period: number, glass: number) {
  const k = wavenumber(period);
  const t = Math.tanh((k * glass) / 1000);
  return { x: k * t, cap: vacuum * (epsilon + t) };
}
export function synthetic(option: "clean" | "curve" | "scatter" = "clean", glass = 1) {
  const rows = [head];
  for (const period of [200, 500, 1000, 2000, 4000]) {
    const { x, cap } = constants(period, glass);
    const tau = (1000 * cap) / (x / 1e13 + 1e-10);
    for (let i = 0; i <= 6; i++) {
      const t = (i * tau) / 3;
      const main = Math.exp(-t / tau);
      const v =
        option === "curve"
          ? 0.55 * main + 0.45 * Math.exp((-3 * t) / tau)
          : option === "scatter"
            ? main * (1 + 0.04 * Math.cos(i * 31.6 + period * 0.023))
            : main;
      rows.push([period, +t.toPrecision(10), +(120 * v).toPrecision(10)].join(","));
    }
  }
  return rows.join("\n") + "\n";
}

export function fit(raw: string, glass = 1) {
  if (!(glass > 0 && glass <= 20)) throw Error("기판 두께를 확인하세요.");
  const txt = raw
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  if (txt.shift()?.trim() !== head) throw Error("첫 줄은 " + head + " 입니다.");
  if (txt.length > 5000) throw Error("한 번에 최대 5,000행을 읽습니다.");
  const groups = new Map<number, { t: number[]; v: number[] }>();
  txt.forEach((s, i) => {
    const cells = s.split(",").map((v) => v.trim());
    if (cells.length !== 3 || !cells.every((v) => /^[+]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(v)))
      throw Error(i + 2 + "행의 숫자 세 개와 쉼표 구분을 확인하세요.");
    const [period, ms, mv] = cells.map(Number);
    if (!(period >= 1 && period <= 1e6 && ms >= 0 && ms <= 1e10 && mv >= 1e-10 && mv <= 1e9))
      throw Error(i + 2 + "행의 단위와 유효 범위를 확인하세요. 검출 한계 이하의 값을 0으로 대체하지 마세요.");
    const group = groups.get(period) ?? { t: [], v: [] };
    if (group.t.length && group.t.at(-1)! >= ms / 1000)
      throw Error(i + 2 + "행의 시간이 같은 주기의 직전 시각보다 늦어야 합니다.");
    group.t.push(ms / 1000);
    group.v.push(Math.log(mv));
    groups.set(period, group);
  });
  if (groups.size < 4 || groups.size > 64) throw Error("서로 다른 주기를 4~64개 넣어 주세요.");
  const data = [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([period, g]) => {
      if (g.t.length < 4) throw Error(period + " µm에서 적어도 4시점이 필요합니다.");
      const r = linear(g.t, g.v);
      if (!(r.slope < 0 && Number.isFinite(r.slope)))
        throw Error(period + " µm에서 감소 추세가 성립하지 않습니다.");
      const { x, cap } = constants(period, glass);
      const decay = -r.slope;
      const rates = g.t.slice(1).map((v, i) => (g.v[i] - g.v[i + 1]) / (v - g.t[i]));
      const bend = (rates[0] - rates.at(-1)!) / decay;
      return { period, x, y: cap * decay, tau: 1000 / decay, n: g.t.length, error: r.rmse, bend };
    });
  function evaluate(rows: typeof data) {
    const result = linear(
      rows.map((a) => a.x),
      rows.map((a) => a.y),
    );
    const rs = result.slope > 0 ? 1 / result.slope : null;
    const bulk = result.intercept > 0 ? result.intercept : null;
    return { rs, bulk, rmse: result.rmse };
  }
  const main = evaluate(data);
  const checks = data.map((v, i) => evaluate(data.filter((_w, j) => i !== j)));
  if (
    ![main, ...checks].every(
      (r) => Number.isFinite(r.rmse) && Number.isFinite(r.rs ?? 0) && Number.isFinite(r.bulk ?? 0),
    )
  )
    throw Error("시각 또는 주기 차이가 너무 작습니다.");
  return { ...main, data, checks };
}
