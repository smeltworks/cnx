/**
 * The C side of `cpp-only-declarations.h`.
 */
#include "cpp-only-declarations.h"

uint32_t shared_next(uint32_t value) {
    return value + 1U;
}

uint32_t shared_twice(uint32_t value) {
    return value * 2U;
}
