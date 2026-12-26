#ifndef UNTYPED_ARGUMENT_H
#define UNTYPED_ARGUMENT_H

#include <stdarg.h>
#include <stdint.h>

#define THOUSAND 1000
#define LARGE 2000000000
#define TYPED_LIMIT 4000000000U

/* No parameter types what stands behind the `...`: each reads one width */
static inline uint32_t read_word(int count, ...) {
  va_list values;
  va_start(values, count);
  uint32_t word = va_arg(values, uint32_t);
  va_end(values);
  return word;
}

static inline int64_t read_double_word(int count, ...) {
  va_list values;
  va_start(values, count);
  int64_t word = va_arg(values, int64_t);
  va_end(values);
  return word;
}

#define TWICE(x) ((x) * 2)

#endif
