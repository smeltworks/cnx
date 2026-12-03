#ifndef MEMBER_CB_H
#define MEMBER_CB_H

#include <stdbool.h>
#include <stdint.h>

typedef struct {
    uint8_t val;
    bool flag;
} CBox;

typedef void (*u8fill_t)(uint8_t* v);

static inline void set_fill(u8fill_t cb) {
    (void)cb;
}

#endif
