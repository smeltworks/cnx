#ifndef OLD_STYLE_H
#define OLD_STYLE_H

#include <stdarg.h>
#include <stdint.h>

/* Neither list types a parameter, so C passes each argument in its own type:
   `1` is an `int`, and one written `1ULL` fills two of them on a small target */
static inline uint64_t area(width, height)
  int width;
  int height;
{
  return (uint64_t)((width * 10) + height);
}

static uint64_t (*area_hook)() = area;

/* The same holds for what fills a `...` */
static inline uint64_t joined(uint32_t count, ...) {
  va_list values;
  uint64_t total = 0U;
  va_start(values, count);
  for (uint32_t i = 0U; i < count; i++) {
    total = (total * 10U) + (uint64_t)va_arg(values, int);
  }
  va_end(values);
  return total;
}

/* A parameter with a type sets its argument's */
static inline uint64_t doubled(uint64_t value) { return value * 2U; }

#endif
