/**
 * GNU C's `typeof` and C23's `typeof_unqual`, which a compiler in its GNU
 * mode or its C23 mode reads as keywords. Each stands in front of other
 * declarations.
 */
#ifndef TYPEOF_TYPE_NAME_PLAIN_H
#define TYPEOF_TYPE_NAME_PLAIN_H

#include <stdint.h>

uint32_t plain_next(typeof(const uint32_t) value);

extern typeof_unqual(const uint32_t) plain_total;

uint32_t plain_last(void);

#endif /* TYPEOF_TYPE_NAME_PLAIN_H */
