#ifndef CALLBACK_OVERLOADS_PICKED_INCLUDE_H
#define CALLBACK_OVERLOADS_PICKED_INCLUDE_H
#include <stdint.h>
uint8_t overloads_include_pick(void);
uint8_t overloads_include_pick(int which);
extern uint8_t (*overloads_include_hook)(void);
#endif
