#ifndef ARGUMENT_MACROS_H
#define ARGUMENT_MACROS_H

#include <stdint.h>

/* C reads each of these as two arguments, though a call writes one */
#define PAIR 3, 4
#define PAIR_ALIAS PAIR
#define PAIR_WITH(second) 5, (second)

/* One argument each: no comma stands outside brackets */
#define ONE_CAST ((uint32_t)6)
#define ONE_OF(first, second) ((first) > (second) ? (first) : (second))
#define ONE_MEMBER ((const uint32_t[]){7, 8}[1])

#endif
