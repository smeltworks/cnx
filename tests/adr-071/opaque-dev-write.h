#pragma once
#include <stdint.h>

typedef struct Dev Dev;

/* The C API's handle: a stub with no device behind it, which dev_write
   reports by returning the value it was asked to write */
static inline Dev* dev_open(void) {
    return (Dev*)0;
}

static inline uint8_t dev_write(Dev* d, uint8_t v) {
    return d ? 0 : v;
}
