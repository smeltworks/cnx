#ifndef UNTYPED_ARGUMENT_TEMPLATE_HPP
#define UNTYPED_ARGUMENT_TEMPLATE_HPP

#include <stdint.h>

#include "untyped-argument.h"

class Probe {
 public:
  /** 1 for an argument of a signed type, 2 for one of an unsigned type */
  template <typename T>
  uint32_t signOf(T value) const {
    (void)value;
    return (static_cast<T>(-1) < static_cast<T>(1)) ? 1U : 2U;
  }
};

static const Probe probe;

#endif
