/* Helper for issue #2531: the header lib/levels.cnx names in its interface.
   other-levels.h declares each of these names differently, and another
   file of the build includes it. */
#ifndef LEVELS_INTERFACE_H
#define LEVELS_INTERFACE_H
#include <stdint.h>
typedef uint32_t Level;
typedef uint32_t height_base_t;
typedef height_base_t Height;  /* two typedefs to an integer */
typedef const uint8_t *Window; /* a pointer typedef (#2497) */

static const uint8_t window_bytes[4] = {0x50U, 0x61U, 0x72U, 0x83U};

static inline Window window_frame(void) { return window_bytes; }
#endif
