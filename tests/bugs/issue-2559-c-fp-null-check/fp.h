#ifndef FP_H
#define FP_H

typedef float (*getter_t)(void);
typedef struct { getter_t get; } Ops;

static inline float half(void) { return 0.5f; }
static inline float two(void) { return 2.0f; }

/* #2559: each one is set here, and C can still set it back to NULL */
static getter_t h_getter = half;
static float (*h_inline)(void) = two;
static Ops h_ops = { half };
static getter_t h_arr[2] = { half, two };
static inline Ops make_ops(void) { return h_ops; }

#endif
