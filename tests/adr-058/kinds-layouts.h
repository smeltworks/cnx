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

/* Members named by macros: one that only renames its member keeps its
   length, 1 byte; one that writes more declares 4 bytes where the text
   shows 1 */
#define KREN_NAME level
#define KSHAPE_SLOTS slots[4]
typedef struct {
    uint8_t KREN_NAME;
} KRen;
typedef struct {
    uint8_t KSHAPE_SLOTS;
} KShape;

#endif
