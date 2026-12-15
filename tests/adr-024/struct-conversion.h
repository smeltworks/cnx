#ifndef STRUCT_CONVERSION_H
#define STRUCT_CONVERSION_H
#include <stdint.h>

/* E0971: a header's struct, by its typedef and by its tag */
typedef struct cpoint {
    int32_t x;
    int32_t y;
} CPoint;
typedef struct cpoint CAlias;

extern CPoint shared_point;

CPoint make_cpoint(void);
CPoint *cpoint_get(void);
#endif
