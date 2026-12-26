#ifndef ARGUMENT_MACROS_H
#define ARGUMENT_MACROS_H

#include <stdint.h>

/* C reads each of these as two arguments, though a call writes one */
#define PAIR 3, 4
#define PAIR_ALIAS PAIR
#define PAIR_WITH(second) 5, (second)

/* A member's name is replaced too: `steps.BOTH` is `steps.first, 9` */
struct steps {
    uint32_t first;
    uint32_t BOTH;
};
static const struct steps steps = {2, 5};
#define BOTH first, 9

/* The argument a use passes, and nothing for `SAME()` */
#define SAME(x) x
#define SAME_THROUGH(x) SAME(x)
static inline uint32_t idle(void) { return 6; }
static inline uint32_t sum(uint32_t a, uint32_t b) { return a + b; }

/* One argument each: no comma stands outside brackets */
#define ONE_CAST ((uint32_t)6)
#define ONE_OF(first, second) ((first) > (second) ? (first) : (second))
#define ONE_MEMBER ((const uint32_t[]){7, 8}[1])

#endif
