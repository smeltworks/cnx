/**
 * A C header for #1601 that names a function TYPE and takes a pointer to it,
 * where beacon_api.h names a pointer to a function. C lets a header write a
 * callback either way, and the two must give a callback the same signature.
 */

#ifndef BEACON_FUNCTION_API_H
#define BEACON_FUNCTION_API_H

#include "beacon_api.h"

/* Function types: no `(*)` in them. */
typedef void BeaconFunction(BeaconFrame *);
typedef void BeaconValueFunction(BeaconFrame);
typedef void BeaconTextFunction(char *);

/* Another name for the first. */
typedef BeaconFunction BeaconFunctionAlias;

/* A name for a pointer to a function type. */
typedef BeaconValueFunction *BeaconValueFunctionRef;

/* Inline so the fixture links without a separate C translation unit. */
static inline void beacon_listen_function(BeaconFunction *handler) {
    BeaconFrame frame;
    frame.value = 5;
    handler(&frame);
}

static inline void beacon_listen_function_alias(BeaconFunctionAlias *handler) {
    BeaconFrame frame;
    frame.value = 6;
    handler(&frame);
}

static inline void beacon_listen_value_function(BeaconValueFunction *handler) {
    BeaconFrame frame;
    frame.value = 7;
    handler(frame);
}

static inline void beacon_say(BeaconTextFunction *handler) {
    static char text[8] = "hi";
    handler(text);
}

#endif /* BEACON_FUNCTION_API_H */
