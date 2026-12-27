#ifndef STEPS_H
#define STEPS_H

#include <stdint.h>

/* A function type, and two spellings of a pointer to one */
typedef uint32_t step_fn(uint32_t value);
typedef step_fn *step_ref;
typedef uint32_t (*step_ptr)(uint32_t value);

static inline uint32_t steps_twice(uint32_t value) { return value * 2u; }
static inline uint32_t steps_next(uint32_t value) { return value + 1u; }

#endif
