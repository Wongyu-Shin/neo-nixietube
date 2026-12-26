// Equivalent-time damped sinusoid. Units are microseconds, kHz and microhenries.
// Timing origin and gain are intentionally free. Never fit missing ADC points.
const count = 192
const sets = { RING1: ["A", "B", "C", "D"], COIN1: ["Q", "R", "S", "T", "U"] } as const
type Letter = (typeof sets)[keyof typeof sets][number]
export type Block = { key: Letter; zero: number; first: number[]; second: number[] }

export function readBlocks(input: string, mode: keyof typeof sets = "RING1"): Block[] {
  const order: readonly Letter[] = sets[mode]
  if (input.length > 22000) throw Error(order.join("·") + " 묶음을 한 번씩만 붙여 넣어 주세요.")
  const lines = input
    .split(/\r?\n/)
    .map((row) => row.trim())
    .filter((row) => row && row !== "READY")
  const parsed = new Map<string, Block>()
  let i = 0
  while (i < lines.length) {
    const head = /^(RING1|COIN1),([A-DQ-U]),(\d{3})$/.exec(lines[i++])
    if (!head || head[1] !== mode || !order.includes(head[2] as Letter))
      throw Error(
        "첫 줄의 " + mode + ",문자,기준값과 마지막 줄의 END,문자를 확인하세요. 시각 표시는 끕니다.",
      )
    const key = head[2] as Letter,
      zero = Number(head[3])
    if (parsed.has(key)) throw Error(key + " 묶음이 두 번 나왔습니다.")
    if (mode === "COIN1" && order[parsed.size] !== key)
      throw Error(order[parsed.size] + "부터 측정 순서대로 넣어 주세요.")
    if (zero < 410 || zero > 614) throw Error(key + "의 전압 기준이 범위를 벗어났습니다.")
    const first: number[] = [],
      second: number[] = []
    for (let j = 0; j < count; j++) {
      const p = /^(0|[1-9]\d{0,2}),(\d{3,4}),(\d{3,4})$/.exec(lines[i++] ?? "")
      if (!p || Number(p[1]) !== j)
        throw Error(key + "의 " + j + "번 줄을 확인하세요. 한 묶음은 0번부터 191번까지입니다.")
      const a = Number(p[2]),
        b = Number(p[3])
      if (Math.min(a, b) < 410 || Math.max(a, b) > 1638)
        throw Error(key + "의 " + j + "번이 보드의 허용 범위를 벗어났습니다.")
      first.push(a / 2)
      second.push(b / 2)
    }
    if (lines[i++] !== "END," + key) throw Error(key + "의 END 줄이 없거나 다른 문자입니다.")
    parsed.set(key, { key, zero, first, second })
  }
  const missing = order.filter((k) => !parsed.has(k))
  if (missing.length) throw Error(missing.join("·") + " 묶음이 더 필요합니다.")
  return order.map((k) => parsed.get(k)!)
}

// Remove the two orthogonal basis functions 1 and (t - mean(t)) from
// data and both quadratures before solving the remaining two unknowns.
const mid = (count - 1) / 2
const secondMoment = (count * (count * count - 1)) / 12
const omega = (2 * Math.PI) / 1000
const average = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length
const spread = (x: number[]) => Math.max(...x) - Math.min(...x)
export function fit(x: number[]) {
  if (x.length !== count || !x.every(Number.isFinite)) throw Error("192개 값을 확인하세요.")
  const centre = average(x)
  const slope = x.reduce((s, v, j) => s + (j - mid) * v, 0) / secondMoment
  const y = x.map((v, j) => v - centre - slope * (j - mid))
  const energy = y.reduce((s, v) => s + v * v, 0)
  if (energy < 1) throw Error("진동이 없습니다. USB를 빼고 코일과 접속부를 확인합니다.")
  const trial = (f: number, a: number) => {
    const dr = Math.exp(-a),
      cr = dr * Math.cos(omega * f),
      si = dr * Math.sin(omega * f)
    let c = 1,
      s = 0,
      A = 0,
      B = 0,
      H = 0,
      Y = 0,
      Z = 0,
      U = 0,
      V = 0,
      S = 0,
      T = 0
    for (let i = 0; i < count; i++) {
      const dt = i - mid
      A += c * c
      B += s * s
      H += c * s
      Y += c * y[i]
      Z += s * y[i]
      U += c
      V += s
      S += dt * c
      T += dt * s
      const next = c * cr - s * si
      s = s * cr + c * si
      c = next
    }
    A -= (U * U) / count + (S * S) / secondMoment
    B -= (V * V) / count + (T * T) / secondMoment
    H -= (U * V) / count + (S * T) / secondMoment
    const det = A * B - H * H
    const p = (Y * B - Z * H) / det,
      q = (Z * A - Y * H) / det
    const base = centre - (p * U + q * V) / count
    const tilt = slope - (p * S + q * T) / secondMoment
    return { f, a, base, tilt, p, q, score: Math.min(1, (p * Y + q * Z) / energy) }
  }
  let best = trial(34, 0.01)
  for (let f = 22; f <= 46; f += 2)
    for (const a of [0.003, 0.009, 0.016, 0.025, 0.04]) {
      const val = trial(f, a)
      if (val.score > best.score) best = val
    }
  for (let j = 0; j < 14; j++) {
    const { f, a } = best
    for (const df of [-1, 0, 1])
      for (const da of [-1, 0, 1]) {
        if (!df && !da) continue
        const t = trial(f + df * 2 ** -j, Math.max(0, a + da * 0.008 * 2 ** -j))
        if (t.score > best.score) best = t
      }
  }
  const { f, a, p, q, base, tilt, score } = best
  const fitted = y.map(
    (_, t) =>
      base +
      tilt * (t - mid) +
      Math.exp(-a * t) * (p * Math.cos(omega * f * t) + q * Math.sin(omega * f * t)),
  )
  const errors = x.map((v, j) => v - fitted[j])
  const noise = Math.sqrt(average(errors.map((e) => e * e)))
  // omega_d^2 = 1/(LC) - (Rs/L - 1/(Rp*C))^2 / 4,  alpha=(Rs/L+1/(Rp*C))/2
  const C = 0.22
  const microH = 1 / (C * ((omega * f) ** 2 + (a - 1 / (680 * C)) ** 2))
  return {
    f,
    a,
    score,
    microH,
    amplitude: Math.hypot(p, q),
    base,
    tilt,
    noise,
    worst: Math.max(...errors.map(Math.abs)),
    fitted,
  }
}
export function contrast(a: number, b: number) {
  if (a <= 0 || b <= 0 || !Number.isFinite(a + b)) throw Error("두 값 모두 양수여야 합니다.")
  return (a - b) / (a + b)
}
export function measureBlock({ key, first, second, zero }: Block) {
  const raw = first.map((v, j) => (v + second[j]) / 2)
  const pair = [fit(first), fit(second)]
  const corr = fit(raw)
  const reasons: string[] = []
  if ([corr, ...pair].some((v) => v.microH < 70 || v.microH > 140 || v.a < 0.0015 || v.a > 0.033))
    reasons.push("주기 또는 감쇠가 예상 범위 밖입니다.")
  if (corr.score < 0.86 || pair.some((v) => v.score < 0.78) || corr.amplitude < 6 || corr.worst > 7)
    reasons.push("진동에 비해 잡음이나 이상치가 큽니다.")
  if (Math.abs(corr.base - zero) > 8 || Math.abs(corr.tilt) * count > 8)
    reasons.push("기준 전압이 바뀌었습니다.")
  if (Math.abs(pair[0].f - pair[1].f) > 0.006 * corr.f)
    reasons.push("두 번 잰 주파수가 0.6% 넘게 다릅니다.")
  return { key, raw, pair, corr, reasons }
}
export type Reading = ReturnType<typeof measureBlock>

