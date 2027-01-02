/**
 * A header for C and C++ with two `extern "C"` blocks. The second one stands
 * behind the `}` that closes the first, which C's grammar has no rule for.
 */
#ifndef UNREADABLE_LINKAGE_BLOCKS_H
#define UNREADABLE_LINKAGE_BLOCKS_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* `value` plus one */
uint32_t linkage_next(uint32_t value);

#ifdef __cplusplus
}
#endif

#ifdef __cplusplus
extern "C" {
#endif

/* `value` doubled, behind the first block */
uint32_t linkage_twice(uint32_t value);

#ifdef __cplusplus
}
#endif

#endif /* UNREADABLE_LINKAGE_BLOCKS_H */
