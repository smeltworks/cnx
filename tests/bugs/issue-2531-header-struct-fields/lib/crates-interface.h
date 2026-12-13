/* Helper for issue #2531: the header lib/crates.cnx names in its interface.
   other-crates.h declares Crate differently, and another file of the build
   includes it. */
#ifndef CRATES_INTERFACE_H
#define CRATES_INTERFACE_H
#include <stdint.h>
typedef struct {
    uint8_t level;
    uint8_t bytes[2];
} Crate;
#endif
