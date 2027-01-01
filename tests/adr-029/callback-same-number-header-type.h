#ifndef CALLBACK_SAME_NUMBER_HEADER_TYPE_H
#define CALLBACK_SAME_NUMBER_HEADER_TYPE_H
#include <stdint.h>

// arm-none-eabi-gcc makes uint32_t an unsigned long
typedef void (*same_type_fixed_t)(uint32_t code);
void same_type_on_fixed(same_type_fixed_t handler);
void same_type_plain(unsigned int code);

typedef void (*same_type_plain_t)(unsigned int code);
void same_type_on_plain(same_type_plain_t handler);
void same_type_fixed(uint32_t code);

#endif
