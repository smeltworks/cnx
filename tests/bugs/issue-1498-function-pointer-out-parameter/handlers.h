/* Helper (not a test): a C function type, and a typedef of a pointer to
   one, which C reads as one type */
#ifndef HANDLERS_H
#define HANDLERS_H
#include <stdint.h>
typedef uint8_t Handler(int32_t);
typedef uint8_t (*HandlerPointer)(int32_t);
void take_slot(Handler **slot);
void fill_slots(Handler *slots[2]);
void take_slots(Handler **slots);
#endif
