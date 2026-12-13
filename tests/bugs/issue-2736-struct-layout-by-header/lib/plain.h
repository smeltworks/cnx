/* Helper for issue #2736: Gauge as two plain fields. lib/packed.h declares
   a Gauge of bit-fields. */
#ifndef PLAIN_H
#define PLAIN_H
#include <stdint.h>
typedef struct {
    uint8_t low;
    uint8_t high;
} Gauge;
#endif
