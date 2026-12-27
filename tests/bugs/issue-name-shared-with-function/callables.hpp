#pragma once

#include <functional>
#include <stdint.h>

// What C++ can call besides a function: each spelling of a function type and
// of a pointer to one, and two classes
typedef uint32_t (*callables_pointer)(uint32_t value);
typedef uint32_t callables_type(uint32_t value);
using callables_pointer_alias = uint32_t (*)(uint32_t);
using callables_type_alias = uint32_t(uint32_t);
using callables_function = std::function<uint32_t(uint32_t)>;

struct callables_class {
    uint32_t operator()(uint32_t value) const { return value * 2u; }
};

namespace callables {
using pointer = uint32_t (*)(uint32_t);
}

template <typename T> struct callables_template {
    T held;
    uint32_t operator()(uint32_t value) const { return value * 2u; }
};

static inline uint32_t callables_next(uint32_t value) { return value + 1u; }

static inline uint32_t callables_call(callables_class held, uint32_t value) {
    return held(value);
}
