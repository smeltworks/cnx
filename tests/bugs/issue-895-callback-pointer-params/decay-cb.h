#ifndef DECAY_CB_H
#define DECAY_CB_H

#include <stdint.h>

typedef uint32_t (*str_cb_t)(const char* s);
typedef uint32_t (*bytes_cb_t)(const uint8_t* b);
typedef uint32_t (*u8p_cb_t)(const uint8_t* v);

static inline void set_scb(str_cb_t cb) {
    (void)cb;
}

static inline void set_bcb(bytes_cb_t cb) {
    (void)cb;
}

static inline void set_u8cb(u8p_cb_t cb) {
    (void)cb;
}

#endif
