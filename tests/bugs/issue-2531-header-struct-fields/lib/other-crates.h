/* Helper for issue #2531: lib/crate-reader.cnx includes this header and uses
   Crate only inside a function body. crates-interface.h declares it
   differently. */
#ifndef OTHER_CRATES_H
#define OTHER_CRATES_H
#include <stdint.h>
typedef struct {
    uint32_t level;
    uint8_t bytes[6];
    uint8_t spare;
} Crate;
#endif
