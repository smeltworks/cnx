/* Helper for issue #2531: lib/sample-reader.cnx includes this header and
   uses its names only inside a function body. samples-interface.h declares
   each of them differently. */
#ifndef OTHER_SAMPLES_H
#define OTHER_SAMPLES_H
#include <stdint.h>
typedef uint32_t Sample;
typedef uint32_t depth_base_t;
typedef depth_base_t Depth;
typedef uint32_t Handle;
#endif
