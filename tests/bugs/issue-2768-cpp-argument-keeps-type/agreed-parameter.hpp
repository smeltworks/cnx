#ifndef ISSUE_2768_AGREED_PARAMETER_HPP
#define ISSUE_2768_AGREED_PARAMETER_HPP

#include <stdint.h>

/* The pair most containers declare. C++ picks between the two by the object,
 * never by the argument: both take a `uint16_t`. */
class AgreedStore {
  public:
    int at(uint16_t index) { return static_cast<int>(index); }
    int at(uint16_t index) const { return 50000 + static_cast<int>(index); }
    /* Declared once: what `at` is compared with */
    int once(uint16_t index) { return static_cast<int>(index); }
};

/* Two functions that take the same first parameter and another second one.
 * Each answers which one a call reached, and what it was passed. */
inline int agreedWrite(uint16_t reg, uint8_t value) {
    return 10000 + static_cast<int>(reg) + value;
}
inline int agreedWrite(uint16_t reg, uint16_t value) {
    return 20000 + static_cast<int>(reg) + static_cast<int>(value);
}

#endif
