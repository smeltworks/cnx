/*
 * A header whose lines continue at a backslash with a space or a tab behind
 * it. GCC and Clang join these lines, and warn, but not of a system header.
 */
#ifndef VENDOR_H
#define VENDOR_H
#pragma GCC system_header

#include \ 
    "vendor-types.h"

/* The parameter this macro adds is on its second line */
#define VENDOR_TAIL \	
    , uint32_t second

static inline uint32_t vendor_joined(uint32_t first VENDOR_TAIL) {
    return (first * 10u) + second;
}

#undef VENDOR_TAIL

#endif
