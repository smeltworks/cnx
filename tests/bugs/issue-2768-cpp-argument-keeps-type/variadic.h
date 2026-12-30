#ifndef ISSUE_2768_VARIADIC_H
#define ISSUE_2768_VARIADIC_H

#include <stdarg.h>
#include <stdint.h>

/* The first argument behind `count`, read as C passed it: an `int`-sized
 * value, which is what an argument narrower than an `int` is promoted to */
static inline uint32_t passedNarrow(int count, ...) {
    va_list arguments;
    va_start(arguments, count);
    const unsigned int value = va_arg(arguments, unsigned int);
    va_end(arguments);
    return (uint32_t)value + ((uint32_t)count * 0U);
}

/* The first argument behind `count`, read as a 64-bit value */
static inline uint64_t passedWide(int count, ...) {
    va_list arguments;
    va_start(arguments, count);
    const uint64_t value = va_arg(arguments, uint64_t);
    va_end(arguments);
    return value + ((uint64_t)count * 0U);
}

#endif
