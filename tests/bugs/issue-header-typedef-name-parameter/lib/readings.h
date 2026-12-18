/**
 * Functions whose parameter list is one typedef name with no parameter name.
 * C11 6.7.2p2 lets a typedef name be a declaration's only type specifier, so
 * the name after `uint8_t` in `uint8_t twice(uint8_t);` is the declarator.
 */
#ifndef ISSUE_HEADER_TYPEDEF_NAME_PARAMETER_READINGS_H
#define ISSUE_HEADER_TYPEDEF_NAME_PARAMETER_READINGS_H

#include <stdint.h>

typedef uint16_t reading_t;

/* Returns value * 2. */
uint8_t twice(uint8_t);

/* Returns value * 10. */
reading_t scaled(reading_t);

/* Stores value in noted. */
void note(uint8_t);

extern uint8_t noted;

/* Returns value + 1: a named parameter, which was always read. */
uint8_t next(uint8_t value);

#endif /* ISSUE_HEADER_TYPEDEF_NAME_PARAMETER_READINGS_H */
