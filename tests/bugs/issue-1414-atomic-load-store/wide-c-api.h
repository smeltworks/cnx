#ifndef WIDE_C_API_H
#define WIDE_C_API_H

#include <stdint.h>

/* #1414: a C function handed an atomic's address, which reads it itself */
void watchTicks(volatile uint64_t *ticks);

#endif
