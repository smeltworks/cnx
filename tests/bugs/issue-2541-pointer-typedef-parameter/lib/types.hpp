#pragma once
#include <stdint.h>

/* #2541: typedefs of pointers, one include away from the functions taking them */
typedef uint8_t* bytes_t;
typedef const uint8_t* const_bytes_t;
typedef bytes_t bytes_again_t;

struct Point {
    int32_t x;
    int32_t y;
};

typedef Point* PointRef;
typedef const Point* ConstPointRef;

struct Device;
typedef Device* DeviceRef;

/* A const pointer to characters that are not const, and a pointer to const ones */
typedef char* mtext_t;
typedef const mtext_t fixed_mtext_t;
typedef const char* text_t;

/* C++ spells a typedef of a pointer with `using` too */
using using_bytes_t = uint8_t*;
using using_const_bytes_t = const uint8_t*;

