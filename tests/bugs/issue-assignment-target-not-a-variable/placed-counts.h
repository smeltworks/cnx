#ifndef PLACED_COUNTS_H
#define PLACED_COUNTS_H

#include <stdint.h>

/* As a macro that names a memory section, a vendor's own */
#define PLACED __attribute__((aligned(8)))

static uint32_t counts[2] PLACED;

#endif
