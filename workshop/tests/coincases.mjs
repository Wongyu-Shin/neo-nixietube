import { createReadStream } from "node:fs"
import { createInterface } from "node:readline"
import { measureBlock, readBlocks } from "../../web/workshop/app/fountain/probe/estimate.ts"
import { inspect } from "../../web/workshop/app/fountain/coin/check.ts"

const stream = createInterface({ input: createReadStream(process.argv[2]) })
const table = {}
for await (const line of stream) {
  const [kind, data] = JSON.parse(line)
  const row = (table[kind] ??= {
    total: 0,
    valid: 0,
    close: 0,
    separated: 0,
    signal: 0,
    delta: [],
    change: [],
  })
  const blocks = readBlocks(data, "COIN1")
  const scan = inspect(blocks, blocks.map(measureBlock))
  row.total++
  for (const key of ["valid", "close", "separated", "signal"]) row[key] += Number(scan[key])
  if (scan.valid) {
    row.delta.push(scan.delta)
    row.change.push(scan.change)
  }
}
for (const r of Object.values(table))
  for (const key of ["delta", "change"]) {
    const a = r[key].sort((x, y) => x - y)
    r[key] = a.length ? [0.05, 0.5, 0.95].map((q) => a[Math.floor((a.length - 1) * q)]) : []
  }
console.log(JSON.stringify(table))
