#pragma once

#include <stdint.h>

// What stands behind a list says how the function throws. Each member is a
// pointer to a function that takes one number, whatever stands there
struct Hooks {
  uint32_t (*plain)(uint32_t code);
  uint32_t (*quiet)(uint32_t code) noexcept;
  uint32_t (*asked)(uint32_t code) noexcept(true);
  uint32_t (*old)(uint32_t code) throw();
};

static inline uint32_t hook_next(uint32_t code) noexcept { return code + 1U; }

static const Hooks hooks = {hook_next, hook_next, hook_next, hook_next};
static const Hooks no_hooks = {nullptr, nullptr, nullptr, nullptr};
