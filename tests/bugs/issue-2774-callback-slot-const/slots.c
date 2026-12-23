#include "slots.h"

uint8_t c_report(int32_t code, const char *text) {
    (void)code;
    (void)text;
    return 3U;
}

static uint8_t c_replacement(int32_t code, const char *text) {
    (void)code;
    (void)text;
    return 7U;
}

/* Writes through the slot: the caller sees it only if it passed its address */
void take_same(Same **slot) {
    *slot = c_replacement;
}

void take_other(Other **slot) {
    (void)slot;
}

void take_different(Different **slot) {
    (void)slot;
}
