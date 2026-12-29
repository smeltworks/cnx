#ifndef SIBLING_SECOND_HPP
#define SIBLING_SECOND_HPP

#include <stdint.h>

// Declared for sibling-far.cnx alone. Beside sibling-first.hpp it overloads
// `siblingPick`, in a file that includes both
inline int32_t siblingPick(int32_t value) { return value + 10000; }

#endif
