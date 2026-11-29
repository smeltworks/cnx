#ifndef GETTERS_H
#define GETTERS_H

typedef float (*getter_t)(void);
typedef struct { getter_t get; } Ops;

static inline float half(void) { return 0.5f; }
static inline float two(void) { return 2.0f; }

/* #1741: a variable of a function-pointer typedef, one written inline, and a
   struct field of the same type */
static getter_t h_getter = half;
static float (*h_inline)(void) = two;
static Ops h_ops = { half };

#endif
