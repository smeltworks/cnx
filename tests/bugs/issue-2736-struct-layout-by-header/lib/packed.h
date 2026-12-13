/* Helper for issue #2736: Gauge as two bit-fields, whose storage cnx does
   not fix. lib/plain.h declares a Gauge of plain fields. */
#ifndef PACKED_H
#define PACKED_H
#include <stdint.h>
typedef struct {
    uint8_t low : 4;
    uint8_t high : 4;
} Gauge;
#endif
