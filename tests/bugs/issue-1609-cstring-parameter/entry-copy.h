#ifndef ENTRY_COPY_H
#define ENTRY_COPY_H
#include <stdint.h>
/* Points the caller's C string at another text, through its address */
static inline uint32_t point_elsewhere(const char **slot) {
    *slot = "hello";
    return 5U;
}
#endif
