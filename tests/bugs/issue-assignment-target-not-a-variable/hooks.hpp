#pragma once

#include <stdint.h>

// Pointers to functions: variables, though each is declared with a list of
// parameters, as a function is
static uint32_t (*hook)(uint32_t code);
static uint32_t (*hooks[2])(uint32_t code);

namespace radio {
static uint32_t (*hook)(uint32_t code);
}

class Port {
public:
  uint32_t (*hook)(uint32_t code);
};

static Port port;
