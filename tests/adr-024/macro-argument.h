#ifndef MACRO_ARGUMENT_H
#define MACRO_ARGUMENT_H

#include <stdarg.h>
#include <stdint.h>

#define SAME(x) x
#define LOW_BYTE(x) ((x) & 0xFFU)
#define MAGNITUDE(x) (((x) < 0) ? (-(x)) : (x))

/* A suffix would become part of the name, and of the text */
#define PORT(number) port_##number
#define PORT_THROUGH(number) PORT(number)
#define TEXT_LENGTH(number) ((uint32_t)sizeof(#number) - 1U)

static const uint32_t port_5 = 50U;

static inline uint32_t doubled(uint32_t value) { return value * 2U; }

static inline uint32_t read_word(int32_t count, ...) {
  va_list values;
  va_start(values, count);
  uint32_t word = va_arg(values, uint32_t);
  va_end(values);
  return word;
}

#endif
