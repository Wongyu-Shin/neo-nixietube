// 5 V MAX7219 LED module only. Arduino Uno R3. DIN 11, CLK 13, LOAD/CS 10.
#include <Arduino.h>

const uint8_t DATA_PIN = 11, CLOCK_PIN = 13, LOAD_PIN = 10;
const uint8_t picture[8] = { 0x72, 0xFA, 0x02, 0x73, 0x8A, 0x72, 0x40, 0x7E };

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
