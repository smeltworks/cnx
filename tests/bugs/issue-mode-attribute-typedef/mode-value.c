/**
 * The C side of `mode-value.h`.
 */
#include "mode-value.h"

mode_small_t mode_level = 7U;

/* Every fixture of the folder runs in one program, so the byte one writes
   is not the byte another reads */
static mode_small_t mode_stored = 0U;

mode_small_t *mode_slot = &mode_stored;

mode_small_t mode_next(void) {
    return (mode_small_t)(mode_level + 1U);
}

void mode_store(uint8_t *out, uint8_t value) {
    *out = value;
}

uint32_t mode_read(void) {
    return mode_stored;
}
