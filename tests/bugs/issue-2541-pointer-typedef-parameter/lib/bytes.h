#ifndef BYTES_H
#define BYTES_H
#include <stdint.h>
#include "types.h"

/* #2541: a typedef of a pointer is the pointer it names */
static inline void fill(bytes_t data) {
    data[0] = 1U;
}

static inline void fill_again(bytes_again_t data) {
    data[1] = 2U;
}

/* The pointer is const, and the bytes it points to are not */
static inline void fill_through_const(const bytes_t data) {
    data[2] = 3U;
}

static inline uint8_t first(const_bytes_t data) {
    return data[0];
}

static inline int32_t move_right(PointRef corner) {
    corner->x = corner->x + 1;
    return corner->x;
}

static inline int32_t move_up(Point* corner) {
    corner->y = corner->y + 1;
    return corner->y;
}

static inline int32_t sum_of(ConstPointRef corner) {
    return corner->x + corner->y;
}

static inline PointRef home_ref(void) {
    static Point home = { 5, 5 };
    return &home;
}

static inline PointRef away_ref(void) {
    static Point away = { 7, 7 };
    return &away;
}

/* An out-parameter: the callee writes a new pointer through it */
static inline void point_away(PointRef* out) {
    *out = away_ref();
}

/* The same out-parameter, spelled without the typedef */
static inline void point_far(Point** out) {
    *out = away_ref();
}

static inline DeviceRef open_device(void) {
    return (DeviceRef)0;
}

static inline void use_device(DeviceRef device) {
    (void)device;
}

static inline void use_device_spelled(Device* device) {
    (void)device;
}

static inline uint32_t length_of(const char* text) {
    uint32_t length = 0U;
    while (text[length] != '\0') {
        length++;
    }
    return length;
}

static inline uint32_t length_of_fixed(fixed_mtext_t text) {
    return length_of(text);
}

static inline uint32_t length_of_text(text_t text) {
    return length_of(text);
}

/* A pointer to a function is no pointer to what the function returns */
static inline uint32_t length_of_made(const char* (*make)(void)) {
    return length_of(make());
}

#endif
