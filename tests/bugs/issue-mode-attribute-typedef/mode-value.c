/**
 * The C side of `mode-value.h`.
 */
#include "mode-value.h"

mode_small_t mode_level = 7U;

mode_small_t mode_next(void) {
    return (mode_small_t)(mode_level + 1U);
}
