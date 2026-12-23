export const hours = [0, 24, 100];
const columns = [
  "unit",
  "digit",
  "hours",
  "status",
  "row_V",
  "heater_W",
  "on_cd_m2",
  "off_cd_m2",
  "u_cd_m2",
  "settle_ms",
  "ne_lines",
  "lux",
];
export const header = columns.join(",");
function slots(pilot: boolean) {
  return [1, 2, 3].flatMap((u) =>
    (pilot ? [1, 6] : Array.from({ length: 10 }, (_, d) => d)).flatMap((d) => hours.map((h) => [u, d, h])),
  );
}

export function form(pilot: boolean, practice = false) {
  return (
    [
      header,
      ...slots(pilot).map(([u, d, h]) => {
        const value = +(1.2 * (h === 0 ? 1 : h === 24 ? 0.98 : 0.95) + u * 0.01).toFixed(3);
        const sample = ["OK", 23.92, 1.02, u === 2 && d === 6 && h === 100 ? 0.48 : value, 0.23, 0.02, 7.4, 1, 10];
        return [u, d, h, ...(practice ? sample : Array(9).fill(""))].join(",");
      }),
    ].join("\r\n") + "\r\n"
  );
}
type RecordRow = {
  u: number;
  d: number;
  h: number;
  v: number;
  power: number;
  on: number;
  off: number;
  err: number;
  ms: number;
  ne: number;
  lux: number;
};
export function limits({ on, off, err }: Pick<RecordRow, "on" | "off" | "err">) {
  return {
    min: Math.max(0, on - off - 2 * err),
    max: Math.max(0, on - off + 2 * err),
    contrast: off + err > 0 ? Math.max(0, on - err) / (off + err) : null,
  };
}
export function collect(pilot: boolean, input: string) {
  const rows = input
    .trim()
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/);
  if (rows.shift() !== header) throw Error("첫 줄의 항목명이나 순서가 다릅니다. 아래의 CSV 양식을 사용하세요.");
  if (rows.some((line) => line.split(",")[3]?.trim() === "STOP"))
    throw Error("시험 중단이 표시됐습니다. 원인 조사 전에는 광량과 수명 판정을 보류하세요.");
  const pending = new Set(slots(pilot).map((q) => q.join("/")));
  const required = pending.size;
  const parsed: RecordRow[] = [];
  const failures: string[] = [];
  for (const [i, line] of rows.entries()) {
    const cells = line.split(",").map((x) => x.trim());
    const [a, b, c, status, ...values] = cells;
    const key = [a, b, c].join("/");
    const label = i + 2 + "행";
    if (cells.length !== columns.length)
      throw Error(label + "의 열 개수를 확인하세요. 단위를 입력하거나 천 단위를 쉼표로 나눌 수 없습니다.");
    if (!pending.delete(key)) throw Error(label + "의 시편·숫자·시간 조합이 없거나 이미 나왔습니다.");
    if (status === "MISS" || status === "GHOST") {
      failures.push(key + " " + status);
      continue;
    }
    if (status !== "OK") throw Error(label + "에 상태가 필요합니다. OK, MISS, GHOST, STOP 중 하나를 적으세요.");
    if (values.some((z) => !/^\d+(?:\.\d+)?$/.test(z) || !Number.isFinite(Number(z)) || Number(z) > 1e8))
      throw Error(label + "의 수치를 확인하세요. 빈칸과 음수는 허용되지 않습니다.");
    const [v, power, on, off, err, ms, ne, lux] = values.map(Number);
    if (v <= 0 || power <= 0 || err <= 0 || ![0, 1].includes(ne))
      throw Error(label + "의 전압·전력·휘도 오차는 양수이고 ne_lines는 0 또는 1이어야 합니다.");
    parsed.push({ u: +a, d: +b, h: +c, v, power, on, off, err, ms, ne, lux });
  }
  if (pending.size)
    throw Error(
      required +
        "개 중 " +
        pending.size +
        "개 기록이 부족합니다. 처음 빠진 조합은 " +
        pending.values().next().value +
        "입니다.",
    );
  if (failures.length)
    throw Error(
      "미발광 또는 다른 숫자의 빛이 " +
        failures.length +
        "회 기록됐습니다. " +
        failures.slice(0, 4).join(" · ") +
        "을 먼저 조사하세요.",
    );
  if (parsed.some((v) => v.lux !== parsed[0].lux))
    throw Error("시편마다 조도가 다릅니다. 동일 조도의 기록끼리 비교하세요.");
  const complete = parsed
    .map((r) => {
      const base = parsed.find((k) => k.u === r.u && k.d === r.d && k.h === 0)!;
      const f = limits(r),
        start = limits(base);
      const retained = start.min > 0 && start.max > 0 ? (r.h === 0 ? 1 : f.min / start.max) : null;
      const faults = [
        ...(!r.ne ? ["네온선 미확인"] : []),
        ...(r.v > 24 ? ["24 V 초과"] : []),
        ...(f.contrast === null || f.contrast < 3 ? ["대비 부족"] : []),
        ...(retained === null ? ["초기 빛 불명확"] : retained < 0.8 ? ["광량 감소 가능"] : []),
        ...(r.ms > 8 ? ["전환 지연"] : []),
      ];
      return { ...r, contrast: f.contrast, retained, faults };
    })
    .sort((l, r) => l.u - r.u || l.d - r.d || l.h - r.h);
  return {
    complete,
    fail: complete.filter((v) => v.faults.length),
    maxV: Math.max(...parsed.map((v) => v.v)),
    maxW: Math.max(...parsed.map((v) => v.power)),
    maxMs: Math.max(...parsed.map((v) => v.ms)),
    lux: parsed[0].lux,
  };
}

export const costs = {
  prep: "도면 검토와 준비비",
  etch: "금속 가공과 검사",
  wire: "열선·스프링·접합",
  seal: "용기·단자·가스·밀봉",
  test: "구동·차폐·광학·열화 시험",
  extra: "세금·운송·재제작과 회수",
};
export type Cost = keyof typeof costs;
export const keys = Object.keys(costs) as Cost[];
export function price(items: Partial<Record<Cost, string>>, count: number, buy: number, budget: number) {
  if (
    !Number.isSafeInteger(count) ||
    count < 1 ||
    count > 500 ||
    !Number.isSafeInteger(buy) ||
    buy < 0 ||
    buy > 500 ||
    !Number.isSafeInteger(budget) ||
    budget < 0
  )
    throw Error("견적의 수량과 예산을 다시 입력하세요.");
  const glass = buy * 11880,
    delivery = glass && glass < 66000 ? 2700 : 0;
  let known = glass + delivery;
  const missing: Cost[] = [];
  for (const code of keys) {
    const raw = items[code]?.trim();
    if (!raw) {
      missing.push(code);
      continue;
    }
    const n = Number(raw);
    if (!/^\d+$/.test(raw) || n > 1e11) throw Error(costs[code] + "에 원 단위의 정수를 입력하세요.");
    known += n;
  }
  return {
    missing,
    known,
    glass,
    delivery,
    gap: budget - known,
    per: missing.length ? null : Math.ceil(known / count),
  };
}
