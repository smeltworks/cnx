/* Helper for issue #2531: the header lib/samples.cnx names in its interface.
   other-samples.h declares each of these names differently, and another
   file of the build includes it. */
#ifndef SAMPLES_INTERFACE_H
#define SAMPLES_INTERFACE_H
#include <stdint.h>
typedef uint8_t Sample;
typedef uint8_t depth_base_t;
typedef depth_base_t Depth;    /* two typedefs to an integer */
typedef const uint8_t *Handle; /* a pointer typedef (#2497) */

static const uint8_t handle_bytes[4] = {0x10U, 0x21U, 0x32U, 0x43U};

static inline Handle handle_frame(void) { return handle_bytes; }
#endif
