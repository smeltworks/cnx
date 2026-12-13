/* Helper for issue #2531: lib/pack-reader.cnx includes this header and uses
   its names only inside a function body. packs-interface.h declares each of
   them differently. */
#ifndef OTHER_PACKS_H
#define OTHER_PACKS_H
#include <stdint.h>
typedef uint8_t pack_level_t;
typedef uint32_t sample_t[5];
typedef struct {
    uint32_t low;
    uint8_t high;
} Inner;
typedef struct {
    uint8_t level;
    pack_level_t named;
    Inner inner;
    uint8_t flags : 4;
    uint8_t mode : 3;
    uint8_t kind;
    uint32_t bytes[2];
    sample_t samples;
    uint8_t (*reader)(void);
    uint32_t (*check)(void);
} Pack;
typedef struct {
    uint8_t low : 4;
    uint8_t high : 4;
} Gauge;
typedef struct {
    uint8_t count;
} Tally;
typedef struct {
    uint8_t level : 3;
    int mode : 3;
} Signal;
#endif
