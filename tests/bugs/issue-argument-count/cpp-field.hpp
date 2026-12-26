#ifndef CPP_FIELD_HPP
#define CPP_FIELD_HPP

#include <stdint.h>

class Meter {
public:
  uint32_t (*read)();
};

static inline uint32_t meter_value() { return 4; }
static Meter meter_ops = {meter_value};

#endif
