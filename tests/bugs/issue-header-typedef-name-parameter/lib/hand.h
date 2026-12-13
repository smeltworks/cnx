/**
 * A function whose parameter list a macro this header defines writes. The
 * compiler reads `int32_t hand_value(const Point *p);`.
 */
#ifndef ISSUE_HEADER_TYPEDEF_NAME_PARAMETER_HAND_H
#define ISSUE_HEADER_TYPEDEF_NAME_PARAMETER_HAND_H

#include <stdint.h>

typedef struct {
    int32_t x;
    int32_t y;
} Point;

#define HAND_ARGS const Point *p

/* Returns p->x + p->y. */
int32_t hand_value(HAND_ARGS);

#endif /* ISSUE_HEADER_TYPEDEF_NAME_PARAMETER_HAND_H */
