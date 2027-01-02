#include "callback-overloads-picked-split.h"
#include "callback-overloads-picked-split.hpp"

uint64_t overloads_split_pick(void) {
    return overloads_split::PICKED;
}

uint64_t overloads_split_pick(int which) {
    return 100U + static_cast<uint64_t>(which);
}

uint64_t overloads_split_both(void) {
    return 2U;
}
