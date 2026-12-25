import data from "../../data/wall.json"
export const { tubes, offsets } = data
export type Tube = (typeof tubes)[number]
export const gaps = tubes[0].series.filter((r) => r.angle === 0 && r.medium === "alloy").map((r) => r.gap)
export const modes = ["필름 없이", "마른 벽 강조", "금속 강조"] as const

export function sample(t: Tube, shift: number, gap: number, mode: (typeof modes)[number]) {
  const rows = t.series.filter((r) => r.angle === shift)
  const i = modes.indexOf(mode)
  return ["air", "water", "alloy"].map((key, j) => {
    const r = rows.find((r) => r.medium === key && (j !== 2 || r.gap === gap))
    if (!r || i < 0) throw Error("이 조합의 광선 데이터가 없습니다.")
    return {
      name: ["마른 벽", "물", "합금"][j],
      total: r.signal[i],
      wall: r.target[i],
      front: r.front[i],
      other: r.spill[i],
    }
  })
}

export function polar(r: number, angle: number) {
  return [r * Math.sin((Math.PI * angle) / 180), r * Math.cos((Math.PI * angle) / 180)]
}
