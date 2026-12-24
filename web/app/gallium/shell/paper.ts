import { blueFrame, plane } from "../bowl/sheet";
import type { Pixels } from "../bowl/centres";
import chart from "./card.json";

export const shapes = ["구형", "작은 변형", "큰 변형"] as const;
export const reference = chart.rows.map((r) => chart.sites.map((x) => chart.scale * r.edge[x]));
const spread = (a: number[]) => Math.max(...a) - Math.min(...a);
const norm = (a: number[]) => Math.max(...a.map(Math.abs));
export function rank(width: number[], budget: number) {
  if (width.length !== 6 || !width.every(Number.isFinite) || !Number.isFinite(budget) || budget < 0)
    throw Error("여섯 길이와 오차를 다시 확인하세요.");
  // Fit a free additive displacement separately for every candidate.
  const fit = [0, 4, 1].map((i, j) => {
    const diff = width.map((v, k) => v - reference[i][k]);
    return { name: shapes[j], error: spread(diff) / 2, shift: (Math.max(...diff) + Math.min(...diff)) / 2 };
  });
  const matches = fit.filter((r) => r.error <= budget);
  return {
    fit,
    answer: matches.length === 1 ? matches[0].name : null,
    why: !matches.length ? "표의 세 윤곽과 다름" : matches.length > 1 ? "서로 구별되지 않음" : "",
  };
}
const linear = Float32Array.from(
  { length: 256 },
  (_, i) => 255 * (i < 11 ? i / (255 * 12.92) : ((i / 255 + 0.055) / 1.055) ** 2.4),
);
function luminance(image: Pixels, x: number, y: number) {
  const { data, width: w, height: h } = image;
  const a = Math.floor(x - 0.5),
    b = Math.floor(y - 0.5),
    u = x - a - 0.5,
    v = y - b - 0.5;
  if (!(a >= 0 && a + 1 < w && b >= 0 && b + 1 < h))
    throw Error("종이의 두 가장자리가 모두 보이게 다시 찍으세요.");
  const L = (o: number) =>
    0.2126 * linear[data[o]] + 0.7152 * linear[data[o + 1]] + 0.0722 * linear[data[o + 2]];
  const p = (b * w + a) * 4;
  return (1 - v) * ((1 - u) * L(p) + u * L(p + 4)) + v * ((1 - u) * L(p + 4 * w) + u * L(p + 4 * w + 4));
}
export function readCard(image: Pixels, cut = 47) {
  const fit = blueFrame(image, cut, 200);
  if (fit.fit > 0.85) throw Error("왼쪽 위 기준점 사이가 어긋납니다. 종이를 펴고 다시 찍으세요.");
  const at = plane(fit.points, 200);
  let ppm = 1e6;
  for (const x of [25, 105, 185])
    for (const y of [45, 145, 245]) {
      const o = at(x, y),
        a = at(x + 1, y),
        b = at(x, y + 1);
      const length = Math.max(Math.hypot(a.x - o.x, a.y - o.y), Math.hypot(b.x - o.x, b.y - o.y));
      ppm = Math.min(ppm, Math.abs((a.x - o.x) * (b.y - o.y) - (b.x - o.x) * (a.y - o.y)) / length);
    }
  if (!(ppm > 2.4)) throw Error("종이가 너무 작거나 비스듬합니다. 화면에 크게 담으세요.");
  const cols = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
  const strips = chart.rows.map((row) => {
    function trace(id: number) {
      const x = chart.x + Math.sign(id) * chart.sites[Math.abs(id)] * chart.scale;
      const point = (h: number) => at(x, row.y - h);
      const start = -1.8,
        delta = 0.05;
      const sample = Array.from({ length: 556 }, (_, j) => {
        let sum = 0;
        for (let col = -3; col <= 3; col++) {
          const p = at(x + 0.13 * col, row.y - (start + j * delta));
          sum += luminance(image, p.x, p.y);
        }
        return sum / 7;
      });
      const mean = (a: number[]) => a.reduce((p, t) => p + t, 0) / a.length;
      const black0 = mean(sample.slice(0, 11)),
        black1 = mean(sample.slice(-13));
      const white = mean([...sample].sort((a, b) => b - a).slice(0, 21));
      const light = white - Math.max(black0, black1);
      const error = (t: string) => Error(row.label + "줄, " + chart.sites[Math.abs(id)] + " µm 부근 · " + t);
      if (!(light > 62)) throw error("흰 부분과 잉크의 차이가 작습니다. 그림자나 반사를 피해 보세요.");
      const peak = sample.indexOf(Math.max(...sample));
      function border(dir: number, t: number) {
        const level = t * white + (1 - t) * (dir < 0 ? black0 : black1);
        let k = peak;
        while (k >= 0 && k < sample.length && sample[k] >= level) k += dir;
        if (k <= 0 || k >= sample.length - 1) throw error("검은 테두리가 끊겼습니다.");
        const part = (level - sample[k]) / (sample[k - dir] - sample[k]);
        return start + delta * (k - dir * part);
      }
      const lengths = [0.36, 0.5, 0.64].map((t) => border(1, t) - border(-1, t));
      const bottom = border(-1, 0.5),
        top = border(1, 0.5);
      if (Math.abs(bottom) > 0.88)
        throw error("아래쪽 기준선이 제 위치를 벗어났습니다. 종이를 평평하게 펴세요.");
      if (top - bottom < 2.1 || top - bottom > 23)
        throw error("흰 띠가 끊겼거나 높이가 범위를 벗어났습니다.");
      return { id, bottom, top, heights: lengths, light, from: point(bottom), to: point(top) };
    }
    const scan = cols.map(trace);
    const averages = chart.sites.map((_, k) => {
      const v = scan.filter((t) => Math.abs(t.id) === k);
      return [0.36, 0.5, 0.64].map((_, i) => v.reduce((a, t) => a + t.heights[i], 0) / v.length);
    });
    return { scan, averages, label: row.label };
  });
  const raw = strips[0].averages.map((v, i) => v[1] - reference[0][i]);
  const calibration = norm(raw);
  if (calibration > 0.68)
    throw Error("A줄의 기준 윤곽과 치수가 맞지 않습니다. 휘지 않은 용지와 원본 파일을 확인하세요.");
  const rows = strips.map((r) => {
    const values = r.averages.map((v, i) => v[1] - raw[i]);
    const half = Math.max(...r.scan.map((t) => Math.abs(t.heights[1] - r.averages[Math.abs(t.id)][1])));
    const variation = Math.max(
      ...r.averages.map((v, i) => spread(v.map((z, j) => z - strips[0].averages[i][j])) / 2),
    );
    const bound = Math.max(0.55 / ppm, calibration, variation, half);
    return { ...r, values, bound, half, variation };
  });
  const minLight = Math.min(...strips.flatMap((r) => r.scan.map((t) => t.light)));
  return { rows, ppm, calibration, minLight, pins: fit.points, anchor: fit.key, error: fit.fit };
}
export type Card = ReturnType<typeof readCard>;
export function report(card: Card, budget: number) {
  if (!Number.isFinite(budget) || budget < 0) throw Error("오차를 확인하세요.");
  return card.rows.map((r, i) => {
    const limit = Math.max(budget, r.bound, card.rows[0].bound),
      result = rank(r.values, limit);
    return { row: r, limit, ...result, label: !i ? "기준" : (result.answer ?? "판단 보류") };
  });
}
export function exportRows(rows: ReturnType<typeof report>) {
  const lines = ["slot,x_um,left_mm,right_mm,calibrated_mm,assumed_error_mm,result"];
  for (const t of rows)
    for (const [j, x] of chart.sites.entries()) {
      const r = t.row;
      const at = (sign: number) => r.scan.find((v) => v.id === j * sign)!.heights[1].toFixed(5);
      lines.push([r.label, x, at(-1), at(1), r.values[j].toFixed(5), t.limit.toFixed(5), t.label].join(","));
    }
  return lines.join("\n");
}
