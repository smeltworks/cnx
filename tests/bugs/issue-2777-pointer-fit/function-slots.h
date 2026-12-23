/* Helper (not a test): two C function types, and a slot for a pointer to
   each */
#ifndef FUNCTION_SLOTS_H
#define FUNCTION_SLOTS_H
#include <stdint.h>
typedef uint8_t Handler(int32_t code);
typedef uint8_t Other(const char *text);
void take_handler_slot(Handler **slot);
void take_other_slot(Other **slot);
#endif
