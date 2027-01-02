/**
 * A typedef of this header's own that GCC's `mode` attribute types: one
 * byte wide, whatever `unsigned int` says. It is the type `uint8_t` is.
 */
#ifndef MODE_ATTRIBUTE_VALUE_H
#define MODE_ATTRIBUTE_VALUE_H

#include <stdint.h>

typedef unsigned int mode_small_t __attribute__((__mode__(__QI__)));

extern mode_small_t mode_level;

/* Points to a byte of its own, which `mode_read` reads */
extern mode_small_t *mode_slot;

/* One more than `mode_level` */
mode_small_t mode_next(void);

/* Writes `value` through `out` */
void mode_store(uint8_t *out, uint8_t value);

/* What the byte `mode_slot` points to holds */
uint32_t mode_read(void);

#endif /* MODE_ATTRIBUTE_VALUE_H */
