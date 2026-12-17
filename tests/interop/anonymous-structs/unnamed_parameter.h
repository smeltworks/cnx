#ifndef UNNAMED_PARAMETER_H
#define UNNAMED_PARAMETER_H

#include <stdint.h>

/* #2602: a parameter whose struct type has no name, which no argument can
   have */
void take(struct { uint8_t a; } p);

#endif
