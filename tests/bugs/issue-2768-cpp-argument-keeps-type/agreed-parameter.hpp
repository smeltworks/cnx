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

/* Two functions whose array parameters are written with different bounds.
 * Both are a `uint16_t*` to C++, which picks between them by the second
 * argument, so neither bound is the one every function declares. */
inline int agreedRead(uint16_t values[4], uint16_t mode) {
    return 30000 + static_cast<int>(values[3]) + static_cast<int>(mode);
}
inline int agreedRead(uint16_t values[2], uint8_t mode) {
    return 40000 + static_cast<int>(values[1]) + mode;
}

/* Two functions that declare the same bound: every one of them takes a
 * whole array of that shape. */
inline int agreedReadPair(uint16_t values[2], uint16_t mode) {
    return 50000 + static_cast<int>(values[1]) + static_cast<int>(mode);
}
inline int agreedReadPair(uint16_t values[2], uint8_t mode) {
    return 60000 + static_cast<int>(values[1]) + mode;
}

#endif
