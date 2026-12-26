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

/* Text and a value, each its own way, here and through another macro. The
 * complement of 4000000000 is above zero in 32 unsigned bits alone */
#define TAGGED_SIZE(tag, value) \
  ((uint32_t)sizeof(#tag) + ((~(value) > 0U) ? 4U : 8U))
#define SIZE_TAGGED(value, tag) TAGGED_SIZE(tag, value)

typedef struct {
  uint32_t code;
} status_type;

/* 1 for a number below zero, 2 for any other */
#define STATUS(x) status_of(((x) < 0) ? 1U : 2U)

static inline status_type status_of(uint32_t code) {
  status_type status;
  status.code = code;
  return status;
}

static const uint32_t port_5 = 50U;

static inline uint32_t doubled(uint32_t value) { return value * 2U; }

static inline uint32_t read_word(int32_t count, ...) {
  va_list values;
  va_start(values, count);
  uint32_t word = va_arg(values, uint32_t);
  va_end(values);
  return word;
}

static inline uint32_t read_real(int32_t count, ...) {
  va_list values;
  va_start(values, count);
  uint32_t whole = (uint32_t)va_arg(values, double);
  va_end(values);
  return whole;
}

#endif
