#include "devices.h"

struct Dev {
    int32_t unused;
};

static Dev only_dev;

Dev *dev_open(void) {
    return &only_dev;
}

int32_t pick(Widget *widget) {
    (void)widget;
    return 1;
}

int32_t pick(Dev *dev) {
    (void)dev;
    return 2;
}
