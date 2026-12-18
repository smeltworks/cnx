#pragma once
#include <stdint.h>
#include "types.hpp"

/* #2541: a typedef of a pointer is the pointer it names */
inline void fill(bytes_t data) {
    data[0] = 1U;
}

inline void fill_again(bytes_again_t data) {
    data[1] = 2U;
}

/* The pointer is const, and the bytes it points to are not */
inline void fill_through_const(const bytes_t data) {
    data[2] = 3U;
}

inline uint8_t first(const_bytes_t data) {
    return data[0];
}

inline int32_t move_right(PointRef corner) {
    corner->x = corner->x + 1;
    return corner->x;
}

inline int32_t move_up(Point* corner) {
    corner->y = corner->y + 1;
    return corner->y;
}

inline int32_t sum_of(ConstPointRef corner) {
    return corner->x + corner->y;
}

inline PointRef home_ref(void) {
    static Point home = { 5, 5 };
    return &home;
}

inline PointRef away_ref(void) {
    static Point away = { 7, 7 };
    return &away;
}

/* An out-parameter: the callee writes a new pointer through it */
inline void point_away(PointRef* out) {
    *out = away_ref();
}

inline DeviceRef open_device(void) {
    return (DeviceRef)0;
}

inline void use_device(DeviceRef device) {
    (void)device;
}

inline void use_device_spelled(Device* device) {
    (void)device;
}

inline uint32_t length_of(const char* text) {
    uint32_t length = 0U;
    while (text[length] != '\0') {
        length++;
    }
    return length;
}

inline uint32_t length_of_fixed(fixed_mtext_t text) {
    return length_of(text);
}

inline uint32_t length_of_text(text_t text) {
    return length_of(text);
}

inline void fill_using(using_bytes_t data) {
    data[3] = 4U;
}

inline uint8_t first_using(using_const_bytes_t data) {
    return data[3];
}

/* An unnamed parameter: a const pointer to a Point that is not const */
inline int32_t move_down(const PointRef) {
    return 0;
}

/* A pointer to a function is no pointer to what the function returns */
inline uint32_t length_of_made(const char* (*make)(void)) {
    return length_of(make());
}

