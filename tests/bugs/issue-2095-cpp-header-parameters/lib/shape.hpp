#pragma once
#include <stdint.h>

struct Box {
    int32_t width;
};

enum Mode { MODE_A, MODE_B };

/* #2095: a type written with its keyword names that type */
inline int32_t widen(struct Box* box) {
    box->width = box->width + 1;
    return box->width;
}

inline int32_t measure(const struct Box box) {
    return box.width;
}

inline int32_t pick(enum Mode mode) {
    return mode == MODE_B ? 2 : 1;
}

/* The control: the same type without its keyword */
inline int32_t grow(Box* box) {
    box->width = box->width + 2;
    return box->width;
}

/* #2745: an array parameter, which a call may write through unless const */
inline void fill(uint8_t data[4]) {
    data[0] = 9;
}

inline int32_t total(const uint8_t data[4]) {
    return data[0] + data[3];
}

/* #2745: a pointer to a function takes a function, as a C header's does */
inline int32_t apply(int32_t (*transform)(int32_t), int32_t value) {
    return transform(value);
}

/* #2348: a pointer to a function returning char* calls it as returning a
   string it may write, which a function returning a cstring is not */
inline uint32_t length_of_made(char* (*make)(void)) {
    const char* text = make();
    uint32_t length = 0U;
    while (text[length] != '\0') {
        length++;
    }
    return length;
}

inline uint32_t length_of_const_made(const char* (*make)(void)) {
    const char* text = make();
    uint32_t length = 0U;
    while (text[length] != '\0') {
        length++;
    }
    return length;
}
