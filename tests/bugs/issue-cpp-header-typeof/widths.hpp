#ifndef WIDTHS_HPP
#define WIDTHS_HPP

#include <stdint.h>

namespace widths {
constexpr uint32_t base = 4U;
}

// A parameter spelled as the type of a type name. The `const` keeps the
// operand from being read as an expression, which a lone name is too
static inline uint32_t widths_twice(__typeof__(const uint32_t) value) {
    return value * 2U;
}

// A variable spelled as the type of an expression, which no type name is
static const __typeof__(widths::base + 0U) widths_total = 7U;

// A class with such a member took every declaration behind it with it
class Counter {
public:
    __typeof__(const uint32_t) next(__typeof__(const uint32_t) by);
};

static inline uint32_t widths_last(void) {
    return 9U;
}

#endif
