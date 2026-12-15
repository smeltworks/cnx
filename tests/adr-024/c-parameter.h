#ifndef C_PARAMETER_H
#define C_PARAMETER_H

#include <stdint.h>

typedef struct {
    uint8_t a;
    uint8_t b;
} Named;

void take_byte(uint8_t v);
void take_word(uint32_t v);
void take_named(Named n);
void take_int(int v);
void take_array(const uint8_t values[4]);
void log_values(const char *format, ...);

#endif
