/* Helper (not a test): pointers to a function, their names in parentheses
   that only group them */
#ifndef GROUPED_FUNCTION_POINTER_H
#define GROUPED_FUNCTION_POINTER_H

#include <stdint.h>

typedef uint8_t ((*Grouped))(uint8_t);
typedef uint8_t (((*Deeper)))(uint8_t);

static inline uint8_t twice(uint8_t value) { return (uint8_t)(value * 2U); }

static inline uint8_t thrice(uint8_t value) { return (uint8_t)(value * 3U); }

static inline uint8_t apply(Grouped step, uint8_t value) { return step(value); }

static inline uint8_t applyDeeper(Deeper step, uint8_t value) {
  return step(value);
}

#endif