export function analyse(input: string) {
  const parts = readBlocks(input)
  const results = parts.map(measureBlock)
  const [a, b, c, d] = results.map((q) => q.corr.microH)
  const right = contrast(a, b),
    left = contrast(c, d)
  const diff = Math.abs(right) - Math.abs(left)
  const issues = results.flatMap((q) => q.reasons.map((r) => q.key + " · " + r))
  const baseline = (a + b + c + d) / 4
  if (spread(parts.map((q) => q.zero)) > 12) issues.push("A~D 사이에 전압 기준이 바뀌었습니다.")
  if (Math.abs(a + b - c - d) > 0.03 * baseline)
    issues.push("좌우 평균 차이가 1.5%를 넘습니다. 선과 접점 위치를 고정하세요.")
  if (left * right <= 0)
    issues.push("좌우의 연결 방향이 일치하지 않습니다. 같은 쪽에서 본 감는 방향을 확인하세요.")
  return { results, baseline, right, left, diff, issues }
}

export type Result = ReturnType<typeof analyse>
export const matched = "아래 코일을 따라 큰 쪽이 바뀌고 가운데에서 차이가 줄었습니다."
export function compare([right, middle, left]: Result[]) {
  if (!(right && middle && left) || [right, middle, left].some((x) => x.issues.length))
    return "세 배치에서 모두 판독할 수 있는 기록이 필요합니다."
  if (spread([right.baseline, middle.baseline, left.baseline]) > 0.02 * middle.baseline)
    return "다시 측정합니다. 세 배치의 평균값이 2% 넘게 갈렸습니다."
  if ([middle, left].some((s) => s.right * right.right <= 0))
    return "연결 방향을 한 번 정하면 세 배치에서 유지하세요."
  if (Math.abs(middle.diff) > 0.015)
    return "가운데에서 이미 한쪽이 큽니다. 간격과 금속 물체, 선의 경로를 확인하세요."
  if (right.diff < 0.025 || left.diff > -0.025) return "위치를 바꿔도 큰 쪽이 충분히 바뀌지 않았습니다."
  if (Math.abs(right.diff + left.diff) > 0.02)
    return "방향은 바뀌었지만 크기가 다릅니다. 좌우 높이와 배선을 다시 비교하세요."
  return matched
}
export function judge(results: Result[]) {
  const verdict = compare(results)
  if (verdict !== matched) return verdict
  const raised = results[3]
  if (!raised || raised.issues.length) return "받침을 30 mm 높여 잰 네 묶음이 더 필요합니다."
  const means = results.map((v) => v.baseline)
  if (spread(means) > 0.02 * means[1]) return "높이 대조까지 포함한 평균값이 2% 넘게 달라졌습니다."
  if (Math.max(Math.abs(raised.left), Math.abs(raised.right)) > 0.012)
    return "높여도 차이가 남습니다. 전선 경로와 주변 금속부터 확인하세요."
  if (raised.right * results[0].right <= 0) return "높이 대조에서 연결 방향이 달라졌습니다."
  return matched
}
