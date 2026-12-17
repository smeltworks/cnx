#ifndef CONFIGURED_GAUGE_H
#define CONFIGURED_GAUGE_H
#include <stdint.h>
typedef struct {
    uint8_t common;
#if CONFIGURED == 1
    uint8_t extra;
#endif
} ConfiguredGauge;
#endif
