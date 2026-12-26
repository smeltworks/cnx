#pragma once

#include <stdint.h>

// Pointers to functions: variables, though each is declared with a list of
// parameters, as a function is
static uint32_t (*hook)(uint32_t code);
static uint32_t (*hooks[2])(uint32_t code);

// What it starts with, in parentheses, is no list of parameters
static inline uint32_t echo(uint32_t code) { return code; }
static uint32_t (*started)(uint32_t code)(echo);

namespace radio {
static uint32_t (*hook)(uint32_t code);
}

class Port {
public:
  uint32_t (*hook)(uint32_t code);
};

static Port port;
