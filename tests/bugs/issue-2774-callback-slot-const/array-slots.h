#ifndef ARRAY_SLOTS_H
#define ARRAY_SLOTS_H
#include <stdint.h>
typedef uint8_t (*Callback)(int32_t *values);
typedef uint8_t Handler(int32_t values[2]);
typedef int16_t ShortResult(int32_t values[2]);
uint8_t c_sum(int32_t *values);
void take_slot(Handler **slot);
void take_short(ShortResult **slot);
#endif
