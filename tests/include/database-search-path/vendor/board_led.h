#ifndef BOARD_LED_H
#define BOARD_LED_H

#include <stdint.h>

/* Found only along the -Ivendor of this directory's compile_commands.json */
static inline uint8_t board_led_count(void) { return 4U; }

#endif
