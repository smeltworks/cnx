#ifndef ISSUE_2768_REFERENCE_PICK_HPP
#define ISSUE_2768_REFERENCE_PICK_HPP

#include <stdint.h>

/* An overload for an object the callee may write and one for a value it only
 * reads. Each answers which one a call reached; the first also writes. */
inline int nudgedOrRead(uint8_t& value) {
    value = static_cast<uint8_t>(value + 1U);
    return 1;
}
inline int nudgedOrRead(const uint8_t& value) { return 2 + (value & 0U); }

#endif
