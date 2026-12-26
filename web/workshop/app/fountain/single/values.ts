import data from "../../data/single.json"
import loads from "../../data/singleLoad.json"
import { number as n } from "../../paths"
export const labs = data.cases
export const names = ["유리 · 1.25 W", "유리 · 4 W", "백운모 · 1.25 W", "백운모 · 4 W"] as const
export const lengths = ["rings", "wire", "reserve", "peak"] as const
export type Wire = (typeof lengths)[number]
export const label = {
  rings: "영상의 원형 선",
  wire: "6.30 m 전체",
  reserve: "0.25 W 여유",
  peak: "순간값 제한",
} as const
export const mm = (x: number, places = 3) => (x < 0.0005 ? "0.001 mm 미만" : n(x, places) + " mm")
export const pc = (a: number) => n(a * 100, 1) + "%"
export function loadAt(which: number, wire: Wire, fine = true) {
  const { material, power } = labs[which].main
  const r = loads.find((x) => x.name === material && x.limit === power && x.key === wire && x.fine === fine)
  if (!r) throw new Error("이 조건으로 계산한 코일이 없습니다.")
  return r
}
export function variants(which: number) {
  const { main, variants: rows } = labs[which]
  const pick = (key: string) => rows.find((a) => a.group === key)!
  return [
    ["영상 조건", main],
    ["심을 중앙으로", pick("centred")],
    ["심 빼기", pick("air")],
    ["심이 약하면", pick("mu")],
    ["바닥 +2 mm", pick("gap")],
    ["감쇠 4배", pick("damping")],
    ["벽 저항 2배", pick("adhesion")],
    ["72주기", pick("duration")],
    ["더 촘촘히", pick("mesh")],
  ] as const
}
export function opticalPath(points: { x: number; y: number }[]) {
  return points.map(({ x, y }) => x + "," + y).join(" ")
}
