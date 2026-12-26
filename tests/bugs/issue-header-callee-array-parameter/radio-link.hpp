#pragma once

#include <stdint.h>

// `address[6]` sizes the parameter: `connected` is one pointer to a function
struct RadioLink {
  uint32_t (*connected)(const uint8_t address[6], uint32_t channel);
  uint32_t count;

  uint32_t twice() const { return count * 2; }
};

static inline uint32_t link_sum(const uint8_t address[6], uint32_t channel) {
  return address[5] + channel;
}
