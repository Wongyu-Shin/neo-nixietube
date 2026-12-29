import { area, inverse, row, initial } from "./field"

export type Pair = [number, number]
export type Trace = [number, number, number][]
export type Settings = { c: Pair; r: Pair; cal: Pair; step: number; clip: number; lsb: number }
export const nominal: Settings = { c: [2, 2], r: [10, 10], cal: [1, 1], step: 100, clip: 100, lsb: 0.1 }
export const maxBytes = 12 * 1024 * 1024
const names = ["top+", "top-", "bottom+", "bottom-"]
const w = row(initial).ring
const mean = (a: number[]) => a.reduce((v, b) => v + b, 0) / a.length
function sd(a: number[]) {
  const m = mean(a)
  return Math.sqrt(a.reduce((n, x) => n + (x - m) ** 2, 0) / (a.length - 1))
}
export function parse(text: string) {
  const lines = text
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/)
  if (lines.length > 300001 || text.length > maxBytes)
    throw new Error("30만 행, 12 MB 이내의 CSV를 사용하세요.")
  if (lines.shift()?.trim() !== "run,t_ms,top_mV,bottom_mV")
    throw new Error("첫 행을 run,t_ms,top_mV,bottom_mV 로 맞춰 주세요.")
  const traces = new Map<string, Trace>()
  let demo: boolean | undefined
  let last = ""
  for (const [i, line] of lines.entries()) {
    const parts = line.split(",").map((t) => t.trim())
    const label = parts[0]
    const isDemo = label.startsWith("demo.")
    const name = isDemo ? label.slice(5) : label
    if (demo !== undefined && isDemo !== demo) throw new Error("예제와 사용자 기록을 섞을 수 없습니다.")
    demo = isDemo
    if (parts.length !== 4 || (!names.includes(name) && !/^(blank|sample)[1-9]\d{0,3}$/.test(name)))
      throw new Error(i + 2 + "행의 시험 이름이나 열 수를 확인하세요.")
    if (!traces.has(name)) traces.set(name, [])
    const list = traces.get(name)!
    const fields = parts.slice(1)
    if (
      fields.some(
        (t) =>
          !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(t) ||
          !Number.isFinite(+t) ||
          Math.abs(+t) > 1e7,
      )
    )
      throw new Error(i + 2 + "행에 숫자가 없거나 범위를 벗어났습니다.")
    const [t, a, b] = fields.map(Number)
    if (list.length && (last !== name || t <= list[list.length - 1][0]))
      throw new Error(i + 2 + "행의 시험이 중복되거나 시간이 증가하지 않습니다.")
    list.push([t, a, b])
    last = name
  }
  if (!traces.size) throw new Error("데이터가 없습니다.")
  return { demo: !!demo, traces }
}
export function integrate(points: Trace, s: Settings) {
  const start = points.findIndex((p) => p[0] === 0)
  if (start < 5 || start > points.length - 6)
    throw new Error("0 ms 행과 앞뒤로 각각 다섯 점 이상이 필요합니다.")
  const end = points.length - 1
  const dtMax = Math.min(s.c[0] * s.r[0], s.c[1] * s.r[1]) / 20
  for (let i = 0; i < points.length; i++) {
    const [t, a, b] = points[i]
    if (Math.max(Math.abs(a), Math.abs(b)) >= s.clip)
      throw new Error("입력 한계에 닿았습니다. 파형 잘림과 전압 범위를 확인하세요.")
    if (i > 0 && (t <= points[i - 1][0] || t - points[i - 1][0] > dtMax + 1e-8))
      throw new Error("시간 간격을 두 채널 중 더 짧은 RC의 1/20 이하로 맞추세요.")
  }
  function side(index: 0 | 1) {
    const col = index + 1
    const base = mean(points.slice(0, start).map((p) => p[col]))
    let integral = 0
    for (let i = start + 1; i <= end; i++) {
      const a = points[i - 1],
        b = points[i]
      integral += ((a[col] - base + (b[col] - base)) * (b[0] - a[0])) / 2
    }
    const stored = s.c[index] * (points[end][col] - points[start][col])
    const leak = integral / s.r[index]
    return { stored, leak, total: stored + leak, base }
  }
  return { top: side(0), bottom: side(1), duration: points[end][0] }
}

