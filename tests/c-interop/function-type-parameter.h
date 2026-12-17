/* Helper (not a test): a C function type, which names a function, not a
   pointer to one */
#ifndef FUNCTION_TYPE_PARAMETER_H
#define FUNCTION_TYPE_PARAMETER_H

#include <stdint.h>

typedef uint8_t Handler(int32_t);

typedef uint8_t (*HandlerPointer)(int32_t);
typedef void Notify(void *context);
typedef __typeof__(1) IntLike;

uint8_t twice(int32_t value);
void register_handler(Handler *handler);
void fill_slots(Handler *slots[2]);

#endif
