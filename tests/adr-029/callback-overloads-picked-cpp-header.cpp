#include "callback-overloads-picked-cpp-header.hpp"

uint64_t overloads_cpp_header_first(void) {
    return overloads_cpp_header::FIRST;
}

uint64_t overloads_cpp_header_first(int which) {
    return 100U + static_cast<uint64_t>(which);
}

uint64_t overloads_cpp_header_single(void) {
    return 3U;
}

uint64_t overloads_cpp_header_twice(void) {
    return 4U;
}

overloads_cpp_header_holder_t overloads_cpp_header_holder = {overloads_cpp_header_twice};

uint64_t overloads_cpp_header_held(void) {
    return overloads_cpp_header_holder.slot();
}
