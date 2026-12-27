#ifndef KINDS_H
#define KINDS_H

#include <stdint.h>

static uint32_t header_level = 4;

static inline uint32_t header_read(void) { return header_level; }

#endif
