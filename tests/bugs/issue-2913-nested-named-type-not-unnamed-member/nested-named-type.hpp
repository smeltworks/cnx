#ifndef NESTED_NAMED_TYPE_HPP
#define NESTED_NAMED_TYPE_HPP
#include <stdint.h>

/* Declares a type inside itself, and no member of that type. */
struct NestedTypeOuter {
    struct Pins {
        int32_t a;
    };
    int32_t b;
    int32_t c;
};

/* NEGATIVE CONTROL: a member with no name, which ADR-015 leaves unchecked. */
struct NestedTypeUnnamed {
    union {
        int32_t a;
        int32_t alias;
    };
    int32_t b;
    int32_t c;
};

#endif
