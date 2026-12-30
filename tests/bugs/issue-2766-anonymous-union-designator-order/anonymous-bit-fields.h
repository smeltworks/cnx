#ifndef ANONYMOUS_BIT_FIELDS_H
#define ANONYMOUS_BIT_FIELDS_H
#include <stdint.h>

/* Bit-fields inside an unnamed struct member. */
typedef struct {
    struct {
        uint32_t enabled : 1;
        uint32_t mode : 3;
    };
    int32_t tail;
} anonymous_bits_t;

/* NEGATIVE CONTROL: the same bit-fields, every member named. */
typedef struct {
    uint32_t enabled : 1;
    uint32_t mode : 3;
    int32_t tail;
} named_bits_t;

#endif
