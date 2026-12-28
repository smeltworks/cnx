/**
 * A C header for #1601. One callback type takes its struct through a pointer
 * that is not const, and one takes it by value. A function that is not seen
 * as a callback keeps the ordinary parameter rules, and then matches neither.
 */

#ifndef BEACON_API_H
#define BEACON_API_H

#include <stdint.h>

typedef struct BeaconFrame {
    uint16_t value;
} BeaconFrame;

typedef void (*BeaconHandler)(BeaconFrame *);
typedef void (*BeaconValueHandler)(BeaconFrame);

/* Inline so the fixture links without a separate C translation unit. */
static inline void beacon_listen(BeaconHandler handler) {
    BeaconFrame frame;
    frame.value = 5;
    handler(&frame);
}

static inline void beacon_listen_by_value(BeaconValueHandler handler) {
    BeaconFrame frame;
    frame.value = 7;
    handler(frame);
}

#endif /* BEACON_API_H */
