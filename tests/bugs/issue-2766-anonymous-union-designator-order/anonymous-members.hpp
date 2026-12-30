#ifndef ANONYMOUS_MEMBERS_HPP
#define ANONYMOUS_MEMBERS_HPP
#include <stdint.h>

struct AnonymousBusClass {
    union {
        int32_t mosi;
        int32_t data0;
    };
    int32_t sclk;
    int32_t max_size;
};

struct AnonymousWindowClass {
    int32_t head;
    union {
        int32_t low;
        int32_t high;
    };
    int32_t tail;
};

#endif
