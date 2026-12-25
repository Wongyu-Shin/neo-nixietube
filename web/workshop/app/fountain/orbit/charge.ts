import electric from "../../data/orbitField.json"
import gas from "../../data/orbitGas.json"

export function discharge(index: number, density: number, torr: number, species: string) {
  const ms = electric.data[index].ms
  const table = gas.data.find((q) => q.ms === ms && q.gas === species)
  if (!table) throw Error("기체와 누설 시간에 맞는 자료가 없습니다.")
  const row = table.rows.find(([p, d]) => p === torr && d === density)
  if (!row && density !== 0) throw Error("이 조건의 경로는 계산하지 않았습니다.")
  const critical = gas.target
  if (!row) return { part: 0, optimistic: 0, coverage: 0, full: 0, critical, first: 0, last: 0 }
  const [, , part, optimistic, coverage, full] = row
  return { part, optimistic, coverage, full, critical, first: table.first, last: table.last }
}

export const limits = (index: number, density: number) => {
  const layer = electric.data[index].rows
  const maxV = Math.max(...layer.map((x) => x.volts)) * density
  const charge = (Math.max(...layer.map((x) => x.pC)) * density) / 1000
  const microjoule = (Math.max(...layer.map((x) => x.energy)) * density * density) / 1e6
  return { maxV, charge, microjoule, lumens: microjoule * 1e-6 * 6.2 * 683 }
}
export const decayNames = ["한 바퀴 유지", "100 ms", "10 ms", "1 ms"] as const
