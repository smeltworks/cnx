#ifndef CALLBACK_CPP_LANDINGS_HPP
#define CALLBACK_CPP_LANDINGS_HPP

#include <stdint.h>

// A parameter of a function-pointer type written inline, in a C++ header
void apply_code(void (*handler)(uint32_t code));

#endif
