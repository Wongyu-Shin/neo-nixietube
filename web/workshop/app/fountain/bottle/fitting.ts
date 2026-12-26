import { bottle, cups } from "./catalog"

export const paperThickness = 0.1
export const templateHeight = bottle.height + paperThickness
export function press(index: number, requested: number) {
  const cup = cups[index]
  if (!cup || requested < 0 || requested > 110 || !Number.isFinite(requested))
    throw new Error("종이 원통의 위치를 확인하세요.")
  const radial = (bottle.minNeck - cup.width) / 2
  const lift = radial <= 0 ? Math.max(templateHeight, requested) : requested
  return {
    radial,
    lift,
    top: Math.max(templateHeight, lift + cup.height),
    blocked: requested <= templateHeight && radial <= 0,
    inside: lift + cup.height <= bottle.height,
    strip: Math.PI * (cup.width - paperThickness),
  }
}

const places = {
  tube30: [-52, 0, 11],
  tube26: [0, 0, 0],
  tube22: [49, 0, 17],
} as const
export function offset(group: string, diameter: number, lift: number) {
  // Bake-free translations of the three sleeves from their positions in the GLB.
  const key = ("tube" + diameter) as keyof typeof places
  const pos = places[key]
  if (!pos) return
  if (group === key) return [-pos[0], lift, -pos[2]] as const
  if (group === "tube26") return pos
}

export const blank = {
  path: "",
  stock: "",
  recovery: "",
  room: "",
  high: "",
  stand: "",
  bottom: "",
  seat: "",
  inner: "",
}
export type Fields = typeof blank
export function demo(index: number): Fields {
  const a = cups[index]
  return {
    path: "27",
    stock: String(a.width),
    recovery: String(a.width + 0.4),
    room: "78",
    high: String(a.height + 0.5),
    stand: "3",
    bottom: "3.5",
    seat: "0.5",
    inner: "2",
  }
}
const parse = (s: string) => {
  if (!s.trim()) return null
  return /^(?:\d+(?:\.\d*)?|\.\d+)$/.test(s.trim()) ? Number(s) : NaN
}
// Each figure is already a worst-case limit. Do not combine nominal
// sizes and random uncertainty as if they were manufacturer tolerances.
export function inspect(values: Fields, radial: number, vertical: number, mouth = 0) {
  const names = Object.keys(values) as (keyof Fields)[]
  const f = Object.fromEntries(names.map((k) => [k, parse(values[k])])) as Record<
    keyof Fields,
    number | null
  >
  const missing = names.filter((k) => f[k] === null)
  if (
    ![radial, vertical, mouth].every((x) => Number.isFinite(x) && x >= 0) ||
    names.some((k) => {
      const v = f[k]
      return v !== null && (!Number.isFinite(v) || v < 0 || (v === 0 && k !== "seat"))
    })
  )
    return "밀리미터 단위의 양수를 넣으세요. 추가 간격만 0이 가능합니다."
  const { path, stock, recovery, room, high, stand, bottom, seat, inner } = f
  if (stock !== null && stock <= mouth) return "내컵의 바깥 폭은 목 안지름보다 커야 합니다."
  if (stock !== null && recovery !== null && recovery < stock)
    return "회수할 때에는 컵을 포함한 전체 폭을 넣으세요."
  if (
    (path !== null && path >= bottle.width) ||
    (room !== null && room >= bottle.height) ||
    (high !== null && inner !== null && inner >= high) ||
    (bottom !== null && room !== null && bottom + room + (seat ?? 0) > bottle.height + 0.0001)
  )
    return "바깥 병은 지름 56 mm, 높이 100 mm입니다. 통로·공간과 유리 바닥의 치수가 서로 맞는지 확인하세요."
  const side = path === null || stock === null ? null : (path - stock) / 2
  const takeout = path === null || recovery === null ? null : (path - recovery) / 2
  const above = room === null || high === null ? null : room - high
  const gap =
    stand === null || bottom === null || seat === null || inner === null
      ? null
      : stand + bottom + seat + inner
  const fail =
    (side !== null && (side <= 0 || side + 1e-9 < radial)) ||
    (takeout !== null && (takeout <= 0 || takeout + 1e-9 < radial)) ||
    (above !== null && (above <= 0 || above + 1e-9 < vertical))
  const status = fail ? "여유 부족" : missing.length ? "치수 미확인" : "치수상 후보"
  return { side, takeout, above, gap, status, missing }
}
