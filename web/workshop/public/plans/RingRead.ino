// Dry test ONLY. Uno R3 (ATmega328P, 16 MHz). USB only. No external driver.
// Disconnect every earlier apparatus. Build the unpowered circuit first.
// Five 680-ohm 1/4 W resistors. +5 V -- 680 -- P -- 680 -- GND.
// X and P: W1 alone (disc test) OR dry series pair (position test).
// In parallel with winding(s) connect a 220 nF film capacitor and 680 ohm.
// D4 -- 680 -- X. A0 -- 680 -- X. Check both resistors before USB.
// Open serial at 115200. One command at a time, unplug before each change.
// W1 only: Q empty, R two discs, S raised discs, T raised empty, U as Q.
// A right, B right swapped, C left, D left swapped. Unplug USB to rewire.
#include <Arduino.h>
#include <util/delay_basic.h>
#if !defined(__AVR_ATmega328P__) || F_CPU != 16000000UL
#error "Use the 16 MHz ATmega328P Arduino Uno R3"
#endif
constexpr uint8_t N=192;
constexpr uint8_t START=_BV(ADEN)|_BV(ADSC)|_BV(ADIF)|7; // 125 kHz
uint16_t record[2][N];

static inline void releasePin() {
  DDRD &= ~_BV(DDD4);
  PORTD &= ~_BV(PD4);
}
// 14 us sink, with 14 us released between pulses. Four per acquisition.
// OUT has the same one-clock timing for both writes on an ATmega328P.
// Other port D directions are captured with interrupts disabled.
static __attribute__((always_inline)) inline void direction(uint8_t control){
  asm volatile("out %0,%1" : : "I"(_SFR_IO_ADDR(DDRD)), "r"(control) : "memory");
}
static __attribute__((always_inline)) inline void pullDown(uint8_t sink,uint8_t idle) {
  direction(sink); // PORTD4 stays zero. Sink only through 680 ohm.
  __builtin_avr_delay_cycles(223);
  direction(idle);
}
static uint16_t sample(uint8_t step) {
  // Constant time from ADC prescaler reset to the second start.
  // Move the stimulus earlier by 16 CPU clocks for each successive point.
  uint16_t pre=4*(N-1-step)+1,post=4*step+1;
  uint8_t was=SREG;
  cli();
  const uint8_t idle=DDRD & ~_BV(DDD4), sink=idle | _BV(DDD4);
  ADCSRA=0;
  ADCSRA=START;
  while (ADCSRA & _BV(ADSC)) {}
  _delay_loop_2(pre);
  pullDown(sink,idle);
  __builtin_avr_delay_cycles(223);
  pullDown(sink,idle);
  __builtin_avr_delay_cycles(223);
  pullDown(sink,idle);
  __builtin_avr_delay_cycles(223);
  pullDown(sink,idle);
  _delay_loop_2(post);
  ADCSRA=START;
  SREG=was;
  while (ADCSRA & _BV(ADSC)) {}
  return ADC;
}

void setup(){
  releasePin();
  Serial.begin(115200);
  ADMUX=_BV(REFS0);
  ADCSRB=0;
  DIDR0=_BV(ADC0D);
  delay(100);
  Serial.println(F("READY"));
}

static bool stopRequested(){
  bool stop=false;
  while(Serial.available()){
    char k=Serial.read();
    if (k!='\r' && k!='\n' && k!=' ') stop=true;
  }
  return stop;
}
static void measure(char which) {
  delay(40);
  uint16_t base=analogRead(A0);
  if(base<410||base>614){
    Serial.println(F("BIAS"));
    return;
  }
  memset(record,0,sizeof(record));
  for(uint8_t r=0;r<4;r++) {
    for(uint8_t t=0;t<N;t++){
      if(stopRequested()){
        Serial.println(F("STOP"));
        return;
      }
      uint8_t j=(r&1) ? N-1-t:t;
      uint16_t value=sample(j);
      if(value<205||value>819){
        Serial.println(F("RANGE"));
        return;
      }
      record[r/2][j]+=value;
      delay(8);
    }
  }
  Serial.print(which <= 'D' ? F("RING1,") : F("COIN1,"));
  Serial.print(which);
  Serial.print(',');
  Serial.println(base);
  for(uint8_t j=0;j<N;j++){
    Serial.print(j);
    Serial.print(',');
    Serial.print(record[0][j]);
    Serial.print(',');
    Serial.println(record[1][j]);
  }
  Serial.print(F("END,"));
  Serial.println(which);
  Serial.flush();
  stopRequested();
}

void loop(){
  if(!Serial.available())return;
  char c=Serial.read();
  if((c>='A'&&c<='D')||(c>='Q'&&c<='U'))measure(c);
  releasePin();
}
