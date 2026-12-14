#ifndef CONFIGURED_PAIR_H
#define CONFIGURED_PAIR_H
#include <stdint.h>
/* Read alike by every file: a control beside configured-gauge.h */
typedef struct {
    uint8_t left;
    uint8_t right;
} ConfiguredPair;
#endif
