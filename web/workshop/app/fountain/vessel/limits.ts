export function loadAt(torr: number, bore: number, volumeMl: number) {
  const delta = 101.325 * (1 - torr / 760)
  return {
    delta,
    percent: 100 * (1 - torr / 760),
    force: delta * 1e3 * Math.PI * (bore / 2000) ** 2,
    scale: (delta * volumeMl) / 1e3,
  }
}

export function wallArea(bore: number, travel: number, charge: number) {
  // Circumference multiplied by vertical displacement. Uniform one-way sweep.
  const area = Math.PI * bore * Math.max(0, travel)
  return { area, nC: (area * charge) / 1000 }
}
export function reaches(foot: number, radius: number, bore: number) {
  if (bore <= 2 * foot) return "바닥 접촉면부터 벽에 닿음"
  if (bore <= 2 * radius) return "옆구리만 먼저 닿음"
  return "가운데 놓으면 벽에 닿지 않음"
}
