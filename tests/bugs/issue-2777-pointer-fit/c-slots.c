#include "c-slots.h"

struct Dev {
    int32_t unused;
};

static Dev only_dev;

uint8_t fit_report(int32_t code, const char *text) {
    (void)code;
    (void)text;
    return 3U;
}

static uint8_t c_replacement(int32_t code, const char *text) {
    (void)code;
    (void)text;
    return 7U;
}

Dev *fit_open(void) {
    return &only_dev;
}

/* Writes through the slot: the caller sees it only if it passed its address */
void fit_slot(SameCallback *slot) {
    *slot = c_replacement;
}

void take_dev(Dev *dev) {
    (void)dev;
}

void take_dev_slot(Dev **slot) {
    *slot = &only_dev;
}

void take_widget(Widget **slot) {
    (void)slot;
}
