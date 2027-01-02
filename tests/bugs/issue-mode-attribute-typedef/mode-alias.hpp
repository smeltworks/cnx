/**
 * A C++ header's typedef and alias that GCC's `mode` attribute types: each
 * one byte wide, whatever `unsigned int` says.
 */
#ifndef MODE_ATTRIBUTE_ALIAS_HPP
#define MODE_ATTRIBUTE_ALIAS_HPP

namespace mode_alias {
const unsigned int LEVEL = 5U;
}

typedef unsigned int mode_typed_t __attribute__((__mode__(__QI__)));
using mode_alias_t __attribute__((__mode__(__QI__))) = unsigned int;

inline mode_typed_t mode_typed_level() {
    return static_cast<mode_typed_t>(mode_alias::LEVEL);
}

inline mode_alias_t mode_alias_level() {
    return static_cast<mode_alias_t>(mode_alias::LEVEL + 1U);
}

#endif /* MODE_ATTRIBUTE_ALIAS_HPP */
