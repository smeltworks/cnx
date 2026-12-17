#ifndef PAIR_HEADER_H
#define PAIR_HEADER_H

#include <stdint.h>

/* A C struct, and a C union, whose members share one storage */
typedef struct {
    int32_t x;
    int32_t y;
} HeaderPoint;

typedef union {
    int32_t whole;
    uint32_t bits;
} HeaderValue;

#endif
