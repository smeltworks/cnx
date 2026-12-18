#ifndef TYPEDEFED_H
#define TYPEDEFED_H

#include <stdint.h>

/* A typedef of an anonymous struct: C names it `cfg`, and `struct cfg` is no type here */
typedef struct {
    uint32_t b;
    uint32_t c;
} cfg;

#endif
