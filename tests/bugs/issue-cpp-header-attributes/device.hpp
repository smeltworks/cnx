#pragma once

#include <stdint.h>

// Each declaration has an attribute, in the places GCC takes one
struct __attribute__((packed)) Message {
  uint8_t kind;
  uint32_t value;
};

struct Sample {
  uint32_t value;
  uint32_t count __attribute__((aligned(__alignof__(uint32_t))));
};

class Device {
public:
  __attribute__((deprecated("use begin(baud)"))) void begin();
  void begin(uint32_t baud) { rate = baud; }
  uint32_t speed() const { return rate; }

private:
  uint32_t rate;
};

static Device device;

typedef __attribute__((unused)) void nothing_t;
static inline nothing_t halt() { device.begin(0U); }

static inline __attribute__((always_inline)) uint32_t
doubled(uint32_t value, __attribute__((unused)) uint32_t scale) {
  return value * 2U;
}
