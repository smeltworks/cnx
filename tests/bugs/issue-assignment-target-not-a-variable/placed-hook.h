#ifndef PLACED_HOOK_H
#define PLACED_HOOK_H

#include "placed-counts.h"

static uint32_t (*hook)(uint32_t code) PLACED;

#endif
