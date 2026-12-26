// Shared ATmega328P instruction and peripheral fixture. See tests/avr.cjs.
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
  return { cpu, b, d, serial, logs, advance, send }
}

module.exports = { open, avr }
