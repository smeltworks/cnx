#ifndef OPEN_COUNTS_H
#define OPEN_COUNTS_H

#include <stdarg.h>
#include <stdint.h>

/* `...` takes what follows the declared parameters, none or many */
static inline uint32_t open_total(uint32_t count, ...) {
  uint32_t total = 0;
  va_list values;
  va_start(values, count);
  for (uint32_t index = 0; index < count; index++) {
    total += va_arg(values, uint32_t);
  }
  va_end(values);
  return total;
}

static inline uint32_t open_two(uint32_t first, uint32_t second) {
  return (first * 10) + second;
}

/* `()` names no parameters, and neither does an old-style definition: C
   checks no call against either */
typedef uint32_t (*open_unprototyped_t)();
static uint32_t open_old();
static uint32_t open_old(first, second) uint32_t first;
uint32_t second;
{ return (first * 10) + second; }

/* A macro takes its own arguments, whatever the function it hides takes */
static inline uint32_t open_hidden(uint32_t first, uint32_t second,
                                   uint32_t third) {
  return (first * 100) + (second * 10) + third;
}
#define open_hidden(first) open_hidden(first, 2, 3)

/* A macro can rename a function, or a member, to one that takes other
   arguments */
static inline uint32_t open_one(uint32_t only) { return only; }
#define open_renamed open_one
static inline uint32_t open_renamed_from(uint32_t first, uint32_t second) {
  return (first * 10) + second;
}

typedef struct {
  uint32_t (*combine)(uint32_t first, uint32_t second);
  uint32_t (*negate)(uint32_t only);
  open_unprototyped_t any;
} open_ops_t;
static const open_ops_t open_ops = {open_two, open_one, open_two};
#define combine_first(first) combine(first, 2)

/* C reads none and two arguments where cnx reads the one that is written */
#define OPEN_NOTHING
#define OPEN_PAIR 3, 4
static inline uint32_t open_none(void) { return 6; }

#endif
