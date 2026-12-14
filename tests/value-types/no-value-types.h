/* Helper (not a test): types no value has, and their pointer neighbors */
#ifndef NO_VALUE_TYPES_H
#define NO_VALUE_TYPES_H

#include <stdint.h>

typedef void Nothing;
typedef uint8_t Handler(int32_t);
typedef Handler HandlerAlias;

typedef uint8_t (*HandlerPointer)(int32_t);
typedef void *Opaque;

/* Function types with a pointer in them */
typedef uint8_t *PointerResult(int32_t);
typedef void PointerParameter(uint8_t *bytes);

/* Spellings that end in `)` and name no function type */
typedef __typeof__(1) IntLike;
typedef _Atomic(int) AtomicInt;

#endif
