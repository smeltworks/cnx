#ifndef BOARD_H
#define BOARD_H

#include <stdint.h>

/* Each of these is found nowhere. Inside a header, cnx reads each one as an
   empty file (ADR-010) and keeps the header's own #if branches. */
#include "board_config.h"
#include <BoardVendor.h>
#include <vendor/BoardDeep.h>
#include "board_middle.h"

#if __has_include(<BoardVendor.h>)
/* Taken: the empty file is found in the run that needed it */
uint8_t board_vendor_seen(void);
#endif

uint8_t board_led_count(void);

#endif
