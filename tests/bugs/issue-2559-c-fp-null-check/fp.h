#ifndef FP_H
#define FP_H

#include <stddef.h>
#include <stdint.h>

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

/* A C name that happens to start with c_, and one that returns an index */
static getter_t c_cb = half;
typedef uint32_t (*count_t)(void);
static inline uint32_t one(void) { return 1u; }
static count_t h_counts[2] = { one, one };

/* C callees taking a callback as a copy, by a const address, by its address */
static inline void keep(getter_t g) { (void)g; }
static inline float peek(const getter_t *g) { return (*g)(); }
static inline void unset(getter_t *out) { *out = NULL; }

#endif
