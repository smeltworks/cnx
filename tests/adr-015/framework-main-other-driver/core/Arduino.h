/* The declarations an Arduino core gives its own main() */
#ifndef ARDUINO_H
#define ARDUINO_H

void init(void);
void setup(void);
void loop(void);
void serialEventRun(void) __attribute__((weak));

#endif
