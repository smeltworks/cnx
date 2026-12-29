#ifndef SIBLING_FIRST_HPP
#define SIBLING_FIRST_HPP

#include <stdint.h>

// The one declaration sibling-near.cnx sees: a parameter, not an overload set
inline int32_t siblingPick(uint16_t value) { return value; }

#endif
