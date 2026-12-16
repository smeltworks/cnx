#ifndef CALLBACK_HANDOVER_TIMER_H
#define CALLBACK_HANDOVER_TIMER_H

#include <stdint.h>

typedef void (*tick_fn)(void);

void timer_start(tick_fn fn);
void show(uint32_t value);

#endif
