/* Helper for issue #2531: the header lib/packs.cnx names in its interface.
   other-packs.h declares each of these names differently, and another file of
   the build includes it. */
#ifndef PACKS_INTERFACE_H
#define PACKS_INTERFACE_H
#include <stdint.h>
typedef uint32_t pack_level_t;
typedef uint16_t sample_t[3];
typedef struct {
    uint8_t low;
} Inner;
typedef struct {
    uint32_t level;
    pack_level_t named;       /* a field typed by a typedef */
    Inner inner;              /* a field typed by a header struct */
    uint32_t flags : 12;      /* a bit-field */
    uint8_t mode;             /* a bit-field in other-packs.h */
    uint8_t kind : 3;         /* no bit-field in other-packs.h */
    uint8_t bytes[4];         /* an array field */
    sample_t samples;         /* a field typed by an array typedef */
    uint32_t (*reader)(void); /* function pointers */
    uint8_t (*check)(void);
} Pack;
typedef struct {
    uint8_t low;              /* bit-fields in other-packs.h */
    uint8_t high;
} Gauge;
typedef enum { TALLY_NONE, TALLY_SOME } Tally; /* a struct in other-packs.h */
typedef struct {
    int level : 3;            /* its sign is the compiler's; unsigned in other-packs.h */
    uint8_t mode : 3;         /* a plain int in other-packs.h */
} Signal;
#endif
