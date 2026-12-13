#ifndef READING_VALUES_H
#define READING_VALUES_H

#include <stdint.h>

typedef struct {
    uint8_t v;
} reading_t;

static inline uint8_t level(void) {
    return 1U;
}

#endif
