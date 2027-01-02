/**
 * A header for C and C++ with declarations for C++ alone between its C
 * declarations. C's grammar reads neither a reference nor a parameter's
 * default value, and this header's reader sees every branch.
 */
#ifndef UNREADABLE_CPP_ONLY_DECLARATIONS_H
#define UNREADABLE_CPP_ONLY_DECLARATIONS_H

#include <stdint.h>

/* `value` plus one */
uint32_t shared_next(uint32_t value);

#ifdef __cplusplus
/* `value` plus `step`, through a reference */
uint32_t shared_step(const uint32_t &value, uint32_t step);

/* The same, as a definition */
static inline uint32_t shared_step_once(const uint32_t &value) {
    if (value > 0U) {
        return value + 1U;
    }
    return 1U;
}
#endif

/* `value` doubled, behind the declarations for C++ */
uint32_t shared_twice(uint32_t value);

#endif /* UNREADABLE_CPP_ONLY_DECLARATIONS_H */
