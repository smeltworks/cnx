#ifndef UNDEFINABLE_BIT_FIELDS_H
#define UNDEFINABLE_BIT_FIELDS_H

#include <stdint.h>

#define SLOT_COUNT 2

/* The compiler chooses whether `level` is signed (E0944) */
typedef struct {
    int level : 3;
    unsigned mode : 2;
    unsigned : 3;
} SReg;

/* cnx cannot read `sized`'s width (E0946) */
typedef struct {
    unsigned int a : 4;
    unsigned int sized : sizeof(char);
} WReg;

/* The struct in field `part`, which has no name, holds such a field */
typedef struct {
    struct {
        int lo : 2;
        unsigned hi : 2;
    } part;
    unsigned n : 4;
} Nest;

/* Fixed: each bit-field says signed or unsigned, and `: 3` is padding */
typedef struct {
    signed int level : 3;
    unsigned mode : 2;
    unsigned : 3;
} Fixed;

#endif
