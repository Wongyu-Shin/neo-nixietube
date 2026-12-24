/* Ideal neutral surface of a triangular paper sleeve. All distances are mm.
 * The registration lines locate the backs of two rectangular slabs.
 */
export type Stock = { w: number; l: number; t: number; paper: number; free: number };
export const nominal: Stock = { w: 26, l: 160, t: 3, paper: 0.25, free: 1 };
const cos = Math.sqrt(0.75),
  s = Math.sqrt(3);
export function cradle({ w, l, t, paper, free }: Stock) {
  if (![w, l, t, paper, free].every(Number.isFinite) || Math.min(w, l, t, free) <= 0 || paper < 0)
    throw Error("판 두께와 폭을 확인하세요.");
  // Offsetting all three sides inwards by paper/2 reduces the inner
  // side length by sqrt(3) times the paper thickness.
  const inside = w + (2 * t + free) / cos;
  const length = inside + s * paper;
  const foot = s * t + (s * paper) / 2;
  const roof = inside * cos;
  const step = 2 * t;
  const run = length * 3 + 9;
  if (l > 210 || run > 183 || foot + w > length) throw Error("A4에 맞는 치수로 줄이세요.");
  const bearing = (side: number) => [
    [0, step],
    [(side * w) / 2, step + cos * w],
    [side * (w / 2 + t * cos), step + cos * w - t * 0.5],
    [side * t * cos, step - t * 0.5],
  ];
  return { inside, length, foot, roof, step, run, plate: [bearing(-1), bearing(1)], top: step + w * cos };
}
const f = (v: number) => Number(v.toFixed(4));
export function net(stock: Stock) {
  const { w, l, t, paper, free } = stock;
  const { length: h, foot, run } = cradle(stock);
  const start = (210 - run) / 2,
    base = 70;
  const tiles = [start + h - foot - w, start + h + foot];
  const out = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297">',
    '<title>종이 받침 전개도</title><rect width="210" height="297" fill="white"/>',
    "<style>text{font:3.05px sans-serif;fill:#29465a}path,rect{stroke-linecap:butt}.caption{font-size:4px;font-weight:bold}.fold{stroke:#bc532e;stroke-dasharray:2 1.4;stroke-width:.21}.box{stroke:#157171;stroke-width:.2;fill:#f4f8f5}</style>",
    '<text x="14" y="16" class="caption">04　종이 받침 · 인쇄한 면이 안쪽</text>',
    '<path d="M145 16h50m-50 -2v4m50 -4v4" fill="none" stroke="#172938" stroke-width=".25"/><text x="170" y="13" text-anchor="middle">50 mm</text>',
    '<text x="14" y="26">A4 실물 크기 100%　|　검은 실선은 자르는 곳　|　주황 점선은 접는 곳　|　청록 실선은 판의 뒷면</text>',
    `<text x="14" y="34">판 두 장　${w} × ${l} × ${t} mm　 /　받침 종이 ${paper} mm　 /　윗판 여유 ${free} mm</text>`,
    `<text x="14" y="42">접는 선 간격 ${h.toFixed(3)} mm　 /　가운데 V자 접는 선에서 판 뒷면까지 각각 ${foot.toFixed(3)} mm</text>`,
    '<text x="14" y="50">판의 반사면끼리 마주 보도록 두고, 윗면 안쪽에 검은 종이를 댑니다. 붙임 날개는 겉에서 고정합니다.</text>',
    `<rect x="${f(start)}" y="${base}" width="${f(run)}" height="${l}" fill="none" stroke="#152d3c" stroke-width=".26"/>`,
    `<text x="${f(start + h)}" y="65" text-anchor="middle" class="caption">V</text>`,
    `<text x="${f(start + 2.5 * h)}" y="65" text-anchor="middle">윗면</text>`,
    `<text x="${f(start + run - 4.5)}" y="65" text-anchor="middle">날개</text>`,
    ...tiles.flatMap((left, k) => [
      `<rect class="box" x="${f(left)}" y="${base}" width="${w}" height="${l}"/>`,
      `<text x="${f(left + w / 2)}" y="${base + l / 2}" text-anchor="middle">${k === 0 ? "왼판" : "오른판"}</text>`,
    ]),
    ...[1, 2, 3].map((i) => `<path d="M${f(start + i * h)} ${base}v${l}" class="fold"/>`),
    `<path d="M${f(start)} ${base}h${f(run)}v${l}h-${f(run)}z" fill="none" stroke="#172938" stroke-width=".23"/>`,
    `<text x="${f(start + h)}" y="${base + l + 5}" text-anchor="middle" class="caption">V</text>`,
    '<text x="14" y="291">NEO NIXIE LAB　 /　먼저 눈금자와 종이로 확인하세요. 밀봉용 부품이 아닙니다.</text>',
    "</svg>",
  ];
  return out.join("\n");
}