export function analyze(input: ReturnType<typeof parse>, s: Settings) {
  const { traces, demo } = input
  if (
    ![...s.c, ...s.r, ...s.cal, s.step, s.clip, s.lsb].every(
      (x) => Number.isFinite(x) && x > 0 && x <= 1e6,
    ) ||
    s.clip <= s.lsb ||
    s.c.some((v, i) => v < s.cal[i])
  )
    throw new Error("양수를 입력하세요. 전체 용량은 교정용 용량 이상이어야 합니다.")
  const trials = Array.from(traces, ([name, trace]) => {
    try {
      const { top, bottom, duration } = integrate(trace, s)
      return { name, trace, top, bottom, duration }
    } catch (e) {
      throw new Error(name + " · " + (e as Error).message)
    }
  })
  const checks = names.map((name, i) => {
    const row = trials.find((t) => t.name === name)
    if (!row) throw new Error("교정 파형 네 개가 필요합니다. " + name + " 기록을 넣으세요.")
    const target = s.cal[i < 2 ? 0 : 1] * s.step * (i % 2 ? -1 : 1)
    const [a, b] = i < 2 ? [row.top, row.bottom] : [row.bottom, row.top]
    return {
      name,
      target,
      primary: a.total,
      cross: b.total,
      ok: Math.abs(a.total / target - 1) <= 0.1 && Math.abs(b.total / target) <= 0.05,
    }
  })
  const valid = checks.every((x) => x.ok)
  const blank = trials.filter((x) => x.name.startsWith("blank"))
  const samples = trials.filter((x) => x.name.startsWith("sample"))
  const info = { demo, trials, checks, valid }
  if (!samples.length) return { ...info, result: null }
  if (blank.length < 5)
    throw new Error("시료를 해석하려면 같은 동작의 비접촉 기록이 다섯 개 이상 필요합니다.")
  const duration = blank[0].duration
  if ([...blank, ...samples].some((x) => Math.abs(x.duration - duration) > 1e-6))
    throw new Error("비접촉 기록과 시료 기록의 종료 시각을 같은 ms로 맞추세요.")
  const top = mean(blank.map((x) => x.top.total)),
    lower = mean(blank.map((x) => x.bottom.total))
  const corrected = (x: (typeof blank)[number]) => {
    const a = x.top.total - top,
      b = x.bottom.total - lower
    const { glass, metal } = inverse(w, a, b)
    return { name: x.name, glass, metal, density: glass / area(initial), sum: glass + metal, a, b }
  }
  const quiet = blank.map(corrected)
  const measured = samples.map(corrected)
  const main = inverse(w, 1, 0),
    secondary = inverse(w, 0, 1)
  // Worst-case one converter step in each difference and the baseline-subtracted integral.
  // Both sample and blank can err in opposite directions, hence the factor of two.
  const floors = s.c.map((c, i) => 2 * s.lsb * (c + duration / s.r[i]))
  const noise = Math.sqrt(1 + 1 / blank.length) * 3
  const bound = Math.max(
    noise * sd(quiet.map((x) => x.glass)),
    Math.abs(main.glass) * floors[0] + Math.abs(secondary.glass) * floors[1],
  )
  const balance = Math.max(
    noise * sd(quiet.map((x) => x.sum)),
    Math.abs(main.glass + main.metal) * floors[0] + Math.abs(secondary.glass + secondary.metal) * floors[1],
  )
  const q = mean(measured.map((m) => m.glass))
  const clear = measured.length >= 3 && measured.every((m) => Math.sign(q) * m.glass > bound)
  const matched = measured.every((m) => Math.abs(m.sum) <= balance && m.glass * m.metal < 0)
  return {
    ...info,
    result: {
      measured,
      bound,
      balance,
      top,
      lower,
      clear,
      matched,
      density: q / area(initial),
      noise: bound / area(initial),
    },
  }
}
