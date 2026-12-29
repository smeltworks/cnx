#ifndef ISSUE_2768_REDECLARED_HPP
#define ISSUE_2768_REDECLARED_HPP

#include <stdint.h>

/* A namespace, so that this header is read as C++ */
namespace issue2768 {
inline int unused() { return 0; }
}

/* Declared once: what each function below is compared with */
inline int declaredOnce(uint16_t value) { return static_cast<int>(value); }

/* One function each, declared and then defined: no overload set */
int redeclaredWord(uint16_t value);
inline int redeclaredWord(uint16_t value) { return static_cast<int>(value); }

int redeclaredByte(uint8_t value);
inline int redeclaredByte(uint8_t value) { return value; }

/* The definition repeats no default argument, and may make its copy const */
int redeclaredStep(uint16_t value, uint16_t step = 1);
inline int redeclaredStep(const uint16_t value, const uint16_t step) {
    return static_cast<int>(value) + static_cast<int>(step);
}

/* A later declaration adds a default argument to the first's */
inline int redeclaredLater(uint8_t value, uint8_t step) { return value + step; }
int redeclaredLater(uint8_t value, uint8_t step = 1);

/* A by-value parameter's `volatile` is its own copy's, as its `const` is */
int redeclaredVolatile(volatile uint16_t value);
inline int redeclaredVolatile(uint16_t value) { return static_cast<int>(value); }

/* An array parameter is a pointer to its element, whatever bound is written
 * and whichever way it is spelled */
int redeclaredBound(uint16_t values[4]);
inline int redeclaredBound(uint16_t values[8]) {
    return static_cast<int>(values[0]);
}
int redeclaredPointer(uint16_t values[4]);
inline int redeclaredPointer(uint16_t* values) {
    return static_cast<int>(values[0]);
}

/* CONTROL: two functions, which an argument's type picks between */
int redeclaredOrByte(uint8_t value);
int redeclaredOrByte(uint16_t value);
inline int redeclaredOrByte(uint8_t value) { return 100 + value; }
inline int redeclaredOrByte(uint16_t value) {
    return 20000 + static_cast<int>(value);
}

/* CONTROL: two functions that differ only in the kind of reference: the
 * first takes an object, the second a temporary */
inline int redeclaredOrTemporary(uint8_t& held, uint16_t value) {
    held = 9U;
    return static_cast<int>(value);
}
inline int redeclaredOrTemporary(uint8_t&& held, uint16_t value) {
    return 30000 + held + static_cast<int>(value);
}

#endif
