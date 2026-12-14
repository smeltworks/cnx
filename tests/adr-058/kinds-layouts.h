#ifndef KINDS_LAYOUTS_H
#define KINDS_LAYOUTS_H
#include <stdint.h>

typedef struct {
    uint32_t a;
    uint8_t b;
} KCfg;

typedef struct {
    int32_t i;
    char *p;
} KOdd;

typedef union {
    uint32_t a;
    uint8_t b[2];
} KUn;

typedef struct {
    uint32_t a : 3;
    uint32_t b : 5;
} KBF;

/* Padding after a bit-field: `a` keeps its own width, 3 */
typedef struct {
    uint8_t a : 3, : 4;
    uint8_t b : 1;
} KPad;

/* Members a macro writes, which the header's text does not show: summing
   the fields it does show would give 1 byte, where the struct holds 12 */
#define KMAC_FIELDS uint32_t id; uint32_t extra
typedef struct {
    KMAC_FIELDS;
    uint8_t value;
} KMac;

#endif
