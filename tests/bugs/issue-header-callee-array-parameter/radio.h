#ifndef RADIO_H
#define RADIO_H

#include <stdint.h>

/* `address[6]` sizes the parameter. The members, `radio_hook` and
   `radio_hooks` are pointers to functions, and only two of them are arrays */
typedef struct {
  uint32_t (*connected)(const uint8_t address[6], uint32_t channel);
  uint32_t (*scans[2])(const uint8_t address[6], uint32_t channel);
  uint32_t count;
} radio_t;

static inline uint32_t radio_sum(const uint8_t address[6], uint32_t channel) {
  return address[5] + channel;
}

static uint32_t (*radio_hook)(const uint8_t address[6],
                              uint32_t channel) = radio_sum;
static uint32_t (*radio_hooks[2])(const uint8_t address[6],
                                  uint32_t channel) = {radio_sum, radio_sum};

#endif
