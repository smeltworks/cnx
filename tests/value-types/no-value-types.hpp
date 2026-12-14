/* Helper (not a test): C++ function types no value has */
#ifndef NO_VALUE_TYPES_HPP
#define NO_VALUE_TYPES_HPP

#include <stdint.h>

typedef void Ref(int32_t &value);
using Callback = void(int32_t);
using Trailing = auto(int32_t) -> void;

/* Controls: a pointer and a reference to a function type are values */
using CallbackPointer = void (*)(int32_t);

#endif
