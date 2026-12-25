// Execute the exact Uno hex files. npm install --no-save avr8js@0.21.0
// node workshop/tests/avr.cjs SpinLoop.ino.hex NeoPixels.ino.hex
const assert = require("node:assert/strict")
const fs = require("node:fs")
const avr = require("avr8js")

function open(path) {
  const words = new Uint16Array(16 * 1024)
  const bytes = new Uint8Array(words.buffer)
  for (const line of fs.readFileSync(path, "utf8").trim().split(/\r?\n/)) {
    const buf = Buffer.from(line.slice(1), "hex")
    assert.equal(buf.reduce((a, b) => a + b, 0) % 256, 0)
    if (buf[3] === 1) break
    assert.equal(buf[3], 0)
    bytes.set(buf.subarray(4, 4 + buf[0]), buf.readUInt16BE(1))
  }
  const cpu = new avr.CPU(words)
  const b = new avr.AVRIOPort(cpu, avr.portBConfig)
  const d = new avr.AVRIOPort(cpu, avr.portDConfig)
  const serial = new avr.AVRUSART(cpu, avr.usart0Config, 16e6)
  for (const c of [avr.timer0Config, avr.timer1Config, avr.timer2Config]) new avr.AVRTimer(cpu, c)
  const logs = []
  serial.onLineTransmit = (l) => logs.push(l.trim())
  function advance(n) {
    const end = cpu.cycles + n
    while (cpu.cycles < end) {
      avr.avrInstruction(cpu)
      cpu.tick()
    }
  }
  const send = (c) => {
    assert.equal(serial.writeByte(c.charCodeAt(0)), true)
    advance(160000)
  }
  return { cpu, b, d, logs, advance, send }
}

function matrix(file) {
  const { b, advance } = open(file)
  let out = [],
    data = 0,
    count = 0
  b.addListener((x, old) => {
    // D13 (PB5) rising edge while D10 (PB2) is low
    if (!(x & 4) && x & 32 && !(old & 32)) {
      data = (data << 1) | ((x >> 3) & 1)
      count++
    }
    if (x & 4 && !(old & 4) && count) {
      assert.equal(count, 16)
      out.push(data)
      data = 0
      count = 0
    }
  })
  advance(150000)
  assert.deepEqual(
    out,
    [
      0x0f00, 0x0c00, 0x0900, 0x0b07, 0x0a00, 0x0172, 0x02fa, 0x0302, 0x0473, 0x058a, 0x0672, 0x0740,
      0x087e, 0x0c01,
    ],
  )
  console.log(
    "MAX7219 latch words",
    out.map((v) => v.toString(16)),
  )
}

function fixture(file, rod = false) {
  const { b: portB, d, cpu, logs, advance, send } = open(file)
  const spec = require("../../web/workshop/app/data/swing.json")
  const marks = []
  portB.addListener((x, old) => {
    if ((x ^ old) & 32) marks.push({ at: cpu.cycles, lit: Boolean(x & 32) })
  })
  const lit = () => portB.pinState(5) === avr.PinState.High
  const held = (h) => d.setPin(2, !h)
  const awake = () => d.pinState(7) === avr.PinState.High
  const off = () => assert(!awake() && !lit(), JSON.stringify(logs))
  const arm = (c) => {
    held(false)
    advance(60000)
    held(true)
    send(c)
    assert(awake() && lit(), JSON.stringify(logs))
  }
  const sample = (c, expect) => {
    arm(c)
    let a = 0,
      b = 0,
      aa = 0,
      bb = 0,
      ba = 0,
      ab = 0
    const start = cpu.cycles
    const duty = []
    const duration = 510 * 32 * 64 // 64 complete cycles
    let n = 0
    while (cpu.cycles < start + duration) {
      const phase = ((cpu.cycles - start) * 2 * Math.PI) / (32 * 510)
      // Low byte of OCR1A, OCR1B, OCR2A, OCR2B. Check the duty commands.
      const x = (cpu.data[0x88] - cpu.data[0x8a]) / 255
      const y = (cpu.data[0xb3] - cpu.data[0xb4]) / 255
      if (c === "a") duty.push(cpu.data[0x88] - cpu.data[0x8a])
      a += x * x
      b += y * y
      aa += Math.sin(phase) * x
      ba += Math.cos(phase) * x
      ab += Math.sin(phase) * y
      bb += Math.cos(phase) * y
      n++
      advance(510)
    }
    const angle = (Math.atan2(bb * aa - ab * ba, ab * aa + bb * ba) * 180) / Math.PI
    if (c === "a") {
      const values = spec.counts.map(
        (x) => Math.sign(x) * Math.floor((Math.abs(x) * (rod ? 100 : 200) + 64) / 128),
      )
      const periods = Array.from({ length: 32 }, (_, k) => k).some((k) =>
        duty.every((d, i) => d === values[(i + k) % 32]),
      )
      assert(periods, "A duty table changed")
    }
    // This sinusoidal normalization checks commands only. The three coupled
    // circuits and switching intervals are evaluated separately in poleprobe.
    const Z = Math.hypot(4.7 + 0.36 + 0.2 + 2 * 0.912908, ((2 * Math.PI * 16e6) / 510 / 32) * 0.000788)
    const currents = [(Math.sqrt(a / n) * 5) / Z, (Math.sqrt(b / n) * 5) / Z]
    console.log(
      c,
      rod ? "vertical fixture duty check" : "four-coil estimate A/B",
      rod ? "" : currents,
      "angle (if driven)",
      angle,
    )
    if (c === "f" || c === "r" || c === "s")
      assert(Math.abs(angle - (c === "s" ? 0 : c === "f" ? -90 : 90)) < 1)
    assert(Math.abs(currents[0] - (c === "b" ? 0 : expect)) < 0.007)
    assert(Math.abs(currents[1] - (c === "a" ? 0 : expect)) < 0.007)
    held(false)
    advance(1100)
    off()
    advance(150000)
  }
  held(false)
  d.setPin(4, true)
  advance(400000)
  off()
  send("f")
  off()
  sample("f", 0.08)
  send("2")
  sample("r", 0.16)
  send("4")
  for (const c of ["f", "r", "s", "a", "b"]) sample(c, rod ? 0.16 : 0.32)
  arm("r")
  d.setPin(4, false)
  advance(1100)
  off()
  d.setPin(4, true)
  advance(130000)
  send("r")
  off() // a new press is mandatory
  arm("f")
  send("x")
  off()
  arm("r")
  advance(3.84e6)
  assert(awake() && !lit())
  const [rise, fall] = marks.slice(-2)
  assert(rise.lit && !fall.lit)
  const width = fall.at - rise.at
  assert(Math.abs(width - spec.frames * spec.per) < 200)
  console.log("Camera marker, ms", width / 16000)
  advance(80000)
  off()
  advance(260000)
  send("f")
  off()
  console.log("hold, polarity, release, fault, abort and timeout OK", logs.slice(-6))
}
matrix(process.argv[3])
fixture(process.argv[2])
if (process.argv[4]) fixture(process.argv[4], true)
