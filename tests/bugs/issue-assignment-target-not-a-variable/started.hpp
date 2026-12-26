#pragma once

#include <stdint.h>

class Device {
public:
  uint32_t rate;
  uint32_t levels[2];
  explicit Device(uint32_t first) : rate(first), levels{first, first} {}
};

static const uint32_t FIRST = 3;

// Objects: C++ would read each as a function only if the names between the
// parentheses were types
static Device device(FIRST);
static Device copied(device);

namespace radio {
static Device device(FIRST);
}
