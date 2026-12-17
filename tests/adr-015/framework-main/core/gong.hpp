// Names gong() the three ways C++'s <ctime> names its time()
#ifndef GONG_HPP
#define GONG_HPP

// `stroke_t *timer` could be a product, so only noexcept proves a declaration
typedef unsigned long stroke_t;

extern "C" stroke_t gong(stroke_t *timer) noexcept;

namespace clocks {
using ::gong;
}

struct dial {
    long gong;
};

#endif
