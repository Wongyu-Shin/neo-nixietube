import stock from "../../data/bank.json"
import card from "../../data/wire.json"
import recoveries from "../../data/caliper.json"
type XY = [number, number]
type Peg = { pin: number[]; start: number[]; end: number[]; at: number; through: number; angle: number }
type Op = {
  pin: XY
  free: XY
  start: XY
  at: number
  through: number
  angle: number
  travel: number
  span: number
  radial: XY
}
function shift(p: number[], u: number[], s = 1): XY {
  return [p[0] + s * u[0], p[1] + s * u[1]]
}
const turn = ([x, y]: number[], a: number): XY => [
  x * Math.cos(a) - y * Math.sin(a),
  x * Math.sin(a) + y * Math.cos(a),
]
const rad = Math.PI / 180
export function fixture(i: number, delta: number, paper = false) {
  const row = paper ? card.rows[i] : stock.rows[i]
  const sheet = recoveries[Math.round(delta * 2)]
  const [length, settings] = paper
    ? [row.length, row.pegs.map((b) => [...b.pin, b.at, b.through])]
    : (sheet.plan[i] as [number, number[][]])
  const k = paper ? 1 : 1 - sheet.opening / 90
  const L = length as number
  const v = settings as number[][]
  const ops = row.pegs.map((q: Peg, j): Op => {
    const [x, y, at, through] = v[j],
      pin: XY = [x, y]
    const radial = shift(q.start, q.pin, -1)
    const start = shift(pin, radial),
      free = shift(start, radial, -1 / k)
    return {
      pin,
      start,
      free,
      radial,
      at,
      through,
      angle: q.angle,
      travel: q.angle / k,
      span: at - (j ? v[j - 1][3] : 0),
    }
  })
  return { length: L, ops, lead: row.blank[0] as XY, k, limit: sheet.margin, source: row.blank }
}
type Guide = ReturnType<typeof fixture>
function arc(path: XY[], center: XY, dr: XY, angle: number) {
  const n = Math.max(1, Math.ceil(Math.abs(angle) / 4))
  for (let p = 0; p <= n; p++) path.push(shift(center, turn(dr, (angle * rad * p) / n)))
}
export function motion(g: Guide, step: number, pct: number) {
  const path: XY[] = [g.lead],
    finished: XY[] = [g.lead]
  const op = g.ops[step]
  let tip: XY = g.lead
  for (let j = 0; j < g.ops.length; j++) {
    const b = g.ops[j],
      dr = shift(b.start, b.free, -1)
    arc(finished, b.free, dr, b.angle)
    if (j < step) arc(path, b.free, dr, b.angle)
    tip = shift(
      finished[finished.length - 1],
      turn(b.radial, b.angle * rad + (Math.sign(b.angle) * Math.PI) / 2),
      (g.length - b.through) / 1.7,
    )
  }
  finished.push(tip)
  const a = (op.travel * pct) / 100
  arc(path, op.pin, op.radial, a)
  const radial = turn(op.radial, a * rad),
    tangent = turn(radial, (Math.sign(a || op.travel) * Math.PI) / 2)
  const b = path[path.length - 1],
    push = shift(shift(b, radial, 0.95 / 1.7), tangent, 2.1 / 1.7)
  const tail = shift(b, tangent, (g.length - op.at - ((op.through - op.at) * pct) / 100) / 1.7)
  path.push(tail)
  return { path, finished, push, tail, tip, angle: a }
}

