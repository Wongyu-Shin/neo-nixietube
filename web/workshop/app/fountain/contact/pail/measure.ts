import trials from "../../../data/pailCircuit.json"

export const samples = ["양의 교정", "음의 교정", "대조 전", "대조 후", "시료 전", "시료 후"]
export const labels = [
  "교정용 (nF)",
  "양의 변화 (mV)",
  "음의 변화 (mV)",
  "한 눈금 (mV)",
  "측정 한계 ± (mV)",
]
export const times = ["0.5 s", "1.5 s", "2.5 s", "4.5 s"]
export function example(trial: (typeof trials)[number], inverse = false) {
  const { high, low, blank, sample, opposite, up, down } = trial
  return {
    settings: [1, up, down, 0.1, 200].map(String),
    rows: [high, low, blank, blank, blank, inverse ? opposite : sample].map((x) => x.map(String)),
  }
}
export function blank() {
  return { settings: labels.map(() => ""), rows: samples.map(() => times.map(() => "")) }
}
type Meter = ReturnType<typeof example>
export function read(x: string) {
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(x.trim()) || x.length > 16)
    throw Error("모든 칸에 부호를 포함한 십진수만 넣으세요.")
  return Number(x)
}
export function observation(a: number[]) {
  const [start, during, inside, finish] = a
  return {
    signal: (start + finish) / 2 - inside,
    drift: finish - start,
    shift: inside - during - (finish - start) / 4,
  }
}
export function reduce({ settings, rows }: Meter) {
  if (
    settings.length !== labels.length ||
    rows.length !== samples.length ||
    rows.some((x) => x.length !== 4)
  )
    throw Error("설정 다섯 칸과 여섯 줄의 전압을 확인하세요.")
  const [cap, up, down, lsb, clip] = settings.map(read)
  const a = rows.map((v) => v.map(read))
  if (cap < 0.8 || cap > 1.2)
    throw Error("교정용 1 nF의 실측값을 nF 단위로 확인하세요. 이 회로의 계산 범위는 0.8~1.2 nF입니다.")
  if (up < 50 || up > 150 || down > -50 || down < -150)
    throw Error("U에서 잰 두 교정 변화량을 확인하세요. 양의 값과 음의 값 각각 50~150 mV 범위입니다.")
  if (lsb <= 0 || clip <= 0 || clip > 2500 || 10 * lsb >= Math.min(up, -down))
    throw Error("측정 한계와 한 눈금을 확인하세요. 교정 변화는 열 눈금보다 커야 합니다.")
  if (a.flat().some((v) => Math.abs(v) + lsb >= clip) || Math.max(up, -down) + lsb >= clip)
    throw Error("입력한 측정 한계에 닿았습니다. 같은 범위에서 다시 기록하세요.")
  const views = a.map(observation)
  const [hi, lo, b0, b1, s0, s1] = views
  const plus = hi.signal / (cap * up),
    minus = lo.signal / (cap * down),
    k = (plus + minus) / 2
  const warnings: string[] = []
  if (plus <= 0 || minus <= 0)
    throw Error("교정 부호가 반대이거나 신호가 없습니다. 기준점과 전압 단자를 확인하세요.")
  if (Math.max(Math.abs(plus - 1), Math.abs(minus - 1)) > 0.12 || Math.abs(plus - minus) > 0.05 * k)
    warnings.push("교정 감도 또는 두 방향의 차이가 큽니다.")
  const drift = Math.max(...views.map((v) => Math.abs(v.drift)))
  if (drift > 10) warnings.push("꺼낸 뒤 전압이 처음과 10 mV 넘게 다릅니다.")
  const moving = views
    .map((v, i) => (Math.abs(v.shift) > Math.max(4 * lsb, 0.03 * Math.abs(v.signal)) ? samples[i] : ""))
    .filter(Boolean)
  if (moving.length) warnings.push(moving.join(" · ") + "에서 머무는 동안 전압이 변합니다.")
  const control = b1.signal - b0.signal
  const net = s1.signal - s0.signal - control
  const limit = Math.max(8 * lsb, 2 * Math.abs(control))
  const charge = net / k
  if (Math.abs(net) <= limit) warnings.push("대조 변화 또는 눈금의 영향을 가려내기 어렵습니다.")
  const outside = Math.max(...views.slice(2).map((v) => Math.abs(v.signal)))
  if (outside > 1.2 * Math.max(hi.signal, -lo.signal))
    warnings.push("개별 신호가 교정한 크기를 크게 벗어났습니다.")
  return { plus, minus, k, views, charge, drift, control: control / k, limit: limit / k, warnings }
}

export function record(entry: Meter, mode: string) {
  const result = reduce(entry)
  const data = [
    ["source", mode],
    ["cal_nF", "positive_mV", "negative_mV", "step_mV", "range_mV"],
    entry.settings.map(read),
    ["run", "outside0_mV", "early_mV", "inside_mV", "outside2_mV", "S_mV", "hold_shift_mV"],
    ...entry.rows.map((x, i) => [
      samples[i],
      ...x.map(read),
      result.views[i].signal,
      result.views[i].shift,
    ]),
    ["net_pC", "control_pC", "floor_pC", "review"],
    [result.charge, result.control, result.limit, result.warnings.join(" / ") || "단일 비교"],
  ]
  return (
    "\uFEFF" +
    data.map((row) => row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(",")).join("\r\n")
  )
}
