// Names tock() the three ways C++'s <ctime> names its time()
#ifndef TOCK_HPP
#define TOCK_HPP

// `tick_t *timer` could be a product, so only noexcept proves a declaration
typedef unsigned long tick_t;

extern "C" tick_t tock(tick_t *timer) noexcept;

namespace clocks {
using ::tock;
}

struct dial {
    long tock;
};

#endif
