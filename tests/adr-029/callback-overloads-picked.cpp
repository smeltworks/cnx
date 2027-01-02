#include "callback-overloads-picked.h"

uint64_t overloads_picked_first(void) {
    return 1U;
}

uint64_t overloads_picked_first(int which) {
    return 100U + static_cast<uint64_t>(which);
}

uint64_t overloads_picked_second(void) {
    return 2U;
}

uint64_t overloads_picked_second(int which) {
    return 200U + static_cast<uint64_t>(which);
}

uint64_t overloads_picked_single(void) {
    return 3U;
}

overloads_picked_hook_t overloads_picked_hook = overloads_picked_first;

uint64_t (*overloads_picked_bare_hook)(void) = overloads_picked_second;
