#ifndef UNNAMED_GAUGE_HPP
#define UNNAMED_GAUGE_HPP
#include <stdint.h>

/* A C++ struct whose members' structs have no name */
struct Gauge {
    struct {
        uint16_t low;
        uint16_t high;
    } range;
    struct {
        uint8_t r;
        uint8_t g;
    } colors[2];
};

#endif
