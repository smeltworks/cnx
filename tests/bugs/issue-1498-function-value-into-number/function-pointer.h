#ifndef FUNCTION_POINTER_H
#define FUNCTION_POINTER_H
#include <stdint.h>
void on_done(void (*cb)(void));
int32_t apply(int32_t (*transform)(int32_t), int32_t value);
#endif
