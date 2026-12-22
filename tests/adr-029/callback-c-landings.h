#ifndef CALLBACK_C_LANDINGS_H
#define CALLBACK_C_LANDINGS_H

#include <stdint.h>

typedef void (*code_handler_t)(uint32_t code);
typedef void (*tick_handler_t)(void);

extern code_handler_t g_code_handler;
extern tick_handler_t g_tick_handler;

#endif
