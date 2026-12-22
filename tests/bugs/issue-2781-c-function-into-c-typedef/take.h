#ifndef TAKE_H
#define TAKE_H
#include <stdint.h>
typedef uint8_t (*Callback)(int32_t code, const char *text);
uint8_t wrong(char *text);
uint8_t right(int32_t code, const char *text);
void take_callback(Callback callback);
#endif