const fmt = (v: number) => v.toFixed(3)
export function pairs(line: number[][]) {
  return line.map(([x, y]) => fmt(x) + "," + fmt(y)).join(" ")
}
function poly(line: number[][]) {
  return (
    '<polyline points="' +
    pairs(line) +
    '" stroke="#162732" stroke-width="0.4" stroke-linejoin="round" fill="none"/>'
  )
}
export function pattern(i: number, delta: number) {
  const g = fixture(i, delta)
  const first = motion(g, 0, 0)
  const ticks = g.ops
    .map(({ pin: [x, y] }, j) => {
      const marker =
        '<circle r="1.5" fill="none" stroke="#93350d" stroke-width=".17"/><path fill="none" stroke-width=".11" stroke="#93350d" d="M-1 0H1M0 -1V1"/>'
      const label =
        '<text transform="scale(1 -1)" y=".7" font-size="2.05" text-anchor="middle">' + (j + 1) + "</text>"
      return '<g transform="translate(' + fmt(x) + " " + fmt(y) + ')">' + marker + label + "</g>"
    })
    .join("")
  const table = g.ops
    .map(
      (q, j) =>
        '<g transform="translate(13 ' +
        (179 + j * 7.2) +
        ')">' +
        [
          j + 1,
          q.pin[0].toFixed(2),
          q.pin[1].toFixed(2),
          q.at.toFixed(2),
          q.through.toFixed(2),
          q.travel.toFixed(2) + "°",
        ]
          .map((value, k) => '<text x="' + k * 31 + '">' + value + "</text>")
          .join("") +
        "</g>",
    )
    .join("")
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297" fill="#152630" font-family="sans-serif" font-size="3.3">' +
    '<rect width="210" height="297" fill="white"/><text x="13" y="18" font-size="6">숫자 ' +
    i +
    "　/　유리 받침용 굽힘 도안</text>" +
    '<text x="13" y="27">실제 크기로 인쇄 · 0.4 mm 선 · 3 mm 핀 · 90° 시험편 복원 ' +
    delta.toFixed(1) +
    "°</text>" +
    '<path d="M145 15V20M195 15V20M145 18H195" stroke="#111" fill="none" stroke-width=".24"/><text x="169" y="14" text-anchor="middle">50 mm</text>' +
    '<g transform="translate(57 94) scale(1 -1)"><rect x="-39" y="-61" width="78" height="122" fill="none" stroke="#ccc" stroke-width=".14"/>' +
    poly(first.finished) +
    ticks +
    '<circle cx="' +
    g.lead[0] +
    '" cy="' +
    g.lead[1] +
    '" r=".75"/></g>' +
    '<g transform="translate(107 48)"><text font-size="4.8">선 길이 ' +
    g.length.toFixed(2) +
    " mm</text>" +
    '<text y="12">검은 점이 단자 끝입니다.</text>' +
    '<text y="20">선 끝부터 누적 거리를 표시합니다.</text>' +
    '<text y="28">핀은 굽힐 차례에 하나씩 꽂으세요.</text>' +
    '<text y="40">검은 선은 힘을 뺀 뒤의 목표입니다.</text>' +
    '<text y="48">좌표는 왼쪽 사각형의 중심 기준입니다.</text>' +
    '<text y="56">x는 오른쪽, y는 위쪽이 양수입니다.</text>' +
    '<text y="68">양수는 반시계, 음수는 시계 방향입니다.</text>' +
    '<text y="76">각도는 직진 방향에서 잰 회전량입니다.</text>' +
    '<text y="90">' +
    (i === 8 ? "긴 0을 만든 뒤 허리는 따로 누릅니다." : "각 굽힘이 끝나면 검은 선에 맞춰 보세요.") +
    "</text></g>" +
    '<g transform="translate(13 170)" font-weight="bold">' +
    ["핀", "x (mm)", "y (mm)", "시작 (mm)", "끝 (mm)", "회전"]
      .map((w, k) => '<text x="' + k * 31 + '">' + w + "</text>")
      .join("") +
    "</g>" +
    table +
    '<path d="M13 173H197M13 266H197" stroke="#84919b" stroke-width=".16"/><text x="13" y="274">같은 재료가 같은 비율로 펴진다고 가정합니다. 선이 들리거나 닿으면 멈추고 다시 맞추세요.</text>' +
    '<text x="13" y="282">무전원 조립용　/　NEO NIXIE</text></svg>'
  )
}
