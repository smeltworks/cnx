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

/* Parentheses that only group the name: a pointer stays a pointer, and a
   function type a function type */
typedef uint8_t ((*GroupedPointer))(int32_t);
typedef uint8_t (((*DeeperPointer)))(int32_t);
typedef uint8_t (GroupedHandler)(int32_t);

/* Spellings that end in `)` and name no function type */
typedef __typeof__(1) IntLike;
typedef _Atomic(int) AtomicInt;

#endif
