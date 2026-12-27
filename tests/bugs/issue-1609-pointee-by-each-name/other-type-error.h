#ifndef OTHER_TYPE_ERROR_H
#define OTHER_TYPE_ERROR_H

#include <stdint.h>

typedef struct {
    uint32_t level;
} sensor_t;
typedef struct {
    uint32_t level;
} valve_t;
typedef sensor_t probe_t;
typedef unsigned long ticks_t;

void read_probe(const probe_t *probe);
void read_ticks(const ticks_t *ticks);

#endif
