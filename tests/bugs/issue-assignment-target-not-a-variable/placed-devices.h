#ifndef PLACED_DEVICES_H
#define PLACED_DEVICES_H

#include "placed-counts.h"

typedef struct {
  uint32_t rate;
} device_t;

static device_t devices[2] PLACED;

#endif
