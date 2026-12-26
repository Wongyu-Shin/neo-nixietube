// Pairs the browser implementation with Python transient calculations.
import { createReadStream } from "node:fs"
import { createInterface } from "node:readline"
import { analyse, compare, judge, matched } from "../../web/workshop/app/fountain/probe/estimate.ts"

const scan = createInterface({ input: createReadStream(process.argv[2]) })
const rows = {}
for await (const line of scan) {
  const [kind, sets] = JSON.parse(line)
  const row = (rows[kind] ??= { measured: 0, prior: 0, matched: 0, total: 0 })
  row.total++
  const results = sets.map(analyse)
  row.measured += Number(results.every((x) => !x.issues.length))
  row.prior += Number(compare(results) === matched)
  row.matched += Number(judge(results) === matched)
}
console.log(JSON.stringify(rows))
