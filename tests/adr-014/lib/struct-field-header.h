/* Helper (not a test): a header struct, which E0963 does not check */
#ifndef STRUCT_FIELD_HEADER_H
#define STRUCT_FIELD_HEADER_H

#include <stdint.h>

typedef struct {
    int32_t a;
    uint32_t flag : 1;
} HeaderPoint;

#endif
