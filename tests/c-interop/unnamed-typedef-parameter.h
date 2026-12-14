/* Helper (not a test): prototypes whose one parameter is an unnamed typedef name */
#ifndef UNNAMED_TYPEDEF_PARAMETER_H
#define UNNAMED_TYPEDEF_PARAMETER_H

#include <stdint.h>

typedef int32_t level_t;

uint8_t scale(uint8_t);
void reset(level_t);

/* Control: the same prototype with its parameter named */
uint8_t scaleNamed(uint8_t value);

#endif
