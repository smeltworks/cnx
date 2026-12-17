#ifndef UNNAMED_VARIABLES_HPP
#define UNNAMED_VARIABLES_HPP

#include <stdint.h>

/* #2602: variables whose struct type has no name. Each is defined here, not
   declared extern, so a fixture's one translation unit links. */
struct { uint8_t a; uint8_t b; } loose;
struct { uint8_t a; uint8_t b; } rows[2];
struct { struct { uint8_t x; } inner; uint8_t b; } nested;

typedef struct {
    struct { uint8_t x; } inner;
} Holder;

#endif
