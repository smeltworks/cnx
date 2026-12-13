#ifndef POINTS_H
#define POINTS_H

#include <stdint.h>

typedef struct {
    uint8_t x;
} Pt;

/* An array typedef: a Pts is two Pt */
typedef Pt Pts[2];

#endif
