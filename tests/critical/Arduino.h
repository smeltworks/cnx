/*
 * The two names arduino-portable.test.cnx's generated C takes from an
 * Arduino core's <Arduino.h>: the ARDUINO version macro and noInterrupts().
 * A cnx program's include must name a header the target's compiler finds
 * (ADR-010), so the fixture is given one.
 */
#ifndef CNX_TEST_ARDUINO_H
#define CNX_TEST_ARDUINO_H

#define ARDUINO 10819

#define noInterrupts() __asm volatile("cpsid i" ::: "memory")

#endif
