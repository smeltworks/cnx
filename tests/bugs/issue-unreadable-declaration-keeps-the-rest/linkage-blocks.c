/**
 * The C side of `linkage-blocks.h`.
 */
#include "linkage-blocks.h"

uint32_t linkage_next(uint32_t value) {
    return value + 1U;
}

uint32_t linkage_twice(uint32_t value) {
    return value * 2U;
}
