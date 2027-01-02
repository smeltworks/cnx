/**
 * The C side of `typeof-forms.h`.
 */
#include "typeof-forms.h"

const uint32_t typeof_total = 40U;

uint32_t typeof_next(const uint32_t value) {
    return value + 1U;
}

uint32_t typeof_twice(const uint32_t value) {
    return value * 2U;
}

uint32_t typeof_of_value(unsigned int value) {
    return value;
}

uint32_t typeof_last(void) {
    return 7U;
}
