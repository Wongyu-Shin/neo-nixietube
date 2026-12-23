/** Metric points in mm, pixels from top-left, time in s. */
export type Point = { x: number; y: number };
export type Observation = Point & { t: number };
export type Scale = { a: Point; b: Point; mm: number; vertical: boolean };
export type Mode = "orbit" | "drop";
export const finite = (p: Point) => Number.isFinite(p.x) && Number.isFinite(p.y);
export function measure(p: Point, { a, b, mm, vertical }: Scale): Point {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    l2 = dx * dx + dy * dy;
  if (!finite(p) || !finite(a) || !finite(b) || !(mm > 0 && mm <= 1e4) || l2 < 100)
    throw new RangeError("두 기준점은 10픽셀 이상 띄우고 실제 길이를 양수로 입력하세요.");
  const a1 = ((p.x - a.x) * mm) / l2,
    b1 = ((p.y - a.y) * mm) / l2;
  const u = a1 * dx + b1 * dy,
    v = a1 * dy - b1 * dx;
  return vertical ? { x: -v, y: u } : { x: u, y: v };
}
export function ordered(rows: Observation[]) {
  if (rows.length > 10000) throw new RangeError("한 번에 10,000개 이하의 위치를 사용합니다.");
  rows.forEach((r, i) => {
    if (
      !finite(r) ||
      !Number.isFinite(r.t) ||
      r.t < 0 ||
      r.t > 86400 ||
      Math.max(Math.abs(r.x), Math.abs(r.y)) > 10000
    )
      throw new RangeError(i + 1 + "번째 위치의 시간이나 좌표가 범위를 벗어났습니다.");
    if (i && r.t - rows[i - 1].t < 1e-5) throw new RangeError("시간은 중복 없이 앞에서 뒤로 정렬해 주세요.");
  });
  return rows;
}
const header = "time_s,x_mm,y_mm";
export function csv(rows: Observation[]) {
  return (
    [header, ...ordered(rows).map((q) => [q.t, q.x, q.y].map((n) => n.toFixed(7)).join(","))].join("\n") +
    "\n"
  );
}
export function parse(text: string) {
  if (text.length > 1e6) throw new RangeError("CSV는 1 MB까지 읽습니다.");
  const [first, ...body] = text.trim().split(/\r?\n/);
  if (first.trim() !== header || !body.length)
    throw new RangeError("첫 줄을 time_s,x_mm,y_mm 으로 두고 숫자 세 열을 채워 주세요.");
  return ordered(
    body.map((line, i) => {
      const fields = line.split(",").map((x) => x.trim());
      if (fields.length !== 3 || !fields.every((n) => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(n)))
        throw new RangeError(i + 2 + "행을 확인하세요. 각 행에는 숫자 세 개만 씁니다.");
      const [t, x, y] = fields.map(Number);
      return { t, x, y };
    }),
  );
}
export function velocity(rows: Observation[], mode: Mode, seconds = 0.65) {
  if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 120)
    throw new RangeError("시간 구간을 확인하세요.");
  if (ordered(rows).length < 3) throw new RangeError("시간이 다른 점을 세 개 이상 기록하세요.");
  const n = rows.length,
    t0 = rows[0].t,
    duration = rows[n - 1].t - t0;
  const average = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
  const rms = (v: number[]) => Math.sqrt(average(v.map((x) => x * x)));
  const fit = (p: number[], q: number[]) => {
    let a = 0,
      b = 0;
    for (let i = 0; i < p.length; i++) {
      a += p[i] * p[i];
      b += p[i] * q[i];
    }
    if (a < 1e-14) throw new RangeError("시간이나 높이 차이가 너무 작습니다.");
    const u = b / a,
      err = rms(p.map((x, i) => q[i] - x * u));
    return { u, err, misfit: err / Math.max(1e-10, rms(q)), leverage: rms(p), count: p.length, duration };
  };
  if (mode === "drop") {
    const t = average(rows.map((p) => p.t - t0)),
      y = average(rows.map((p) => p.y));
    return fit(
      rows.map((p) => p.t - t0 - t),
      rows.map((p) => y - p.y),
    );
  }
  // Integral of y and the radial balance over overlapping intervals.
  // Eliminate the instantaneous rotation without differencing angular position.
  const integral = [0];
  for (let i = 1; i < n; i++)
    integral.push(integral[i - 1] + 0.5 * (rows[i - 1].y + rows[i].y) * (rows[i].t - rows[i - 1].t));
  const h = (a: Point) => (a.x * a.x + a.y * a.y) * 0.5;
  const target = Math.min(seconds, duration * 0.4);
  const p: number[] = [],
    q: number[] = [];
  for (let i = 0, j = 1; i + 1 < n; i++) {
    j = Math.max(j, i + 1);
    while (j + 1 < n && rows[j].t - rows[i].t < target - 1e-8) j++;
    if (rows[j].t - rows[i].t >= target - 1e-8) {
      p.push(integral[j] - integral[i]);
      q.push(h(rows[i]) - h(rows[j]));
    }
  }
  if (p.length < 2 || rms(p) < 0.01)
    throw new RangeError("회전축 위와 아래에 골고루 찍어 주세요. 유효한 시간 구간이 부족합니다.");
  return fit(p, q);
}
export function statistics(rows: Observation[], reference: Observation[]) {
  if (!rows.length || rows.length !== reference.length) throw new RangeError("비교할 좌표 수가 다릅니다.");
  const offsets = rows
    .map((p, i) => {
      if (Math.abs(p.t - reference[i].t) > 1e-4) throw new RangeError("시각이 서로 맞지 않습니다.");
      return Math.hypot(p.x - reference[i].x, p.y - reference[i].y);
    })
    .sort((a, b) => a - b);
  return {
    rms: Math.sqrt(offsets.reduce((a, b) => a + b * b, 0) / rows.length),
    p95: offsets[Math.ceil(0.95 * rows.length) - 1],
    max: offsets.at(-1)!,
  };
}
