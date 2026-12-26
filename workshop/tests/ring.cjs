// Execute a compiled sketch with ADC samples supplied by this test.
// node workshop/tests/ring.cjs RingRead.ino.hex
const assert = require("node:assert/strict")
const { open, avr } = require("./uno.cjs")

function trial(file, mode, key = "A") {
  const { cpu, logs, advance, send } = open(file)
  const adc = new avr.AVRADC(cpu, avr.adcConfig)
  const pulses = []
  let partial = 0
  let request = 0,
    pending = false
  // avr8js reports the instruction's start. An equal latency on both edges cancels.
  const ddr = 0x2a,
    port = 0x2b,
    bit = 16
  const old = cpu.writeHooks[ddr],
    oldp = cpu.writeHooks[port]
  cpu.writeHooks[port] = (v, ...args) => {
    assert.equal(v & bit, 0)
    return oldp(v, ...args)
  }
  cpu.writeHooks[ddr] = (v, prev, ...args) => {
    if ((v ^ prev) & bit) {
      if (v & bit) {
        assert(!pending)
        if (partial) assert.equal(cpu.cycles - pulses.at(-1).release, 224)
        pulses.push({ at: cpu.cycles, request })
      } else {
        const a = pulses.at(-1)
        assert(a && !a.release)
        a.release = cpu.cycles
        assert.equal(a.release - a.at, 224)
        partial = (partial + 1) % 4
        pending = partial === 0
      }
    }
    return old(v, prev, ...args)
  }
  const simulation = (t, r) =>
    Math.round(510 + 20 * Math.cos(2 * Math.PI * t * 0.034) * Math.exp(-0.011 * t)) + r
  adc.onADCRead = ({ channel }) => {
    assert.equal(channel, 0)
    assert.equal(adc.prescaler, 128)
    let value = mode === "bias" ? 400 : 512
    if (pending) {
      const a = pulses.at(-1)
      a.convert = cpu.cycles
      const i = pulses.length / 4 - 1,
        r = Math.floor(i / 192)
      a.j = r % 2 ? 191 - (i % 192) : i % 192
      value = mode === "range" ? 820 : simulation(a.j, r)
      pending = false
    } else request = cpu.cycles
    cpu.addClockEvent(() => adc.completeADCRead(value), adc.sampleCycles)
  }
  advance(2000000)
  assert.deepEqual(logs, ["READY"])
  send("z")
  assert.equal(pulses.length, 0)
  send(key)
  send("\n")
  advance(2000000)
  if (mode === "abort") send("X")
  if (mode === "full") advance(120e6)
  else advance(1e6)
  assert.equal(cpu.data[ddr] & bit, 0)
  assert.equal(cpu.data[port] & bit, 0)
  if (mode !== "full") {
    assert.equal(logs.at(-1), { abort: "STOP", bias: "BIAS", range: "RANGE" }[mode])
    if (mode === "abort") assert(pulses.length > 1 && pulses.length < 80)
    else assert.equal(pulses.length, mode === "bias" ? 0 : 4)
    return
  }
  assert.equal(pulses.length, 4 * 4 * 192)
  const series = pulses.filter((_, i) => i % 4 === 3)
  const first = series[0]
  for (const [i, a] of series.entries()) {
    assert.equal(a.convert - a.request, first.convert - first.request)
    assert.equal(a.convert - a.release, first.convert - first.release + a.j * 16)
    if (i) assert(a.at - series[i - 1].at >= 128000)
  }
  assert.equal(logs.length, 195)
  assert.equal(logs[1], (key === "A" ? "RING1," : "COIN1,") + key + ",512")
  for (let j = 0; j < 192; j++) {
    assert.equal(
      logs[2 + j],
      [j, simulation(j, 0) + simulation(j, 1), simulation(j, 2) + simulation(j, 3)].join(","),
    )
  }
  assert.equal(logs.at(-1), "END," + key)
  console.log(
    pulses.length,
    "pulses, 224 clocks per half, step 16 clocks, first request offset",
    first.convert - first.release,
    "clocks",
  )
}
for (const mode of ["bias", "range", "abort", "full"]) trial(process.argv[2], mode)
trial(process.argv[2], "full", "U")
console.log("Bias, range, abort, idle, order and timing OK")
