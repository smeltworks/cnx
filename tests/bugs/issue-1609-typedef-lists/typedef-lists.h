#ifndef TYPEDEF_LISTS_H
#define TYPEDEF_LISTS_H

#include <stdint.h>

/* The struct's own name comes after a pointer to it and an array of it */
typedef struct reading_s {
    uint32_t value;
} *reading_ref_t, readings_t[3], reading_t;

static inline uint32_t total_of(const reading_t *readings, uint32_t count) {
    uint32_t total = 0U;
    for (uint32_t at = 0U; at < count; at++) {
        total += readings[at].value;
    }
    return total;
}

/* ADR-030: an opaque handle, named after a pointer to it. No header defines
   struct device. */
typedef struct device *device_ref_t, device_t;
device_t *device_open(void);
uint32_t device_id(const device_t *device);

#endif
