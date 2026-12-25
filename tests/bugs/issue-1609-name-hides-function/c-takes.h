#ifndef ISSUE_1609_C_TAKES_H
#define ISSUE_1609_C_TAKES_H

#include <stdint.h>

/* Takes a copy: no argument given to it is written */
static inline void take(int32_t value) {
    (void)value;
}

#endif
