#ifndef TYPES_H
#define TYPES_H
#include <stdint.h>

/* #2541: typedefs of pointers, one include away from the functions taking them */
typedef uint8_t* bytes_t;
typedef const uint8_t* const_bytes_t;
typedef bytes_t bytes_again_t;

typedef struct {
    int32_t x;
    int32_t y;
} Point;

typedef Point* PointRef;
typedef const Point* ConstPointRef;

typedef struct Device Device;
typedef Device* DeviceRef;

/* A const pointer to characters that are not const, and a pointer to const ones */
typedef char* mtext_t;
typedef const mtext_t fixed_mtext_t;
typedef const char* text_t;

#endif
