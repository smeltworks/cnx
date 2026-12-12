/* Helper for issue #2531: lib/level-reader.cnx includes this header and uses
   its names only inside a function body. levels-interface.h declares each of
   them differently. */
#ifndef OTHER_LEVELS_H
#define OTHER_LEVELS_H
#include <stdint.h>
typedef uint8_t Level;
typedef uint8_t height_base_t;
typedef height_base_t Height;
typedef uint32_t Window;
#endif
