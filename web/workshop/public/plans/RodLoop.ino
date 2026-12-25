// Hanging copper loop test ONLY. Uno R3 16 MHz. No fluid or pressure load.
// Adafruit DRV8833 #3297, isolated current-limited 5 V supply, shared ground.
// AIN1/2 = D9/D10, BIN1/2 = D11/D3, SLP = D7, FLT = D4, hold D2 to GND.
// RodLoop: four vertical poles. Look down on all four when marking starts.
// Each winding has 64 turns. Each phase needs its own series 4.7 ohm 5 W.
// AOUT1 -- R -- east start ... east finish -- west finish ... west start -- AOUT2
// Pick ONE B connection, with supply and USB disconnected.
// Rotation (one string): BOUT1 -- R -- north start ... north finish -- south finish ... south start -- BOUT2
// Lateral (two strings): BOUT1 -- R -- north start ... north finish -- south start ... south finish -- BOUT2
// No supply on the suspended loop. Test only levels 1 and 2, never 4.
// Standalone build from workshop/poleprobe.py and SpinLoop.ino.
// No output pin may be grounded. Check both currents independently.
// Built-in L (D13) marks the first 0.200 s only. It is NOT an indication
// that the outputs are off. Always release the button to stop the pulse.
// Test time is bounded in the interrupt. These are open-loop PWM estimates.
#include <Arduino.h>
#include <avr/pgmspace.h>
#include <util/atomic.h>

#if !defined(__AVR_ATmega328P__) || F_CPU != 16000000UL
#error "Use the 16 MHz ATmega328P Arduino Uno R3"
#endif

constexpr uint8_t HOLD_PIN=2, FAULT_PIN=4, WAKE_PIN=7;
// F_CPU / 510 / 32 = 980.392 Hz. Exactly 245 cycles per 249.9 ms pulse.
constexpr uint16_t PULSE=32U*245U;
constexpr uint16_t FRAME=6275U; // 200.015625 ms at 16 MHz.
static_assert(LED_BUILTIN==13 && FRAME<PULSE, "Uno timing mark");
const int8_t sineTable[32] PROGMEM={
  0, 25, 49, 71, 90, 106, 117, 125, 127, 125, 117, 106, 90, 71, 49, 25,
  0, -25, -49, -71, -90, -106, -117, -125, -127, -125, -117, -106, -90, -71, -49, -25
};
volatile bool running=false;
volatile uint8_t scaleA=0, scaleB=0, lead=0, phase=0;
volatile uint16_t remaining=0;
volatile char reason=0;

static inline void neutral() {
  OCR1A=255; OCR1B=255;
  OCR2A=255; OCR2B=255;
}

static inline void park(char cause) {
  PORTD &= ~_BV(PD7); // sleep before changing PWM
  PORTB &= ~_BV(PB5);
  neutral();
  running=false;
  reason=cause;
}

// Phase-correct PWM with active braking during the low-voltage interval.
// The high input stays high. Pulse the other input low to source current.
ISR(TIMER1_OVF_vect) {
  if (!running) return;
  uint8_t port=PIND;
  if (port&_BV(PD2)) { park('R'); return; }
  if (!(port&_BV(PD4))) { park('F'); return; }
  if (!remaining) { park('T'); return; }
  if (remaining==PULSE) PORTB |= _BV(PB5);
  if (remaining==PULSE-FRAME) PORTB &= ~_BV(PB5);
  remaining--;
  uint8_t i=phase;
  phase=(i+1)&31;
  int8_t a=(int8_t)pgm_read_byte(&sineTable[i]);
  int8_t b=(int8_t)pgm_read_byte(&sineTable[(i+lead)&31]);
  uint8_t da=((uint16_t)abs(a)*scaleA+64)>>7;
  uint8_t db=((uint16_t)abs(b)*scaleB+64)>>7;
  OCR1A=a<0?255-da:255;
  OCR1B=a>0?255-da:255;
  OCR2A=b<0?255-db:255;
  OCR2B=b>0?255-db:255;
}

uint8_t level=1;
bool released=false;
void setup() {
  digitalWrite(WAKE_PIN,LOW);
  pinMode(WAKE_PIN,OUTPUT);
  digitalWrite(LED_BUILTIN,LOW);
  pinMode(LED_BUILTIN,OUTPUT);
  pinMode(FAULT_PIN,INPUT_PULLUP);
  pinMode(HOLD_PIN,INPUT_PULLUP);
  pinMode(9,OUTPUT); pinMode(10,OUTPUT);
  pinMode(11,OUTPUT); pinMode(3,OUTPUT);
  ATOMIC_BLOCK(ATOMIC_RESTORESTATE) {
    GTCCR=_BV(TSM)|_BV(PSRSYNC)|_BV(PSRASY);
    TCCR1A=0; TCCR1B=0; TCCR2A=0; TCCR2B=0;
    TCNT1=0; TCNT2=0; neutral();
    TCCR1A=_BV(COM1A1)|_BV(COM1B1)|_BV(WGM10);
    TCCR2A=_BV(COM2A1)|_BV(COM2B1)|_BV(WGM20);
    TCCR1B=_BV(CS10); TCCR2B=_BV(CS20);
    TIFR1=_BV(TOV1);
    TIMSK1=_BV(TOIE1); TIMSK2=0;
    GTCCR=0;
  }
  Serial.begin(115200);
  Serial.println(F("Dry only. Release to arm. 1/2 = PWM level, not a current regulator."));
  Serial.println(F("L = 0.20 s camera mark. Dark does not mean off."));
  Serial.println(F("Hold + f/r/s/a/b = -90/+90/0/A/B, 250ms. Release or x stops."));
}
void loop() {
  if (!running && reason) {
    const char r=reason;
    reason=0;
    released=false;
    while (Serial.available()) Serial.read();
    Serial.print(F("Off (R release, F fault, T timeout, X abort): "));
    Serial.println(r);
  }
  if (!running && digitalRead(HOLD_PIN)==HIGH) released=true;
  if (!Serial.available()) return;
  const char c=Serial.read();
  if (c=='x') {
    ATOMIC_BLOCK(ATOMIC_RESTORESTATE) { park('X'); }
    return;
  }
  if (running || reason) return;
  if (c=='1' || c=='2') {
    level=c-'0';
    Serial.print(F("Level ")); Serial.println(level);
    return;
  }
  if (c!='f' && c!='r' && c!='s' && c!='a' && c!='b') return;
  if (!released || digitalRead(HOLD_PIN)) {
    Serial.println(F("Release, then hold D2 to GND and send a new command."));
    return;
  }
  released=false;
  digitalWrite(WAKE_PIN,HIGH);
  delay(3); // outputs neutral while the bridge wakes
  ATOMIC_BLOCK(ATOMIC_RESTORESTATE) {
    if (digitalRead(HOLD_PIN) || !digitalRead(FAULT_PIN)) {
      park('F');
    } else {
      scaleA=c=='b'?0:50U*level;
      scaleB=c=='a'?0:50U*level;
      lead=c=='s'?0:(c=='r'?8:24);
      phase=0;
      remaining=PULSE;
      running=true;
    }
  }
  if (running) Serial.println(F("Test active"));
}
