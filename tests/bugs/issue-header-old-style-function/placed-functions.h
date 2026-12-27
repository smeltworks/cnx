#ifndef PLACED_FUNCTIONS_H
#define PLACED_FUNCTIONS_H

#include <stdint.h>

/* As a macro that names a memory section, a vendor's own */
#define PLACED __attribute__((unused))
#define QUIET

typedef struct {
  uint32_t rate;
  uint32_t level;
} placed_t;

/* The parameter lists are prototypes: the macro behind them types none */
static uint32_t placed_level(uint32_t) PLACED;
static uint32_t placed_level(uint32_t level) { return level + 1U; }

static void placed_setup(placed_t *config) PLACED;
static void placed_setup(placed_t *config) { config->rate = 9U; }

static inline void placed_fill(uint8_t bytes[4], uint32_t *last) QUIET {
  bytes[3] = 4U;
  *last = bytes[3];
}

#endif
