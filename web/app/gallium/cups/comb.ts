// Stationary-window re-read. Keep the raw ADC signs and actual sample times.
export const adcStep = 0.256 / 32768;
export function dot(a: number[], b: number[]) {
  return a.reduce((s, v, i) => s + v * b[i], 0);
}

export function packet(t: number[]) {
  if (
    t.length !== 13 ||
    t.some((z, i) => !Number.isFinite(z) || (i > 0 && Math.abs(z - t[i - 1] - 1 / 300) > 0.000201))
  )
    throw Error("13개 시각을 확인하세요.");
  const mat = [t.map(() => 1)];
  const x = t.map((z) => z - t[6]);
  for (const hz of [60, 120])
    for (let j = 0; j < 3; j++)
      for (const fn of [Math.cos, Math.sin])
        mat.push(x.map((r) => fn(2 * Math.PI * hz * r) * (r / 0.02) ** j));
  const solve = mat.map((r, i) => [...r, i === 0 ? 1 : 0]);
  for (let i = 0; i < 13; i++) {
    let p = i;
    for (let j = i + 1; j < 13; j++) if (Math.abs(solve[j][i]) > Math.abs(solve[p][i])) p = j;
    if (Math.abs(solve[p][i]) < 1e-9) throw Error("시각 배열로 교류 성분을 구별하기 어렵습니다.");
    [solve[p], solve[i]] = [solve[i], solve[p]];
    const d = solve[i][i];
    for (let k = i; k < 14; k++) solve[i][k] /= d;
    for (let j = 0; j < 13; j++)
      if (j !== i) {
        const f = solve[j][i];
        for (let k = i; k < 14; k++) solve[j][k] -= f * solve[i][k];
      }
  }
  const w = solve.map((z) => z[13]);
  if (
    w.some((a) => !Number.isFinite(a) || a < 0) ||
    mat.some((row, i) => Math.abs(dot(row, w) - (i === 0 ? 1 : 0)) > 1e-8)
  )
    throw Error("13개를 양수로 평균할 수 없습니다. 시계 간격을 확인하세요.");
  return w;
}
function adjoint(t: number[], w: number[]) {
  let r = 0;
  const d = w.map((a) => -1e5 * a);
  for (let i = t.length - 1; i > 0; i--) {
    r += w[i];
    const q = -50 * (t[i] - t[i - 1]) * r;
    d[i] += q;
    d[i - 1] += q;
  }
  return d;
}
export function clocks(t: number[], duration: number) {
  const idx = t.map((_, i) => i),
    pre = idx.filter((i) => t[i] >= -0.18 && t[i] <= -0.01),
    post = idx.filter((i) => t[i] >= duration + 0.01 && t[i] <= duration + 0.055);
  if (pre.length < 26 || post.length < 13)
    throw Error("정지 표본이 모자랍니다. 출발 전 26개와 도착 후 13개가 필요합니다.");
  const [a, b, c] = [pre.slice(0, 13), pre.slice(-13), post.slice(0, 13)].map((indices) => {
    const w = t.map(() => 0);
    packet(indices.map((j) => t[j])).forEach((v, i) => {
      w[indices[i]] = v;
    });
    return w;
  });
  const gain = (dot(c, t) - dot(b, t)) / (dot(b, t) - dot(a, t));
  const grouped = adjoint(
    t,
    c.map((x, i) => x - b[i] - gain * (b[i] - a[i])),
  );
  const mean = (v: number[]) => v.reduce((s, i) => s + t[i], 0) / v.length;
  const m = mean(pre),
    gap = mean(post) - m,
    scale = pre.reduce((s, i) => s + (t[i] - m) ** 2, 0);
  const base = t.map(() => 0);
  for (const k of post) base[k] = 1 / post.length;
  for (const k of pre) base[k] = -1 / pre.length - (gap * (t[k] - m)) / scale;
  return [adjoint(t, base), grouped];
}
export function tone(t: number[], w: number[], hz: number) {
  let a = 0,
    b = 0;
  t.forEach((x, i) => {
    const r = 2 * Math.PI * hz * x;
    a += Math.cos(r) * w[i];
    b += Math.sin(r) * w[i];
  });
  return 0.001 * Math.hypot(a, b);
}
export function digitise(v: number) {
  const n = v / adcStep,
    k = Math.floor(n);
  const code = n - k === 0.5 ? (k % 2 === 0 ? k : k + 1) : Math.round(n);
  if (!Number.isFinite(n) || Math.abs(code) >= 32767) throw Error("전압 측정 범위를 벗어났습니다.");
  return code * adcStep;
}
export function cross(t: number[], v: number[], duration: number) {
  const w = clocks(t, duration)[1];
  return {
    y: dot(w, v),
    hz60: tone(t, w, 60),
    hz120: tone(t, w, 120),
    round: (w.reduce((a, b) => a + Math.abs(b), 0) * adcStep) / 2,
  };
}
