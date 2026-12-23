import { geometry, classify, blankLimit, type ForceRead } from "../decision";

export const header =
  "trial,kind,far_start_ms,far_end_ms,near_start_ms,near_end_ms,wait_ms,far_pre,far_post,near_pre,near_post,err_far,err_near,blank_far,blank_near,gain_pct,radial_um,cleared,planar,stable";
export const template = [
  header,
  "stripe,model,0,124,556,680,432,8388608,8388235,8388608,8378284,226,226,0.75,0.75,2,50,1,1,1",
  "weak,model,0,124,556,680,432,8388608,8388235,8388608,8385508,226,226,0.75,0.75,2,50,1,1,1",
  "unknown,contact,0,124,556,680,432,8388608,8388235,8388608,8378284,226,226,,,2,50,0,0,0",
  "plate,dry,0,124,556,680,432,8388608,8388313,8388608,8382324,226,226,0.75,0.75,2,50,0,1,1",
].join("\n");
function number(t: string, k: number, max = 1e9) {
  if (!/^\d+(?:\.\d+)?$/.test(t) || t.length > 18 || +t > max || !Number.isFinite(+t))
    throw Error(header.split(",")[k] + " 열의 값을 확인하세요.");
  return +t;
}
function decode(line: string) {
  const cells = line.split(",").map((s) => s.trim());
  if (cells.length !== 20) throw Error("한 줄에 쉼표로 20개 열을 구분하세요.");
  const [id, kind] = cells;
  if (!/^[가-힣a-zA-Z0-9][가-힣a-zA-Z0-9_-]{0,35}$/.test(id))
    throw Error("시행 이름은 문자나 숫자로 시작하고 36자 이내로 쓰세요.");
  if (!["contact", "model", "dry"].includes(kind)) throw Error("kind는 contact, model, dry 중 하나입니다.");
  const value = (idx: number, max = 1e9) => number(cells[idx], idx, max);
  const [a, b, c, d, wait] = [2, 3, 4, 5, 6].map((i) => value(i));
  if (!(a < b && b <= c && c < d && wait > 0)) throw Error("먼 기록, 이동·대기, 가까운 기록의 시각을 확인하세요.");
  const [p, q, x, y] = [7, 8, 9, 10].map((i) => value(i, 0xffffff));
  if ([p, q, x, y].some((x) => x === 0 || x === 0xffffff || !Number.isInteger(x)))
    throw Error("포화 또는 잘못된 24비트 정수입니다.");
  const farErr = value(11, 0xffffff),
    nearErr = value(12, 0xffffff);
  if (Math.min(farErr, nearErr) < 1) throw Error("두 정수의 차이에 최소 1코드의 양자화 오차를 넣으세요.");
  const spread = value(15, 25) / 100,
    offset = value(16, 200);
  const geom = geometry(65, 300, offset);
  const ratio = geom.ceiling;
  const checks = cells.slice(17);
  if (checks.some((v) => v !== "1" && v !== "0")) throw Error("마지막 세 열은 0 또는 1입니다.");
  const N: ForceRead = { d: x - y, err: nearErr, blank: cells[14] ? value(14, 0xffffff) : 0 };
  const F: ForceRead = { d: p - q, err: farErr, blank: cells[13] ? value(13, 0xffffff) : 0 };
  const gaps: string[] = [];
  if (kind === "dry") gaps.push("금속 교정판");
  if (c - b + 1e-9 < wait) gaps.push("대기 부족");
  if (!cells[13] || !cells[14]) gaps.push("초기 전기력 상한 없음");
  if (checks[0] !== "1") gaps.push("도체·잔사 확인 전");
  if (checks[1] !== "1") gaps.push("형상·오차 확인 전");
  if (checks[2] !== "1") gaps.push("시간·감도 확인 전");
  const result = gaps.length ? null : classify(N, F, spread, ratio);
  const target = kind === "dry" ? null : blankLimit(N, F, spread, ratio);
  const label = !result ? "보류" : result.exceeds ? "한 부호 한계 초과" : "한 부호 배제 불가";
  return { id, kind, N, F, gaps, spread, offset, target, result, label, ratio, wait, elapsed: d - a, pause: c - b };
}
export type Pair = ReturnType<typeof decode>;
export function read(text: string) {
  if (text.length > 65536) throw Error("파일은 64 KiB 이내로 제한합니다.");
  const [top, ...rows] = text.trim().split(/\r?\n/);
  if (top !== header || rows.length === 0 || rows.length > 100)
    throw Error("첫 줄을 그대로 두고 1~100개 시행을 넣으세요.");
  const ids = new Set<string>();
  return rows.map((line, i) => {
    try {
      const value = decode(line);
      if (ids.has(value.id)) throw Error("이름이 겹칩니다.");
      ids.add(value.id);
      return value;
    } catch (e) {
      throw Error(i + 2 + "행 · " + (e instanceof Error ? e.message : "문자열을 확인하세요."));
    }
  });
}
export function csv(rows: Pair[]) {
  return (
    [
      "trial,kind,span_ms,pause_ms,wait_ms,far_drop,near_drop,limit,far_upper,near_lower,margin_codes,common_blank_limit,decision,reasons",
      ...rows.map((r) =>
        [
          r.id,
          r.kind,
          r.elapsed,
          r.pause,
          r.wait,
          r.F.d,
          r.N.d,
          r.ratio,
          r.result?.far.high,
          r.result?.near.low,
          r.result?.margin,
          r.target,
          r.label,
          r.gaps.join(" | "),
        ].join(","),
      ),
    ].join("\n") + "\n"
  );
}
