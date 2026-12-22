export function shuffle<T>(items: T[]) {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export const digits = Array.from({ length: 10 }, (_, i) => String(i));
export const blank = "없음";
export function eyeTest() {
  return shuffle([...digits, ...digits, ...Array<string>(20).fill(blank)]);
}

export function motionTrace(amplitude: number) {
  let side = 0;
  let glow = 0;
  return Array.from({ length: 81 }, (_, i) => {
    // A slow left tilt (0–1 s), reversal (1–3 s), then a hold.
    const degrees = amplitude * (i <= 20 ? -i / 20 : i <= 60 ? (i - 40) / 20 : 1);
    const mg = Math.round(1000 * Math.sin((degrees * Math.PI) / 180));
    const next = mg > 340 ? 1 : mg < -340 ? -1 : side;
    const triggered = side !== 0 && next !== side;
    glow = triggered ? 18 : Math.max(0, glow - 1);
    side = next;
    const pixels = Array.from({ length: 25 }, (_, n) => {
      const x = n % 5;
      const y = Math.floor(n / 5);
      const col = side < 0 ? x : 4 - x;
      return Math.max(0, Math.min(9, Math.floor((glow + 1) / 2) - col - 2 * Math.abs(y - 2)));
    });
    return { degrees, mg, side, glow, pixels, triggered };
  });
}

export type Protocol = "strike" | "flash" | "planar" | "alloy";
export const isTube = (k: Protocol) => k === "strike" || k === "planar";
export const arms = {
  strike: ["R1", "R2"],
  planar: ["R1", "P10"],
  flash: ["Cu", "Glass", "Empty"],
  alloy: ["Mobile", "Fixed", "Empty", "Sham"],
};
const columns = {
  planar: ["tube", "digit", "repeat", "status", "strike_V"],
  alloy: ["cell", "repeat", "event"],
  strike: ["tube", "digit", "repeat", "status", "strike_V"],
  flash: ["cell", "repeat", "event"],
};
function series(kind: Protocol) {
  return arms[kind].flatMap((arm) =>
    [1, 2, 3].flatMap((id) => {
      const name = arm + "-" + id;
      return isTube(kind) ? digits.map((d) => name + "\t" + d) : [name];
    }),
  );
}

export function template(kind: Protocol) {
  const groups = series(kind);
  const rows = Array.from({ length: 20 }, (_, i) =>
    shuffle(groups).map((key) => key + "\t" + (i + 1) + (isTube(kind) ? "\t\t" : "\t")),
  );
  return [columns[kind].join("\t"), ...rows.flat()].join("\r\n");
}

export function assess(kind: Protocol, contents: string) {
  const lines = contents
    .replace(/^\uFEFF/, "")
    .replace(/\r/g, "")
    .replace(/\n+$/, "")
    .split("\n");
  if (lines.shift() !== columns[kind].join("\t"))
    return "첫 줄과 탭 구분을 확인하세요. 이 시험의 원본 양식이 필요합니다.";
  const groups = series(kind);
  const buckets = new Map(groups.map((key) => [key, new Map<number, number>()]));
  const strike = isTube(kind);
  let failed = 0;
  for (const [i, line] of lines.entries()) {
    const cells = line.split("\t").map((cell) => cell.trim());
    const key = cells.slice(0, strike ? 2 : 1).join("\t");
    const bucket = buckets.get(key);
    const [repeat, status, v] = cells.slice(strike ? 2 : 1);
    const label = i + 2 + "행";
    if (status === "STOP")
      return label + "에서 시험 중단이 보고됐습니다. 담당자의 원인 검토가 끝날 때까지 판정을 보류하세요.";
    if (!bucket || !/^([1-9]|1\d|20)$/.test(repeat ?? "") || bucket.has(+repeat))
      return label + "의 시편, 숫자, 반복 번호가 잘못됐거나 중복됐습니다.";
    if (cells.length > columns[kind].length)
      return label + "에 열이 더 있습니다. 비고는 별도 파일에 적어 주세요.";
    if (strike) {
      if (status === "MISS" || status === "GHOST") {
        failed++;
        bucket.set(+repeat, 0);
      } else if (status === "OK" && /^[0-9]+(?:\.[0-9]+)?$/.test(v) && Number.isFinite(+v) && +v > 0) {
        bucket.set(+repeat, +v);
      } else return label + "의 상태와 점화 전압을 확인하세요. OK에는 양수 전압이 필요합니다.";
    } else {
      if (status !== "0" && status !== "1") return label + "의 사건 유무를 0 또는 1로 적으세요.";
      bucket.set(+repeat, +status);
    }
  }
  if (lines.length !== groups.length * 20)
    return "회차가 빠졌습니다. 전체 " + (groups.length * 20).toLocaleString("ko-KR") + "행이 필요합니다.";
  if (failed)
    return (
      "미점화 또는 오점등 " +
      failed +
      "회가 있습니다. 실패를 제외해 전압을 계산하지 않습니다. 원인을 확인하고 구조 비교를 보류하세요."
    );
  const stats = groups.map((key) => {
    const readings = buckets.get(key)!;
    const samples = Array.from({ length: 20 }, (_, i) => readings.get(i + 1)!);
    return {
      key: key.replace("\t", " · 숫자 "),
      samples,
      value: strike ? samples.slice().sort((a, b) => a - b)[18] : samples.reduce((a, b) => a + b, 0),
    };
  });
  if (strike) {
    const worst = (arm: string) =>
      stats.filter((x) => x.key.startsWith(arm)).sort((a, b) => b.value - a.value)[0];
    const a = worst(arms[kind][0]),
      b = worst(arms[kind][1]);
    const change = (a.value - b.value) / a.value;
    const summary = [
      a.key + "에서 최악값 " + a.value + " V",
      b.key + "에서 최악값 " + b.value + " V",
      "감소율 " +
        (100 * change).toFixed(2) +
        "% · 상대 목표 " +
        (b.value <= a.value * 0.85 ? "달성" : "미달") +
        " · 120 V 목표 " +
        (b.value <= 120 ? "달성" : "미달"),
      kind === "planar"
        ? "전압만 집계했습니다. 위치 변화와 판독성, 표면 상태, 열화와 제작비를 별도로 확인하세요."
        : "전압만 집계했습니다. 비교 조건과 두 망 전류, 숫자 판독률, 열화를 별도로 확인하세요.",
    ].join("\n");
    return { summary, stats };
  }
  const pass = stats.every(({ key, value }) => (key.startsWith(arms[kind][0]) ? value >= 16 : value <= 1));
  const summary = [
    ...arms[kind].map(
      (arm) =>
        arm +
        " 1·2·3번  " +
        stats
          .filter((x) => x.key.startsWith(arm))
          .map((x) => x.value)
          .join(" / ") +
        "회",
    ),
    pass
      ? "횟수 기준을 충족합니다. 두 방향 위치와 분광, 관찰자 시험을 진행하세요."
      : kind === "alloy"
        ? "금속 이동에 따른 빛을 분리하지 못했습니다. 자국, 누설과 대조 기록을 다시 확인하세요."
        : "구리만의 효과를 분리하지 못했습니다. 대조군과 영상 원본을 검토하세요.",
  ].join("\n");
  return { summary, stats };
}
