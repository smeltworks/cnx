/**
 * The C side of `asserted.h`.
 */
#include "asserted.h"

uint32_t asserted_next(uint32_t value) {
    return value + 1U;
}

uint32_t asserted_twice(uint32_t value) {
    return value * 2U;
}
