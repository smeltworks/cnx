#include "pick.h"

uint8_t pick_report(int32_t code, const char *text) {
    (void)code;
    (void)text;
    return 0U;
}

int32_t pick(Other **other) {
    (void)other;
    return 1;
}

int32_t pick(Callback callback) {
    (void)callback;
    return 2;
}

int32_t pick(void *anything) {
    (void)anything;
    return 3;
}
