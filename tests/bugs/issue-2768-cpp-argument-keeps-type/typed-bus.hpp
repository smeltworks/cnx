#ifndef ISSUE_2768_TYPED_BUS_HPP
#define ISSUE_2768_TYPED_BUS_HPP

#include <stdint.h>

/* As Arduino's TwoWire: one overload per argument type. Each answers which
 * one a call reached, and the value it was passed. */
class TypedBus {
  public:
    int begin(uint8_t address) { return 100 + address; }
    int begin(uint16_t address) { return 200 + static_cast<int>(address); }
    int begin(int address) { return 700 + address; }
};

inline int byteOrInt(uint8_t value) { return 1000 + value; }
inline int byteOrInt(int value) { return 2000 + value; }

inline int wordOrLong(uint16_t value) { return 3000 + static_cast<int>(value); }
inline int wordOrLong(uint32_t value) {
    return 4000 + static_cast<int>(value % 100U);
}

inline int signedByteOrInt(int8_t value) { return 5000 + value; }
inline int signedByteOrInt(int value) { return 6000 + value; }

inline int shortOrLong(int16_t value) { return 7000 + value; }
inline int shortOrLong(int32_t value) {
    return 8000 + static_cast<int>(value % 100);
}

inline int longOrWide(uint32_t value) {
    return 9000 + static_cast<int>(value % 100U);
}
inline int longOrWide(uint64_t value) {
    return 10000 + static_cast<int>(value % 100U);
}

inline int signedLongOrWide(int32_t value) {
    return 11000 + static_cast<int>(value % 100);
}
inline int signedLongOrWide(int64_t value) {
    return 12000 + static_cast<int>(value % 100);
}

#endif
