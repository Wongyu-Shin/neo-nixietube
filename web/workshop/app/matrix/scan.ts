export const patterns: Record<string, number[]> = {
  한: [0x72, 0xfa, 0x02, 0x73, 0x8a, 0x72, 0x40, 0x7e],
  "8": [0x3c, 0x42, 0x42, 0x3c, 0x42, 0x42, 0x42, 0x3c],
  하트: [0, 0x66, 0xff, 0xff, 0x7e, 0x3c, 0x18, 0],
  "세 모서리": [0x81, 0, 0, 0, 0, 0, 0, 0x80],
  "한 점": [0, 0, 0, 0x10, 0, 0, 0, 0],
  지우기: Array(8).fill(0),
}
export const seq = Array.from({ length: 64 }, (_, i) => i)
export const bits = (values: number[]) => seq.map((i) => !!(values[i >> 3] & (128 >> (i & 7))))
export function order(pixels: boolean[], rot: number, reverse: boolean) {
  const out = Array<number>(8).fill(0)
  for (const i of seq) {
    let x = i & 7,
      y = i >> 3
    if (reverse) x = 7 - x
    for (let a = 0; a < rot; a++) [x, y] = [7 - y, x]
    if (pixels[i]) out[y] |= 128 >> x
  }
  return out
}
export const hex = (rows: number[]) =>
  rows
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()
export function draw(s: string) {
  const digits = s.replace(/0x|[\s,]/gi, "")
  if (!/^[a-f0-9]{16}$/i.test(digits)) return null
  return bits(digits.match(/../g)!.map((x) => parseInt(x, 16)))
}
export function sketch(words: number[]) {
  const list = words.map((k) => "0x" + hex([k])).join(", ")
  return `// 5 V MAX7219 LED module only. Arduino Uno R3. DIN 11, CLK 13, LOAD/CS 10.
#include <Arduino.h>

const uint8_t DATA_PIN = 11, CLOCK_PIN = 13, LOAD_PIN = 10;
const uint8_t picture[8] = { ${list} };

void sendWord(uint8_t address, uint8_t data) {
  digitalWrite(LOAD_PIN, LOW);
  shiftOut(DATA_PIN, CLOCK_PIN, MSBFIRST, address);
  shiftOut(DATA_PIN, CLOCK_PIN, MSBFIRST, data);
  digitalWrite(LOAD_PIN, HIGH);
}

void setup() {
  pinMode(DATA_PIN, OUTPUT);
  pinMode(CLOCK_PIN, OUTPUT);
  pinMode(LOAD_PIN, OUTPUT);
  digitalWrite(CLOCK_PIN, LOW);
  digitalWrite(LOAD_PIN, HIGH);
  sendWord(0x0F, 0);  // display test off
  sendWord(0x0C, 0);  // blank during setup
  sendWord(0x09, 0);  // no BCD decoder
  sendWord(0x0B, 7);  // scan all 8 digits
  sendWord(0x0A, 0);  // lowest intensity
  for (uint8_t i = 0; i < 8; ++i) sendWord(i + 1, picture[i]);
  sendWord(0x0C, 1);
}

void loop() {}
`
}
export function scan(pattern: boolean[], index: number, portion: number, drive: number) {
  const row = pattern.slice(index * 8, index * 8 + 8)
  // On an empty row all buses are held at the same reference.
  if (!row.some(Boolean)) return seq.map(() => 0)
  return seq.map((i) => drive * ((row[i & 7] ? 1 : portion) - (i >> 3 === index ? 0 : 1 - portion)))
}
export function windowFor(ignite: number, off: number, residual: number, portion: number) {
  // Worst polarity, no data-dependent cancellation assumed.
  const low = ignite + residual
  const high = (off - residual) / portion
  return { low, high, breadth: Math.max(0, high - low) }
}
