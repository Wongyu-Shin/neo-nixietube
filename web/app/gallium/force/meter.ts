import { bounds, judge, interval, exact, layers, type GapBox, type Observation, type Coeff } from "./model";

export const columns =
  "trial,time_s,h_um,dh_um,t_um,dt_um,er,der,back_mm,dback_mm,pre_mg,post_mg,error_mg,blank_mg,captured_pc,dq_pc";
export const sampleRows = `${columns}
stripe,0.30,150,2,100,3,6,0.15,6,0.05,100,100.32640,0.03,0.0001,,
stripe,1.10,50,2,100,3,6,0.15,6,0.05,110,111.91953,0.03,0.0001,0,2
left-right,0.30,150,2,100,3,6,0.15,6,0.05,100,109.27535,0.03,0.0001,,
left-right,1.10,50,2,100,3,6,0.15,6,0.05,110,122.50668,0.03,0.0001,0,2
positive,0.30,150,2,100,3,6,0.15,6,0.05,100,113.21439,0.03,0.0001,,
positive,1.10,50,2,100,3,6,0.15,6,0.05,110,125.34534,0.03,0.0001,,`;
type RecordPoint = { id: string; time: number; obs: Observation; box: GapBox; q?: number };
const num = (s: string, i: number) => {
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(s) || !Number.isFinite(+s) || Math.abs(+s) > 1e6)
    throw Error("숫자를 확인하세요. 열 " + columns.split(",")[i]);
  return +s;
};
function decode(text: string): RecordPoint {
  const parts = text.split(",").map((v) => v.trim());
  if (parts.length !== 16) throw Error("쉼표로 16개 열을 구분하세요.");
  const id = parts[0];
  if (!/^[a-zA-Z0-9가-힣][a-zA-Z0-9가-힣_-]{0,35}$/.test(id))
    throw Error("시행 이름은 문자나 숫자로 시작하고 36자 이내로 쓰세요.");
  const [time, gap, tol, thick, dt, er, de, d, dd, pre, post, error, background] = parts
    .slice(1, 14)
    .map((v, i) => num(v, i + 1));
  if (
    time < 0 ||
    gap - tol < 15 ||
    gap + tol > 500 ||
    thick - dt < 30 ||
    thick + dt > 1500 ||
    er - de < 1 ||
    er + de > 15 ||
    Math.min(tol, dt, de, dd) < 0 ||
    (d === 0 ? dd !== 0 : d - dd < 0.2 || d + dd > 12)
  )
    throw Error("시간, 평판 간격, 유리 두께, 유전율과 각 오차 범위를 확인하세요.");
  if (!parts[14] !== !parts[15]) throw Error("포착 전하와 그 오차를 함께 입력하세요.");
  let q: number | undefined;
  if (parts[14]) {
    const dq = num(parts[15], 15);
    if (dq < 0) throw Error("전하 오차 상한이 음수입니다.");
    q = Math.abs(num(parts[14], 14)) + dq;
  }
  const obs = { mg: post - pre, error, background };
  interval(obs);
  return { id, time, obs, box: { h: gap / 1000, dh: tol / 1000, t: thick / 1000, dt: dt / 1000, er, de, d, dd }, q };
}

export function records(input: string) {
  if (input.length > 65536) throw Error("입력 한도는 64 KiB입니다.");
  const [top, ...rows] = input.trim().split(/\r?\n/);
  if (top !== columns || rows.length === 0 || rows.length % 2 || rows.length > 100)
    throw Error("양식의 첫 줄을 유지하고 시행마다 두 줄씩, 최대 50쌍을 적으세요.");
  const out = [];
  const ids = new Set<string>();
  const table = new Map<string, Coeff>();
  function check(box: GapBox) {
    const key = JSON.stringify(box);
    if (!table.has(key)) table.set(key, bounds(box));
    return table.get(key)!;
  }
  for (let n = 0; n < rows.length; n += 2) {
    try {
      const f = decode(rows[n]),
        q = decode(rows[n + 1]);
      if (f.id !== q.id || ids.has(f.id)) throw Error("같은 이름으로 두 줄을 연달아 한 번만 쓰세요.");
      if (f.q !== undefined) throw Error("포착 전하와 오차는 가까운 거리에서만 사용합니다.");
      if (f.time >= q.time || f.box.h - f.box.dh <= q.box.h + q.box.dh)
        throw Error("먼 곳을 먼저 재고 오차를 포함해도 두 거리가 겹치지 않아야 합니다.");
      if ((["t", "dt", "er", "de", "d", "dd"] as const).some((k) => f.box[k] !== q.box[k]))
        throw Error("두 줄의 유리와 내부 기체 조건은 같아야 합니다.");
      const N = check(q.box),
        F = check(f.box);
      if (F.eta >= 1 || N.eta >= 1) throw Error("가장자리 손실의 상한이 너무 큽니다.");
      ids.add(f.id);
      out.push({ id: f.id, near: q, far: f, N, F, ...judge(q.obs, f.obs, N, F, q.q) });
    } catch (e) {
      throw Error(n + 2 + "~" + (n + 3) + "행 · " + (e instanceof Error ? e.message : "형식 오류"));
    }
  }
  return out;
}
export type RecordResult = ReturnType<typeof records>[number];
export function report(items: RecordResult[]) {
  const head =
    "trial,near_min_mg,far_max_mg,max_ratio,margin_mg,initial_abs_floor_pc,near_abs_floor_pc,near_minority_pc,by_force,by_charge";
  return (
    [
      head,
      ...items.map((r) =>
        [
          r.id,
          r.a.low,
          r.b.high,
          r.ratio,
          r.residual,
          r.difference,
          r.floor,
          r.signed ?? "",
          Number(r.byForce),
          r.signed == null ? "" : Number(r.byCharge),
        ].join(","),
      ),
    ].join("\n") + "\n"
  );
}

export function budget(
  cell: number,
  near: number,
  far: number,
  um: number,
  glass: number,
  de: number,
  mg: number,
  err: number,
  background: number,
  delay: number,
) {
  const layer = layers[cell];
  const box = (x: number) => ({ ...exact(x / 1000, layer), dh: um * 0.001, dt: glass * 0.001, de });
  const n = bounds(box(near)),
    f = bounds(box(far));
  const ratio = (f.correction * n.ju) / f.jl;
  const ceiling = interval({ mg, error: err, background }).high * ratio;
  // If a near force is reduced by loss, its measured post-minus-pre
  // value must still exceed this worst-case criterion for a positive test.
  const required = ceiling + 2 * Math.sqrt(ceiling * background) + err;
  return {
    ratio,
    required,
    life: (fresh: number) => (fresh > required ? (2 * delay) / Math.log(fresh / required) : Infinity),
  };
}
