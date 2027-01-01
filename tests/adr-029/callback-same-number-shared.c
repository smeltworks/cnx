#include "callback-same-number-shared.h"

static same_shared_source_t held = 0;

void same_shared_attach(same_shared_source_t source) { held = source; }

int same_shared_detach(same_shared_source_t source) {
    if (held != source) {
        return 0;
    }
    held = 0;
    return 1;
}

unsigned long same_shared_ticks(void) { return 5000000000UL; }
