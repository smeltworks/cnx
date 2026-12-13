#ifndef ARRAY_TYPEDEF_H
#define ARRAY_TYPEDEF_H
#include <stdint.h>
/* ADR-035: a C array typedef is an array, counted as a cnx array is */
typedef uint8_t bytes_t[3];
typedef uint8_t byte_t;
typedef char name_t[4];
#endif
