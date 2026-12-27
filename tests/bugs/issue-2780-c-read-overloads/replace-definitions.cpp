#include "replace.h"

int32_t replace_report(int32_t code) {
    (void)code;
    return 3;
}

static int32_t c_replacement(int32_t code) {
    (void)code;
    return 7;
}

int32_t replace(int32_t first, int32_t second) {
    return first + second;
}

/* Writes through the slot: the caller sees it only if it passed its address */
int32_t replace(Callback *slot) {
    *slot = c_replacement;
    return 0;
}
