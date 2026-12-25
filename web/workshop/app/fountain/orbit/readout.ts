import around from "../../data/orbitAround.json"
import twin from "../../data/orbitTwin.json"
export const arrangements = ["한 줄에 네 방향", "두 층에 두 방향"] as const
export const readings = [around, twin]
export const cases = [
  "한 바퀴 유지",
  "100 ms",
  "10 ms",
  "1 ms",
  "고정된 띠",
  "낮은 띠",
  "높은 띠",
  "한쪽만 대전",
  "부호가 바뀌는 띠",
  "같은 부호 혼합",
  "반대 부호 혼합",
] as const
export const captions = [
  "금속이 물러난 자리에 한 바퀴 동안 전하가 남습니다.",
  "처음 생긴 전하가 100 ms마다 약 37%로 줄어듭니다.",
  "처음 생긴 전하가 10 ms마다 약 37%로 줄어듭니다.",
  "처음 생긴 전하가 1 ms마다 약 37%로 줄어듭니다.",
  "처음부터 높이 5.2~6.4 mm에 균일한 전하가 있습니다.",
  "처음부터 높이 5.0~5.4 mm에 전하가 있습니다.",
  "처음부터 높이 6.0~6.5 mm에 전하가 있습니다.",
  "높이 5.2~6.4 mm에서 동쪽보다 약 14° 북쪽을 중심으로 폭 120°인 구간만 세 배의 밀도로 대전됐습니다.",
  "높이 5.2~6.4 mm에서 둘레를 따라 부호가 두 번씩 바뀝니다. 밀도는 cos(2θ)에 비례합니다.",
  "새로 남은 전하와 높이 5.2~6.4 mm에 미리 있던 전하가 같은 부호입니다.",
  "새로 남은 전하와 높이 5.2~6.4 mm에 미리 있던 전하가 반대 부호입니다.",
]
type Channels = number[][]
// Twice the complex Fourier coefficient in the one-turn convention.
// Remove DC first. Opposed pairs reject a common-mode input.
function tone(a: number[], k: number) {
  let x = 0,
    y = 0
  const dc = a.reduce((x, y) => x + y, 0) / a.length
  for (let i = 0; i < a.length; ++i) {
    const phi = (i * 2 * Math.PI * k) / a.length
    x += (a[i] - dc) * Math.cos(phi)
    y += (a[i] - dc) * Math.sin(phi)
  }
  return (Math.hypot(x, y) * 2) / a.length
}
export function analyze(q: Channels, vertical = false, turns = 1) {
  if (
    !Number.isInteger(turns) ||
    turns < 1 ||
    q.length < turns * 8 ||
    q.some((row) => row.length !== 4 || !row.every(Number.isFinite))
  )
    throw Error("동시각에 네 전극을 모두 읽어야 합니다.")
  const num = vertical
    ? tone(
        q.map(([, , a, b]) => a - b),
        turns,
      )
    : tone(
        q.map(([e, n, w, s]) => (e + w - n - s) / 4),
        2 * turns,
      )
  const den = vertical
    ? tone(
        q.map(([a, b]) => a - b),
        turns,
      )
    : Math.hypot(
        tone(
          q.map(([e, , w]) => (e - w) / 2),
          turns,
        ),
        tone(
          q.map(([, n, , s]) => (n - s) / 2),
          turns,
        ),
      ) / Math.SQRT2
  return { den, num, ratio: den > 1e-10 ? num / den : null }
}
export function bounds(index: number, start: number, end: number) {
  const points = readings[index].tests.flatMap((r) => r.values.slice(start, end).map((v) => v[2]))
  return [Math.min(...points), Math.max(...points)]
}
export const header = "time_s,east_pC,north_pC,west_pC,south_pC"
export function decode(raw: string) {
  const lines = raw
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/)
  if (lines.shift()?.trim() !== header) throw Error("첫 줄에 예시 파일과 같은 열 이름과 단위를 써 주세요.")
  if (lines.length < 8 || lines.length > 50000) throw Error("한 파일에 8~50,000개 시점을 넣어 주세요.")
  const values = lines.map((line, i) => {
    const fields = line.split(",").map((v) => v.trim())
    const row = fields.map((v) => Number(v))
    if (
      fields.length !== 5 ||
      fields.some((v) => !/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/.test(v)) ||
      row.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e10)
    )
      throw Error(i + 2 + "번째 줄의 숫자나 열 수를 확인하세요.")
    return row
  })
  const dt = (values.at(-1)![0] - values[0][0]) / (values.length - 1)
  if (dt <= 0 || values.some((v, i) => Math.abs(v[0] - values[0][0] - i * dt) > 0.01 * dt))
    throw Error("시각을 초 단위로 오름차순, 일정한 간격으로 맞춰 주세요.")
  const periods = values.length * dt * 6.2
  const turns = Math.round(periods)
  if (turns < 1 || Math.abs(turns - periods) > 0.01 || values.length < 8 * turns)
    throw Error("6.2 Hz의 정수 주기를 한 바퀴당 8점 이상으로 넣고, 끝점은 반복하지 마세요.")
  const channels = values.map((v) => v.slice(1))
  return { turns, count: channels.length, ...analyze(channels, false, turns) }
}
export function example(index: number) {
  const q = around.measurements[index]
  return [header, ...q.map((v, i) => [i / q.length / 6.2, ...v].join(","))].join("\n") + "\n"
}
// Worst case absolute amplitude error from a bounded error per simultaneous channel.
export function ratioRange(den: number, num: number, error: number) {
  const delta = 2 * error
  return den > delta + 1e-10
    ? [Math.max(0, num - delta) / (den + delta), (num + delta) / (den - delta)]
    : null
}
