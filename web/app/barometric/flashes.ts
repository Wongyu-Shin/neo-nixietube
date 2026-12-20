// /lab#photo exports a quoted header and seven numeric fields, with no embedded delimiters.
const header = "time_s,sample,reference,difference,saturated_fraction,threshold,baseline_s";
function fields(line: string) {
  return line.split(",").map((value) => value.trim().replace(/^"([^"]*)"$/, "$1"));
}

export function scoreClip(csv: string, timestamps: string) {
  const turns = timestamps
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (turns.length !== 20 || turns.some((x) => !Number.isFinite(x) || x < 30))
    throw new Error("30초 이후의 반전 시각 20개를 초 단위로 입력하세요.");
  if (turns.some((t, i) => i > 0 && t - turns[i - 1] <= 0.5))
    throw new Error("시간순으로 입력하고 각 반전의 간격을 0.5초보다 길게 두세요.");

  const [first, ...lines] = csv.trim().split(/\r?\n/);
  if (fields(first).join(",") !== header || !lines.length)
    throw new Error("실험실에서 내보낸 light-samples.csv 원본을 선택하세요.");
  let last = -1;
  const frames = lines.map((line) => {
    const tokens = fields(line);
    const values = tokens.map(Number);
    const [time, sample, reference, diff, saturation, , baseline] = values;
    if (
      tokens.length !== 7 ||
      tokens.includes("") ||
      !values.every(Number.isFinite) ||
      time < 0 ||
      time <= last ||
      Math.min(sample, reference) < 0 ||
      Math.max(sample, reference) > 255.000001 ||
      Math.abs(sample - reference - diff) > 1e-6 ||
      saturation < 0 ||
      saturation > 1
    )
      throw new Error("잘못된 표본이나 중복 시각이 있습니다. 원본 영상을 다시 분석하세요.");
    if (baseline !== 30) throw new Error("실험실에서 ‘셀 시험 · 30초 기준’을 선택해 다시 내보내세요.");
    if (saturation > 0) throw new Error("시편의 밝기가 포화되었습니다. 노출을 낮춰 다시 촬영하세요.");
    if (time - Math.max(last, 0) > 0.100001)
      throw new Error("0.1초보다 긴 표본 공백이 있습니다. 원본 촬영 속도와 브라우저 재생 상태를 확인하세요.");
    last = time;
    return { time, diff };
  });
  if (last < turns[19] + 0.5) throw new Error("마지막 반전 이후 0.5초까지 촬영한 영상이 필요합니다.");

  const baseline = frames.filter((f) => f.time < 30);
  const mean = baseline.reduce((s, f) => s + f.diff, 0) / baseline.length;
  const sd = Math.sqrt(baseline.reduce((s, f) => s + (f.diff - mean) ** 2, 0) / baseline.length);
  const threshold = mean + Math.max(2, 5 * sd);
  const edges = frames.filter(
    (f, i) =>
      f.time >= 30 && f.diff > threshold && (frames[i - 1].time < 30 || frames[i - 1].diff <= threshold),
  );
  const delays = turns.map((t) => {
    const hit = edges.find((f) => f.time >= t && f.time <= t + 0.5);
    return hit ? Math.round((hit.time - t) * 1000) : null;
  });
  const positive = delays.filter((d): d is number => d !== null).sort((a, b) => a - b);
  const n = positive.length;
  const median = n ? (positive[Math.floor((n - 1) / 2)] + positive[Math.floor(n / 2)]) / 2 : null;
  const outside = edges.filter((f) => !turns.some((t) => f.time >= t && f.time <= t + 0.5)).length;
  return { delays, hits: n, median, threshold, outside };
}
